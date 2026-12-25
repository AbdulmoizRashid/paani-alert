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
    import auth_bridge

    def fake_session(headers):
        account = headers.get("x-test-account")
        return {"id": account, "email": f"{account}@example.test"} if account else None

    monkeypatch.setattr(auth_bridge, "session_user", fake_session)
    db.init()
    monkeypatch.setattr(api, "setting", lambda name, default="": PASSWORD if name == "SERVICE_PASSWORD" else "")
    return TestClient(api.app)


IDS = iter(range(1, 1000))


def user(client, name="Ali"):
    headers = {"X-Test-Account": f"account-{next(IDS)}"}
    profile = {"name": name, "address": "House 1, Block 2", "phone": "0300 0000000"}
    assert client.post("/api/users", json=profile, headers=headers).status_code == 200
    return headers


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
            "start_time": "09:00", "end_time": "12:00", "capacity": 1, "price": 2500}
    assert client.post("/api/service/slots", json=slot, headers=staff).status_code == 200
    order = {"area": "Malir", "gallons": 1000, "address": "House 1, Block 2", "slot_id": 1, "lat": 24.9, "lon": 67.2}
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


def test_an_account_needs_water_details_first(client):
    assert client.get("/api/me").status_code == 401
    headers = {"X-Test-Account": "new-account"}
    assert client.get("/api/me", headers=headers).status_code == 409
    profile = {"name": "Ali", "address": "House 1, Block 2", "phone": "0311 2223334"}
    assert client.post("/api/users", json=profile, headers=headers).status_code == 200
    assert client.post("/api/users", json=profile, headers=headers).status_code == 409
    assert client.get("/api/me", headers=headers).json()["name"] == "Ali"


def test_household_reports_are_private(client):
    owner, other = user(client), user(client, "Sara")
    form = {"kind": "Dirty water", "lat": 24.9, "lon": 67.1}
    report = client.post("/api/reports", data=form, files=jpeg(), headers=owner).json()["report"]
    assert report["id"] not in [r["id"] for r in client.get("/api/reports").json()]
    url = f"/api/reports/{report['id']}/photo/before"
    assert client.get(url).status_code == 404
    assert client.get(f"{url}?key={report['photo_key']}").status_code == 200
    assert client.post(f"/api/reports/{report['id']}/confirm", headers=other).status_code == 403


def booked(client, date="2099-01-01"):
    """A provider, a free slot, a driver and one booked order."""
    me, staff = user(client), service(client)
    client.post("/api/service/providers", json={"name": "Blue Water", "phone": "0300 1111111"}, headers=staff)
    slot = {"provider_id": 1, "area": "Malir", "gallons": 1000, "date": date, "start_time": "09:00",
            "end_time": "12:00", "capacity": 5, "price": 2500}
    client.post("/api/service/slots", json=slot, headers=staff)
    order = {"area": "Malir", "gallons": 1000, "address": "House 1, Block 2", "slot_id": 1, "lat": 24.9, "lon": 67.2}
    made = client.post("/api/me/orders", json=order, headers=me).json()
    driver = {"name": "Imran", "phone": "0322 0000000", "password": "driver-pass-1", "vehicle": "TKR-1", "provider_id": 1}
    client.post("/api/service/drivers", json=driver, headers=staff)
    login = client.post("/api/driver/login", json={"phone": "03220000000", "password": "driver-pass-1"}).json()
    return me, staff, {"X-Driver-Token": login["token"]}, made


