"""HTTP API for the React client: a user side and a password-protected service side."""
import hmac
import json
import os
import secrets
import time
import tomllib
from datetime import date, datetime, timedelta, timezone
from datetime import time as clock
from functools import partial
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse, Response
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, ConfigDict, Field

from adapters import db
from adapters.gemini import rate_photo
from adapters.weather import rain_next_24h
from core import rules
import auth
import booking
import services

ROOT = Path(__file__).parent
DIST = ROOT / "client" / "dist"
SPOTS = json.loads((ROOT / "data" / "hotspots.json").read_text(encoding="utf-8"))
MAX_UPLOAD = 8 * 1024 * 1024
KARACHI = (24.8607, 67.0011)
WARNING_HOURS = 24
PHOTO_SECRET = secrets.token_bytes(32)

app = FastAPI(title="Paani Alert")
db.init()
if os.environ.get("SEED_DEMO", "1") == "1":
    services.seed()


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


def setting(name, default=""):
    secrets_file = ROOT / ".streamlit" / "secrets.toml"
    values = tomllib.loads(secrets_file.read_text(encoding="utf-8")) if secrets_file.exists() else {}
    return values.get(name) or os.environ.get(name, default)


def current_user(x_user_token: str = Header("")):
    found = auth.session(x_user_token)
    user = found and found["user_id"] and db.fetch_one("users", found["user_id"])
    if not user:
        raise HTTPException(401, "Please log in.")
    return user


def service_only(x_service_token: str = Header("")):
    found = auth.session(x_service_token)
    if not found or found["user_id"] is not None:
        raise HTTPException(401, "Service login needed.")


def existing(table, row_id):
    row = db.fetch_one(table, row_id)
    if not row:
        raise HTTPException(404, "Not found.")
    return row


def person(user):
    return {k: user[k] for k in ("id", "name", "address", "phone")}


def read_photo(upload):
    data = upload.file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "Photo is larger than 8 MB.")
    try:
        return services.shrink(data)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(400, "This file is not a readable photo.")


def photo_key(report_id):
    return hmac.new(PHOTO_SECRET, str(report_id).encode(), "sha256").hexdigest()[:24]


def report_view(report):
    """Report without photo bytes or customer details."""
    return {
        **{k: v for k, v in report.items() if k not in ("photo", "fix_photo")},
        "has_photo": bool(report["photo"]),
        "has_fix_photo": bool(report["fix_photo"]),
        "photo_key": photo_key(report["id"]),
    }


def public_reports():
    """Household problems would reveal where someone lives, so they stay private."""
    return [report_view(r) for r in db.fetch_all("reports") if r["type"] not in rules.PERSONAL_TYPES]


def reporters(report_id):
    return {x["user_id"] for x in db.fetch_all("report_users") if x["report_id"] == report_id}


def order_views(user_id=None):
    """Orders joined with their slot and customer. The delivery code goes only to its owner."""
    details = {d["order_id"]: d for d in db.fetch_all("order_details")}
    slots = {s["id"]: s for s in booking.slots_with_space()}
    users = {u["id"]: u for u in db.fetch_all("users")}
    views = []
    for order in reversed(db.fetch_all("requests")):
        detail = details.get(order["id"])
        if user_id is not None and (not detail or detail["user_id"] != user_id):
            continue
        view = {k: order[k] for k in ("id", "name", "area", "gallons", "status", "created_at", "delivered_at")}
        view["address"] = detail and detail["address"]
        view["slot"] = detail and slots.get(detail["slot_id"])
        if user_id is None:
            view["phone"] = detail and users[detail["user_id"]]["phone"]
        else:
            view["code"] = order["code"]
        views.append(view)
    return views


def warning_views(for_service=False):
    since = (datetime.now(timezone.utc) - timedelta(hours=WARNING_HOURS)).isoformat(timespec="seconds")
    users = {u["id"]: u for u in db.fetch_all("users")}
    views = []
    for row in reversed(db.fetch_all("warnings")):
        if row["created_at"] < since:
            continue
        view = {k: row[k] for k in ("id", "area", "message", "verified", "created_at")}
        view["from_service"] = row["user_id"] is None
        if for_service and row["user_id"]:
            view["user"] = person(users[row["user_id"]])
        views.append(view)
    return views


