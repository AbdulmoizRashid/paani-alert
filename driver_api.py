"""Drivers, trips, live location and chat."""
from datetime import datetime

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import Field

import auth
import booking
import orders
import services
from adapters import db
from deps import Body, current_driver, current_user, existing, service_only

router = APIRouter(prefix="/api")
service = {"dependencies": [Depends(service_only)]}
PHONE = r"^\+?[0-9][0-9 \-]{8,16}$"


class NewDriver(Body):
    name: str = Field(min_length=2, max_length=60)
    phone: str = Field(pattern=PHONE)
    password: str = Field(min_length=8, max_length=100)
    vehicle: str = Field(min_length=3, max_length=20)
    provider_id: int


class DriverLogin(Body):
    phone: str = Field(max_length=20)
    password: str = Field(max_length=100)


class NewPassword(Body):
    password: str = Field(min_length=8, max_length=100)


class DriverChoice(Body):
    driver_id: int


class Delay(Body):
    new_eta: datetime
    reason: str = Field(min_length=3, max_length=200)


class Position(Body):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class Code(Body):
    code: str = Field(max_length=4)


class Text(Body):
    text: str = Field(min_length=1, max_length=300)


class Rating(Body):
    stars: int = Field(ge=1, le=5)
    comment: str = Field("", max_length=200)


def own_order(order_id, **who):
    order = orders.one(order_id, **who)
    if not order:
        raise HTTPException(404, "Order not found.")
    return order


def open_order(order_id, **who):
    order = own_order(order_id, **who)
    if order["status"] != "pending" or not order["slot"]:
        raise HTTPException(409, "This order is not open for delivery.")
    return order


def change_trip(order_id, changes):
    db.update("trips", booking.trip_for(order_id)["id"], changes)


def delay(order_id, body):
    eta = body.new_eta.replace(tzinfo=None).isoformat(timespec="seconds") + "+05:00"  # Karachi
    if eta <= datetime.fromisoformat(db.now()).astimezone(datetime.fromisoformat(eta).tzinfo).isoformat():
        raise HTTPException(400, "The new time must be in the future.")
    change_trip(order_id, {"new_eta": eta, "delay_reason": body.reason})


# ----- service manages drivers -----

@router.get("/service/drivers", **service)
def list_drivers():
    providers = {p["id"]: p["name"] for p in db.fetch_all("providers")}
    return [
        {**{k: d[k] for k in ("id", "name", "phone", "vehicle", "provider_id")}, "provider": providers[d["provider_id"]]}
        for d in db.fetch_all("drivers")
    ]


@router.post("/service/drivers", **service)
def add_driver(body: NewDriver):
    existing("providers", body.provider_id)
    login = auth.login_id(body.phone)
    if any(d["login"] == login for d in db.fetch_all("drivers")):
        raise HTTPException(409, "A driver with this phone number already exists.")
    record = body.model_dump(exclude={"password"})
    record |= {"login": login, "password_hash": auth.hash_password(body.password), "created_at": db.now()}
    db.insert("drivers", record)
    return {"ok": True}


@router.post("/service/drivers/{driver_id}/password", **service)
def reset_password(driver_id: int, body: NewPassword):
    existing("drivers", driver_id)
    db.update("drivers", driver_id, {"password_hash": auth.hash_password(body.password)})
    auth.end_all_driver_sessions(driver_id)
    return {"ok": True}


@router.post("/service/orders/{order_id}/driver", **service)
def assign_driver(order_id: int, body: DriverChoice):
    order = open_order(order_id)
    driver = existing("drivers", body.driver_id)
    if driver["provider_id"] != order["slot"]["provider_id"]:
        raise HTTPException(409, "This driver works for another provider.")
    if not booking.trip_for(order_id):
        db.insert("trips", {"order_id": order_id})
    change_trip(order_id, {"driver_id": driver["id"], "departed_at": None})
    orders.forget_location(order_id)
    return {"ok": True}