def test_trip_location_chat_and_delivery(client):
    me, staff, driver, made = booked(client)
    order = f"/api/driver/orders/{made['id']}"
    assert made["price"] == 2500 and made["stage"] == "confirmed" and not made["late"]
    assert client.get("/api/driver/orders", headers=driver).json() == []
    assert client.post(f"/api/me/orders/{made['id']}/messages", json={"text": "hi"}, headers=me).status_code == 409
    client.post(f"/api/service/orders/{made['id']}/driver", json={"driver_id": 1}, headers=staff)
    assert "code" not in client.get("/api/driver/orders", headers=driver).json()[0]
    here = {"lat": 24.85, "lon": 67.2}
    assert client.post(f"{order}/location", json=here, headers=driver).status_code == 409
    client.post(f"{order}/depart", headers=driver)
    assert client.post(f"{order}/location", json=here, headers=driver).status_code == 200
    seen = client.get("/api/me/orders", headers=me).json()[0]
    assert seen["stage"] == "on_the_way" and seen["eta_minutes"] > 1
    client.post(f"{order}/messages", json={"text": "Coming"}, headers=driver)
    assert client.get(f"/api/me/orders/{made['id']}/messages", headers=me).json()[0]["role"] == "driver"
    stranger = user(client, "Sara")
    assert client.get(f"/api/me/orders/{made['id']}/messages", headers=stranger).status_code == 404
    assert client.post(f"{order}/close", json={"code": made["code"]}, headers=driver).json()["status"] == "delivered"
    done = client.get("/api/me/orders", headers=me).json()[0]
    assert done["driver_location"] is None and done["delivered_at"]
    rating = f"/api/me/orders/{made['id']}/rating"
    assert client.post(rating, json={"stars": 4}, headers=me).status_code == 200
    assert client.post(rating, json={"stars": 1}, headers=me).status_code == 409


def test_late_order_and_new_time(client):
    me, staff, driver, made = booked(client)
    delay = f"/api/service/orders/{made['id']}/delay"
    assert client.post(delay, json={"new_eta": "2000-01-01T10:00", "reason": "Traffic"}, headers=staff).status_code == 400
    assert client.post(delay, json={"new_eta": "2099-01-02T10:00", "reason": "Traffic"}, headers=staff).status_code == 200
    assert client.get("/api/me/orders", headers=me).json()[0]["delay_reason"] == "Traffic"


def test_complaint_flow_and_who_can_see_it(client):
    me, staff, driver, made = booked(client)
    client.post(f"/api/service/orders/{made['id']}/driver", json={"driver_id": 1}, headers=staff)
    form = {"order_id": made["id"], "category": "dirty", "note": "Brown water"}
    voice = {"voice": ("v.webm", bytes.fromhex("1a45dfa3") + b"0" * 20, "audio/webm")}
    complaint = client.post("/api/me/complaints", data=form, files=voice, headers=me).json()
    assert complaint["number"] == "C-1" and complaint["priority"] == "high" and not complaint["answer_overdue"]
    assert client.get(f"/api/complaints/1/voice?key={complaint['key']}").headers["content-type"] == "audio/webm"
    assert client.get("/api/complaints/1/voice").status_code == 404
    assert client.get("/api/me/complaints", headers=user(client, "Sara")).json() == []
    assert client.get("/api/driver/complaints", headers=driver).json() == []  # not a behaviour complaint
    client.post("/api/me/complaints", data=form | {"category": "behaviour"}, headers=me)
    assert [c["category"] for c in client.get("/api/driver/complaints", headers=driver).json()] == ["behaviour"]
    client.post("/api/driver/complaints/2/message", json={"text": "My side"}, headers=driver)
    assert client.post("/api/driver/complaints/2/verdict", json={"solved": True}, headers=driver).status_code == 403
    assert client.post("/api/me/complaints/1/verdict", json={"solved": True}, headers=me).status_code == 409
    client.post("/api/service/complaints/1/reply", json={"text": "Checked", "solved": True}, headers=staff)
    client.post("/api/me/complaints/1/verdict", json={"solved": False}, headers=me)
    assert client.get("/api/me/complaints", headers=me).json()[1]["status"] == "open"


def test_a_voice_file_must_be_audio(client):
    me, _, _, made = booked(client)
    form = {"order_id": made["id"], "category": "other"}
    bad = {"voice": ("v.webm", b"<script>", "audio/webm")}
    assert client.post("/api/me/complaints", data=form, files=bad, headers=me).status_code == 400


def test_overdue_targets():
    from core import rules

    answer_by, solve_by = rules.complaint_deadlines("high", "2026-01-01T00:00:00+00:00")
    assert not rules.is_past(answer_by, "2026-01-01T00:29:00+00:00")
    assert rules.is_past(answer_by, "2026-01-01T00:31:00+00:00")
    assert rules.is_past(solve_by, "2026-01-01T04:01:00+00:00")


