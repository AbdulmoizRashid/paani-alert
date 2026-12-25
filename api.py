"""HTTP API for the React client: a user side and a password-protected service side."""
import json
import os
import secrets
import time
import tomllib
from datetime import date, datetime, timedelta, timezone
from datetime import time as clock
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse, Response
from pydantic import Field

from adapters import db, openai_ai
from adapters.gemini import chat, rate_photo
from adapters.weather import rain_next_24h
from core import rules
import assistant
import auth
import auth_bridge
import booking
import complaints_api
import driver_api
import orders
import services
from deps import (Body, current_user, existing, file_key, key_ok, linked_user, person, read_photo, service_only,
                  signed_in)

ROOT = Path(__file__).parent
DIST = ROOT / "client" / "dist"
SPOTS = json.loads((ROOT / "data" / "hotspots.json").read_text(encoding="utf-8"))
KARACHI = (24.8607, 67.0011)
WARNING_HOURS = 24

app = FastAPI(title="Paani Alert")
app.include_router(auth_bridge.router)
app.include_router(driver_api.router)
app.include_router(complaints_api.router)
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
    return values.get(name) or os.environ.get(name) or env_file().get(name) or default


def env_file():
    """NAME=value lines from .env, so a local run sees the same settings as Docker."""
    path = ROOT / ".env"
    lines = path.read_text(encoding="utf-8-sig").splitlines() if path.exists() else []
    pairs = (line.split("=", 1) for line in lines if "=" in line and not line.lstrip().startswith("#"))
    return {name.strip(): value.strip().strip("\"'") for name, value in pairs}


def ai_services(job):
    """(function, key, model) to try in order for "chat" or "photo": every Gemini key on one model, then on the other,
    then OpenAI. Chat starts with the lighter, faster model; photos with the main one."""
    gemini = chat if job == "chat" else rate_photo
    models = (setting("GEMINI_MODEL", "gemini-flash-latest"), "gemini-flash-lite-latest")
    keys = [key for name in ("GEMINI_API_KEY", "GEMINI_API_KEY2") if (key := setting(name))]
    if job == "chat":
        models = models[::-1]
    choices = [(gemini, key, model) for model in models for key in keys]
    if key := setting("OPENAI_API_KEY"):
        other = openai_ai.chat if job == "chat" else openai_ai.rate_photo
        choices.append((other, key, setting("OPENAI_MODEL", "gpt-5.4-mini")))
    return choices


def rate_with_fallback(kind, photo, mime="image/jpeg"):
    """The first AI reading of the photo, or the default rule when every key fails."""
    for rate, key, model in ai_services("photo"):
        rating = rate(key, model, kind, photo, mime)
        if rating["by_ai"]:
            return rating
    return rules.fallback_urgency(kind)


def report_view(report):
    """Report without photo bytes or customer details."""
    return {
        **{k: v for k, v in report.items() if k not in ("photo", "fix_photo")},
        "has_photo": bool(report["photo"]),
        "has_fix_photo": bool(report["fix_photo"]),
        "photo_key": file_key(report["id"]),
    }


def public_reports():
    """Household problems would reveal where someone lives, so they stay private."""
    return [report_view(r) for r in db.fetch_all("reports") if r["type"] not in rules.PERSONAL_TYPES]


def reporters(report_id):
    return {x["user_id"] for x in db.fetch_all("report_users") if x["report_id"] == report_id}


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


class Profile(Body):
    name: str = Field(min_length=2, max_length=60)
    address: str = Field(min_length=5, max_length=200)


class NewProfile(Profile):
    phone: str = Field(pattern=r"^\+?[0-9][0-9 \-]{8,16}$")


class NewOrder(Body):
    area: str
    gallons: int
    address: str = Field(min_length=5, max_length=200)
    slot_id: int | None = None
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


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
    price: int = Field(ge=0, le=1_000_000)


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
    if report and report["type"] in rules.PERSONAL_TYPES and not key_ok(report_id, key):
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
def create_profile(body: NewProfile, account=Depends(signed_in)):
    """Water-service details for a Better Auth account."""
    if linked_user(account["id"]):
        raise HTTPException(409, "Your details are already saved.")
    record = {**body.model_dump(), "token_hash": secrets.token_hex(32), "created_at": db.now()}
    user_id = db.insert("users", record)
    db.insert("auth_links", {"auth_user_id": account["id"], "user_id": user_id, "email": account["email"]})
    return {"ok": True}


