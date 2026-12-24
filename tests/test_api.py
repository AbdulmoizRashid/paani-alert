from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from adapters import db

PASSWORD = "test-only-password"


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "api.db")
    import api

    db.init()
    monkeypatch.setattr(api, "setting", lambda name, default="": PASSWORD if name == "SERVICE_PASSWORD" else "")
    return TestClient(api.app)


PHONES = iter(f"0300 {n:07d}" for n in range(1, 1000))


def user(client, name="Ali"):
    profile = {"name": name, "address": "House 1, Block 2", "phone": next(PHONES), "password": "test-pass-1234"}
    return {"X-User-Token": client.post("/api/users", json=profile).json()["token"]}


def service(client):
    return {"X-Service-Token": client.post("/api/service/login", json={"password": PASSWORD}).json()["token"]}


def jpeg():
    out = BytesIO()
    Image.new("RGB", (40, 40)).save(out, "JPEG")
    return {"photo": ("a.jpg", out.getvalue(), "image/jpeg")}


def test_service_side_is_locked(client):
    assert client.get("/api/service/users").status_code == 401
    assert client.get("/api/service/users", headers=user(client)).status_code == 401
    assert client.post("/api/service/login", json={"password": "nope"}).status_code == 403


def test_report_reaches_service_with_customer_details(client):
    me, staff = user(client), service(client)
    form = {"kind": "Leak", "lat": 24.9, "lon": 67.1}
    report = client.post("/api/reports", data=form, files=jpeg(), headers=me).json()["report"]
    assert client.get("/api/service/reports", headers=staff).json()[0]["users"][0]["name"] == "Ali"
    assert "users" not in client.get("/api/reports").json()[0]
    url = f"/api/service/reports/{report['id']}"
    assert client.post(f"/api/reports/{report['id']}/confirm", headers=me).status_code == 409
    assert client.post(f"{url}/start", headers=staff).status_code == 200
    assert client.post(f"{url}/fix", files=jpeg(), headers=staff).status_code == 200
    assert client.post(f"/api/reports/{report['id']}/confirm", headers=me).json()["status"] == "fixed"


def test_household_problems_are_not_merged(client):
    form = {"kind": "No water supply", "note": "since morning", "lat": 24.9, "lon": 67.1}
    first, second = (client.post("/api/reports", data=form, headers=user(client)).json() for _ in range(2))
    assert not second["merged"] and first["report"]["id"] != second["report"]["id"]


def test_booking_respects_capacity_and_protects_the_code(client):
    me, other, staff = user(client), user(client, "Sara"), service(client)
    client.post("/api/service/providers", json={"name": "Blue Water", "phone": "0300 1111111"}, headers=staff)
    slot = {"provider_id": 1, "area": "Malir", "gallons": 1000, "date": "2099-01-01",
            "start_time": "09:00", "end_time": "12:00", "capacity": 1}
    assert client.post("/api/service/slots", json=slot, headers=staff).status_code == 200
    order = {"area": "Malir", "gallons": 1000, "address": "House 1, Block 2", "slot_id": 1}
    made = client.post("/api/me/orders", json=order, headers=me).json()
    assert made["slot"]["provider"] == "Blue Water"
    assert client.post("/api/me/orders", json=order, headers=other).status_code == 409
    assert client.get("/api/me/orders", headers=other).json() == []
    assert "code" not in client.get("/api/service/orders", headers=staff).json()[0]
    closed = client.post(f"/api/service/orders/{made['id']}/close", json={"code": made["code"]}, headers=staff)
    assert closed.json()["status"] == "delivered"


def test_user_warning_waits_for_verification(client):
    client.post("/api/me/warnings", json={"area": "Malir", "message": "Water on the road"}, headers=user(client))
    assert client.get("/api/warnings").json()[0]["verified"] == 0
    client.post("/api/service/warnings/1/verify", headers=service(client))
    assert client.get("/api/warnings").json()[0]["verified"] == 1


def test_login_and_logout(client):
    account = {"name": "Ali", "address": "House 1, Block 2", "phone": "0311 2223334", "password": "test-pass-1234"}
    assert client.post("/api/users", json=account).status_code == 200
    assert client.post("/api/users", json={**account, "phone": "+92 311 2223334"}).status_code == 409
    assert client.post("/api/login", json={"phone": "03112223334", "password": "wrong-pass"}).status_code == 403
    token = client.post("/api/login", json={"phone": "03112223334", "password": "test-pass-1234"}).json()["token"]
    headers = {"X-User-Token": token}
    assert client.get("/api/me", headers=headers).json()["name"] == "Ali"
    assert client.get("/api/service/users", headers={"X-Service-Token": token}).status_code == 401
    client.post("/api/logout", headers=headers)
    assert client.get("/api/me", headers=headers).status_code == 401


def test_household_reports_are_private(client):
    owner, other = user(client), user(client, "Sara")
    form = {"kind": "Dirty water", "lat": 24.9, "lon": 67.1}
    report = client.post("/api/reports", data=form, files=jpeg(), headers=owner).json()["report"]
    assert report["id"] not in [r["id"] for r in client.get("/api/reports").json()]
    url = f"/api/reports/{report['id']}/photo/before"
    assert client.get(url).status_code == 404
    assert client.get(f"{url}?key={report['photo_key']}").status_code == 200
    assert client.post(f"/api/reports/{report['id']}/confirm", headers=other).status_code == 403