class Body(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class Profile(Body):
    name: str = Field(min_length=2, max_length=60)
    address: str = Field(min_length=5, max_length=200)


class Account(Profile):
    phone: str = Field(pattern=r"^\+?[0-9][0-9 \-]{8,16}$")
    password: str = Field(min_length=8, max_length=100)


class Login(Body):
    phone: str = Field(max_length=20)
    password: str = Field(max_length=100)


class NewOrder(Body):
    area: str
    gallons: int
    address: str = Field(min_length=5, max_length=200)
    slot_id: int | None = None


class NewWarning(Body):
    area: str
    message: str = Field(min_length=5, max_length=200)


class Provider(Body):
    name: str = Field(min_length=2, max_length=60)
    phone: str = Field(pattern=r"^\+?[0-9][0-9 \-]{8,16}$")


class Slot(Body):
    provider_id: int
    area: str
    gallons: int
    date: date
    start_time: clock
    end_time: clock
    capacity: int = Field(ge=1, le=100)


class Password(Body):
    password: str = Field(max_length=100)


class CodeEntry(Body):
    code: str = Field(max_length=4)


class Assignment(Body):
    slot_id: int


def check_place(area, gallons=None):
    if area not in rules.AREAS or (gallons is not None and gallons not in rules.GALLONS):
        raise HTTPException(400, "Unknown area or container size.")


# ---------- shared ----------

@app.get("/api/meta")
def meta():
    return {"report_types": rules.REPORT_TYPES, "areas": rules.AREAS, "gallons": rules.GALLONS}


@app.get("/api/reports")
def reports():
    return public_reports()


@app.get("/api/stats")
def stats():
    real = [r for r in db.fetch_all("reports") if r["note"] != "SAMPLE DATA"]
    return {
        "reports": len(real),
        "fixed": sum(r["status"] == "fixed" for r in real),
        "providers": len(db.fetch_all("providers")),
        "warnings": len(warning_views()),
    }


@app.get("/api/reports/{report_id}/photo/{which}")
def photo(report_id: int, which: str, key: str = ""):
    report = db.fetch_one("reports", report_id)
    if report and report["type"] in rules.PERSONAL_TYPES and not hmac.compare_digest(key.encode(), photo_key(report_id).encode()):
        report = None
    data = report and report.get({"before": "photo", "after": "fix_photo"}.get(which, ""))
    if not data:
        raise HTTPException(404, "No photo.")
    return Response(data, media_type="image/jpeg")


@app.get("/api/warnings")
def warnings():
    return warning_views()


@app.get("/api/flood")
def flood(
    lat: float | None = Query(None, ge=-90, le=90),
    lon: float | None = Query(None, ge=-180, le=180),
    simulate_mm: float | None = Query(None, ge=0, le=60),
):
    point = (lat, lon) if lat is not None and lon is not None else None
    rain = simulate_mm if simulate_mm is not None else rain_next_24h(*KARACHI)
    flooding = bool(point) and rules.flooding_near(db.fetch_all("reports"), point)
    return {
        "rain_mm": rain,
        "level": None if rain is None else rules.flood_level(rain, flooding),
        "simulated": simulate_mm is not None,
        "spots": rules.spots_near(SPOTS, point) if point else SPOTS,
    }


# ---------- user side ----------

@app.post("/api/users")
def register(body: Account, request: Request):
    address = f"register:{request.client.host}"
    if auth.blocked(address, limit=20):
        raise HTTPException(429, "Too many new accounts from here. Try again later.")
    login = auth.login_id(body.phone)
    if any(c["login"] == login for c in db.fetch_all("credentials")):
        raise HTTPException(409, "This phone number already has an account. Log in instead.")
    auth.note_attempt(address)
    record = {**body.model_dump(exclude={"password"}), "token_hash": secrets.token_hex(32), "created_at": db.now()}
    user_id = db.insert("users", record)
    db.insert("credentials", {"user_id": user_id, "login": login, "password_hash": auth.hash_password(body.password)})
    return {"token": auth.start_session(user_id)}


@app.post("/api/login")
def user_login(body: Login):
    login = auth.login_id(body.phone)
    if auth.blocked(login):
        raise HTTPException(429, "Too many wrong tries. Wait 5 minutes.")
    account = next((c for c in db.fetch_all("credentials") if c["login"] == login), None)
    if not account or not auth.check_password(body.password, account["password_hash"]):
        auth.note_attempt(login)
        raise HTTPException(403, "Wrong phone number or password.")
    return {"token": auth.start_session(account["user_id"])}


@app.post("/api/logout")
def logout(x_user_token: str = Header(""), x_service_token: str = Header("")):
    for token in (x_user_token, x_service_token):
        if token:
            auth.end_session(token)
    return {"ok": True}


@app.get("/api/me")
def me(user=Depends(current_user)):
    return person(user)


@app.put("/api/me")
def update_me(body: Profile, user=Depends(current_user)):
    db.update("users", user["id"], body.model_dump())
    return person(existing("users", user["id"]))


@app.get("/api/me/reports")
def my_reports(user=Depends(current_user)):
    mine = {r["report_id"] for r in db.fetch_all("report_users") if r["user_id"] == user["id"]}
    return [report_view(r) for r in reversed(db.fetch_all("reports")) if r["id"] in mine]


@app.post("/api/reports")
def create_report(
    kind: str = Form(...),
    note: str = Form("", max_length=200),
    lat: float = Form(..., ge=-90, le=90),
    lon: float = Form(..., ge=-180, le=180),
    photo: UploadFile | None = File(None),
    user=Depends(current_user),
):
    if kind not in rules.REPORT_TYPES:
        raise HTTPException(400, "Unknown problem type.")
    if not photo and not note.strip():
        raise HTTPException(400, "Add a photo or describe the problem.")
    rate = partial(rate_photo, setting("GEMINI_API_KEY"), setting("GEMINI_MODEL", "gemini-flash-latest"))
    image = read_photo(photo) if photo else None
    report_id, merged = services.submit_report(kind, note.strip(), (lat, lon), image, rate)
    link = {"report_id": report_id, "user_id": user["id"]}
    if not any(all(r[k] == v for k, v in link.items()) for r in db.fetch_all("report_users")):
        db.insert("report_users", link)
    return {"merged": merged, "report": report_view(existing("reports", report_id))}


@app.post("/api/reports/{report_id}/{answer}")
def verify_fix(report_id: int, answer: str, user=Depends(current_user)):
    report = existing("reports", report_id)
    if report["type"] in rules.PERSONAL_TYPES and user["id"] not in reporters(report_id):
        raise HTTPException(403, "Only the person who reported this can confirm it.")
    if answer not in ("confirm", "reject") or not services.move_report(report_id, answer):
        raise HTTPException(409, "This action is not allowed now. Refresh the page.")
    return report_view(existing("reports", report_id))


@app.get("/api/slots")
def available_slots(area: str, gallons: int, user=Depends(current_user)):
    return [s for s in booking.slots_with_space() if booking.fits(s, area, gallons)]


@app.get("/api/me/orders")
def my_orders(user=Depends(current_user)):
    return order_views(user["id"])


@app.post("/api/me/orders")
def place_order(body: NewOrder, user=Depends(current_user)):
    check_place(body.area, body.gallons)
    order_id = booking.order(user, body.area, body.gallons, body.address, body.slot_id)
    if order_id is None:
        raise HTTPException(409, "This time is no longer available. Choose another.")
    return next(o for o in order_views(user["id"]) if o["id"] == order_id)


@app.post("/api/me/orders/{order_id}/dispute")
def dispute(order_id: int, user=Depends(current_user)):
    if not any(o["id"] == order_id for o in order_views(user["id"])):
        raise HTTPException(404, "Order not found.")
    services.dispute_delivery(order_id)
    return {"status": "disputed"}


@app.post("/api/me/warnings")
def user_warning(body: NewWarning, user=Depends(current_user)):
    check_place(body.area)
    db.insert("warnings", {**body.model_dump(), "user_id": user["id"], "created_at": db.now()})
    return {"ok": True}


# ---------- service side ----------

@app.post("/api/service/login")
def login(body: Password):
    expected = setting("SERVICE_PASSWORD")
    if not expected:
        raise HTTPException(503, "Set SERVICE_PASSWORD in .streamlit/secrets.toml first.")
    if auth.blocked("service", limit=10):
        raise HTTPException(429, "Too many wrong passwords. Wait 5 minutes.")
    if not secrets.compare_digest(body.password.encode(), expected.encode()):
        auth.note_attempt("service")
        raise HTTPException(403, "Wrong password.")
    return {"token": auth.start_session()}


service = {"dependencies": [Depends(service_only)]}


@app.get("/api/service/reports", **service)
def service_reports():
    users = {u["id"]: u for u in db.fetch_all("users")}
    links = db.fetch_all("report_users")
    return [
        {**report_view(r), "users": [person(users[x["user_id"]]) for x in links if x["report_id"] == r["id"]]}
        for r in reversed(db.fetch_all("reports"))
    ]


@app.post("/api/service/reports/{report_id}/start", **service)
def start_work(report_id: int):
    if not services.move_report(report_id, "start"):
        raise HTTPException(409, "This action is not allowed now.")
    return {"ok": True}


@app.post("/api/service/reports/{report_id}/fix", **service)
def submit_fix(report_id: int, photo: UploadFile = File(...)):
    if not services.move_report(report_id, "submit_fix", read_photo(photo)):
        raise HTTPException(409, "This action is not allowed now.")
    return {"ok": True}


@app.get("/api/service/users", **service)
def service_users():
    return [{**person(u), "created_at": u["created_at"]} for u in reversed(db.fetch_all("users"))]


@app.get("/api/service/orders", **service)
def service_orders():
    return order_views()


@app.post("/api/service/orders/{order_id}/assign", **service)
def assign_slot(order_id: int, body: Assignment):
    if not booking.assign(order_id, body.slot_id):
        raise HTTPException(409, "That time does not fit this order or is full.")
    return {"ok": True}


@app.post("/api/service/orders/{order_id}/close", **service)
def close(order_id: int, body: CodeEntry):
    status = services.close_delivery(order_id, body.code)
    if status == "missing":
        raise HTTPException(404, "Order not found.")
    return {"status": status}


@app.post("/api/service/orders/{order_id}/reopen", **service)
def reopen(order_id: int):
    """Settle a dispute by sending the container again."""
    if existing("requests", order_id)["status"] != "disputed":
        raise HTTPException(409, "Only disputed orders can be reopened.")
    db.update("requests", order_id, {"status": "pending", "attempts": 0, "delivered_at": None})
    return {"ok": True}


@app.get("/api/service/providers", **service)
def providers():
    return db.fetch_all("providers")


@app.post("/api/service/providers", **service)
def add_provider(body: Provider):
    db.insert("providers", {**body.model_dump(), "created_at": db.now()})
    return {"ok": True}


@app.get("/api/service/slots", **service)
def all_slots():
    return booking.slots_with_space()


@app.post("/api/service/slots", **service)
def add_slot(body: Slot):
    check_place(body.area, body.gallons)
    existing("providers", body.provider_id)
    if body.date.isoformat() < booking.today() or body.end_time <= body.start_time:
        raise HTTPException(400, "Use today or a later date, and an end time after the start.")
    times = {"date": body.date.isoformat(), "start_time": f"{body.start_time:%H:%M}", "end_time": f"{body.end_time:%H:%M}"}
    db.insert("slots", {**body.model_dump(), **times, "created_at": db.now()})
    return {"ok": True}


@app.delete("/api/service/slots/{slot_id}", **service)
def remove_slot(slot_id: int):
    if any(d["slot_id"] == slot_id for d in db.fetch_all("order_details")):
        raise HTTPException(409, "This time already has bookings.")
    db.delete("slots", slot_id)
    return {"ok": True}


@app.get("/api/service/warnings", **service)
def service_warnings():
    return warning_views(for_service=True)


@app.post("/api/service/warnings", **service)
def add_warning(body: NewWarning):
    check_place(body.area)
    db.insert("warnings", {**body.model_dump(), "verified": 1, "created_at": db.now()})
    return {"ok": True}


@app.post("/api/service/warnings/{warning_id}/verify", **service)
def verify_warning(warning_id: int):
    existing("warnings", warning_id)
    db.update("warnings", warning_id, {"verified": 1})
    return {"ok": True}


@app.delete("/api/service/warnings/{warning_id}", **service)
def remove_warning(warning_id: int):
    db.delete("warnings", warning_id)
    return {"ok": True}


@app.get("/{path:path}", include_in_schema=False)
def client_app(path: str):
    """Serve the built React app; unknown paths go to index.html for client routing."""
    if path.startswith("api/") or not DIST.exists():
        raise HTTPException(404, "Not found. Build the client with: npm run build")
    target = (DIST / path).resolve()
    inside = target.is_relative_to(DIST.resolve()) and target.is_file()
    return FileResponse(target if inside else DIST / "index.html")