class Logout(Body):
    role: str


@app.post("/api/logout")
def logout(body: Logout, x_service_token: str = Header(""), x_driver_token: str = Header("")):
    """Service and driver sessions. Customers sign out through /api/auth."""
    if body.role == "service":
        auth.end_session(x_service_token)
    elif body.role == "driver":
        auth.end_driver_session(x_driver_token)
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
    image = read_photo(photo) if photo else None
    report_id, merged = services.submit_report(kind, note.strip(), (lat, lon), image, rate_with_fallback)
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
    return orders.views(user_id=user["id"])


@app.post("/api/me/orders")
def place_order(body: NewOrder, user=Depends(current_user)):
    check_place(body.area, body.gallons)
    order_id = booking.order(user, body.area, body.gallons, body.address, body.slot_id, (body.lat, body.lon))
    if order_id is None:
        raise HTTPException(409, "This time is no longer available. Choose another.")
    return next(o for o in orders.views(user_id=user["id"]) if o["id"] == order_id)


@app.post("/api/me/orders/{order_id}/dispute")
def dispute(order_id: int, user=Depends(current_user)):
    if not any(o["id"] == order_id for o in orders.views(user_id=user["id"])):
        raise HTTPException(404, "Order not found.")
    services.dispute_delivery(order_id)
    orders.forget_location(order_id)
    return {"status": "disputed"}


@app.post("/api/me/warnings")
def user_warning(body: NewWarning, user=Depends(current_user)):
    check_place(body.area)
    db.insert("warnings", {**body.model_dump(), "user_id": user["id"], "created_at": db.now()})
    return {"ok": True}


class ChatMessage(Body):
    role: Literal["user", "bot"]
    text: str = Field(min_length=1, max_length=1000)


class Chat(Body):
    messages: list[ChatMessage] = Field(min_length=1, max_length=10)


def own_records(request):
    """The signed-in customer's orders, complaints and reports, or None for a visitor."""
    try:
        account = auth_bridge.session_user(request.headers)
    except HTTPException:
        return None  # sign-in server is down: answer as for a visitor
    user = account and linked_user(account["id"])
    if not user:
        return None
    return orders.views(user_id=user["id"]), complaints_api.listing("user", user["id"]), my_reports(user)


@app.post("/api/assistant")
def ask_assistant(body: Chat, request: Request):
    choices = ai_services("chat")
    if not choices:
        raise HTTPException(503, "The AI helper is not switched on yet. KW&SC helpline: 1334.")
    if body.messages[-1].role != "user":
        raise HTTPException(400, "Ask a question first.")
    if not assistant.allowed(request.client.host):
        raise HTTPException(429, "Too many questions. Please wait a few minutes.")
    data = assistant.facts(flood(None, None, None), [w["area"] for w in warning_views()], booking.today(), own_records(request))
    instructions = f"{assistant.INSTRUCTIONS}\n\n{data}"
    history = [(m.role, m.text) for m in body.messages]
    replies = (answer(key, model, instructions, history) for answer, key, model in choices)
    reply = next((r for r in replies if r), None)  # the next key is asked only if this one fails
    if not reply:
        raise HTTPException(503, "The AI helper could not answer. Try again shortly.")
    return {"reply": reply}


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
    return orders.views()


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
    if status != "pending":
        orders.forget_location(order_id)
    return {"status": status}


@app.post("/api/service/orders/{order_id}/reopen", **service)
def reopen(order_id: int):
    """Settle a dispute by sending the container again."""
    if existing("requests", order_id)["status"] != "disputed":
        raise HTTPException(409, "Only disputed orders can be reopened.")
    db.update("requests", order_id, {"status": "pending", "attempts": 0, "delivered_at": None})
    trip = booking.trip_for(order_id)
    if trip:
        db.update("trips", trip["id"], {"departed_at": None, "new_eta": None, "delay_reason": None})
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