def test_assistant_sends_statuses_but_no_personal_details(client, monkeypatch):
    import api
    import assistant

    assistant.reset_limits()
    seen = []
    monkeypatch.setattr(api, "setting", lambda name, default="": "test-key" if name == "GEMINI_API_KEY" else default)
    monkeypatch.setattr(api, "chat", lambda key, model, instructions, messages: seen.append(instructions) or "Theek hai")
    monkeypatch.setattr(api, "rain_next_24h", lambda lat, lon: None)
    ask = {"messages": [{"role": "user", "text": "Mera order kahan hai?"}]}

    me = user(client, "Zubaida")
    order = {"area": "Malir", "gallons": 1000, "address": "House 1, Block 2", "lat": 24.9, "lon": 67.2}
    made = client.post("/api/me/orders", json=order, headers=me).json()

    assert client.post("/api/assistant", json=ask, headers=me).json() == {"reply": "Theek hai"}
    assert f"order #{made['id']}: 1000 gallons, waiting" in seen[-1]
    for private in ("Zubaida", "House 1", "0300 0000000", made["code"]):
        assert private not in seen[-1].split("DATA\n")[1]

    client.post("/api/assistant", json=ask)
    assert "not logged in" in seen[-1] and "order #" not in seen[-1]


def test_assistant_is_limited_and_off_without_a_key(client, monkeypatch):
    import api
    import assistant

    assistant.reset_limits()
    ask = {"messages": [{"role": "user", "text": "hello"}]}
    assert client.post("/api/assistant", json=ask).status_code == 503  # the fixture has no key
    monkeypatch.setattr(api, "setting", lambda name, default="": "test-key" if name == "GEMINI_API_KEY" else default)
    monkeypatch.setattr(api, "chat", lambda *args: "ok")
    monkeypatch.setattr(api, "rain_next_24h", lambda lat, lon: None)
    codes = [client.post("/api/assistant", json=ask).status_code for _ in range(assistant.PER_PERSON + 1)]
    assert codes == [200] * assistant.PER_PERSON + [429]
    assert client.post("/api/assistant", json={"messages": []}).status_code == 422


def test_openai_is_used_when_its_key_is_set(client, monkeypatch):
    import api
    import assistant

    assistant.reset_limits()
    monkeypatch.setattr(api, "setting", lambda name, default="": "test-key" if name == "OPENAI_API_KEY" else default)
    monkeypatch.setattr(api.openai_ai, "chat", lambda key, model, instructions, messages: f"openai:{model}")
    monkeypatch.setattr(api, "rain_next_24h", lambda lat, lon: None)
    ask = {"messages": [{"role": "user", "text": "hello"}]}
    assert client.post("/api/assistant", json=ask).json() == {"reply": "openai:gpt-5.4-mini"}


def test_second_gemini_key_takes_over_when_the_first_fails(client, monkeypatch):
    import api
    import assistant

    assistant.reset_limits()
    keys = {"GEMINI_API_KEY": "used-up", "GEMINI_API_KEY2": "fresh"}
    monkeypatch.setattr(api, "setting", lambda name, default="": keys.get(name, default))
    monkeypatch.setattr(api, "chat", lambda key, *rest: None if key == "used-up" else f"answered by {key}")
    monkeypatch.setattr(api, "rate_photo", lambda key, model, kind, photo, mime:
                        {"urgency": 5, "reason": key, "by_ai": key == "fresh"})
    monkeypatch.setattr(api, "rain_next_24h", lambda lat, lon: None)
    ask = {"messages": [{"role": "user", "text": "hello"}]}
    assert client.post("/api/assistant", json=ask).json() == {"reply": "answered by fresh"}
    assert api.rate_with_fallback("Leak", b"photo")["reason"] == "fresh"
    keys["GEMINI_API_KEY2"] = "used-up"
    assert client.post("/api/assistant", json=ask).status_code == 503
    assert api.rate_with_fallback("Leak", b"photo")["by_ai"] is False