@router.post("/service/orders/{order_id}/delay", **service)
def service_delay(order_id: int, body: Delay):
    open_order(order_id)
    if not booking.trip_for(order_id):
        db.insert("trips", {"order_id": order_id})
    delay(order_id, body)
    return {"ok": True}


# ----- driver side -----

@router.post("/driver/login")
def driver_login(body: DriverLogin):
    login = auth.login_id(body.phone)
    if auth.blocked(f"driver:{login}"):
        raise HTTPException(429, "Too many wrong tries. Wait 5 minutes.")
    driver = next((d for d in db.fetch_all("drivers") if d["login"] == login), None)
    if not driver or not auth.check_password(body.password, driver["password_hash"]):
        auth.note_attempt(f"driver:{login}")
        raise HTTPException(403, "Wrong phone number or password.")
    return {"token": auth.start_driver_session(driver["id"])}


@router.get("/driver/me")
def driver_me(driver=Depends(current_driver)):
    return {k: driver[k] for k in ("id", "name", "phone", "vehicle")}


@router.get("/driver/orders")
def driver_orders(driver=Depends(current_driver)):
    return orders.views(driver_id=driver["id"])


@router.post("/driver/orders/{order_id}/depart")
def depart(order_id: int, driver=Depends(current_driver)):
    order = open_order(order_id, driver_id=driver["id"])
    if not order["departed_at"]:
        change_trip(order_id, {"departed_at": db.now()})
    return {"ok": True}


@router.post("/driver/orders/{order_id}/delay")
def driver_delay(order_id: int, body: Delay, driver=Depends(current_driver)):
    open_order(order_id, driver_id=driver["id"])
    delay(order_id, body)
    return {"ok": True}


@router.post("/driver/orders/{order_id}/location")
def location(order_id: int, body: Position, driver=Depends(current_driver)):
    if open_order(order_id, driver_id=driver["id"])["stage"] != "on_the_way":
        raise HTTPException(409, "Location is shared only while on the way.")
    change_trip(order_id, {"driver_lat": body.lat, "driver_lon": body.lon, "driver_at": db.now()})
    return {"ok": True}


@router.post("/driver/orders/{order_id}/close")
def close(order_id: int, body: Code, driver=Depends(current_driver)):
    open_order(order_id, driver_id=driver["id"])
    status = services.close_delivery(order_id, body.code)
    if status != "pending":
        orders.forget_location(order_id)
    return {"status": status}


# ----- chat -----

def chat(order_id):
    return [m for m in db.fetch_all("messages") if m["order_id"] == order_id]


def send(order, role, text):
    if not order["driver"]:
        raise HTTPException(409, "Chat opens when a driver is assigned.")
    db.insert("messages", {"order_id": order["id"], "role": role, "text": text, "created_at": db.now()})
    return {"ok": True}


@router.get("/me/orders/{order_id}/messages")
def user_chat(order_id: int, user=Depends(current_user)):
    own_order(order_id, user_id=user["id"])
    return chat(order_id)


@router.post("/me/orders/{order_id}/messages")
def user_send(order_id: int, body: Text, user=Depends(current_user)):
    return send(own_order(order_id, user_id=user["id"]), "user", body.text)


@router.get("/driver/orders/{order_id}/messages")
def driver_chat(order_id: int, driver=Depends(current_driver)):
    own_order(order_id, driver_id=driver["id"])
    return chat(order_id)


@router.post("/driver/orders/{order_id}/messages")
def driver_send(order_id: int, body: Text, driver=Depends(current_driver)):
    return send(own_order(order_id, driver_id=driver["id"]), "driver", body.text)


@router.get("/service/orders/{order_id}/messages", **service)
def service_chat(order_id: int):
    return chat(order_id)


@router.post("/me/orders/{order_id}/rating")
def rate(order_id: int, body: Rating, user=Depends(current_user)):
    order = own_order(order_id, user_id=user["id"])
    if order["status"] != "delivered" or order["rating"]:
        raise HTTPException(409, "You can rate a delivered order once.")
    db.insert("ratings", {"order_id": order_id, **body.model_dump(), "created_at": db.now()})
    return {"ok": True}
