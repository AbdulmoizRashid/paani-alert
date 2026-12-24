"""Orders joined with slot, customer, driver and timings."""
from datetime import datetime

import booking
from adapters import db
from core import rules


def deadline(slot, trip):
    """When the delivery is promised: the new time if delayed, else the end of the slot."""
    if trip.get("new_eta"):
        return datetime.fromisoformat(trip["new_eta"])
    return slot and datetime.fromisoformat(f"{slot['date']}T{slot['end_time']}:00+05:00")


def stage(order, slot, trip):
    if order["status"] != "pending":
        return order["status"]
    if not slot:
        return "waiting"
    return "on_the_way" if trip.get("departed_at") else "confirmed"


def views(user_id=None, driver_id=None):
    """user_id: that customer's orders. driver_id: that driver's. Neither: the service team.

    The delivery code goes only to the customer."""
    details = {d["order_id"]: d for d in db.fetch_all("order_details")}
    trips = {t["order_id"]: t for t in db.fetch_all("trips")}
    slots = {s["id"]: s for s in booking.slots_with_space()}
    users = {u["id"]: u for u in db.fetch_all("users")}
    drivers = {d["id"]: d for d in db.fetch_all("drivers")}
    ratings = {r["order_id"]: r for r in db.fetch_all("ratings")}
    result = []
    for order in reversed(db.fetch_all("requests")):
        detail = details.get(order["id"])
        trip = trips.get(order["id"], {})
        if user_id is not None and (not detail or detail["user_id"] != user_id):
            continue
        if driver_id is not None and trip.get("driver_id") != driver_id:
            continue
        slot = detail and slots.get(detail["slot_id"])
        driver = drivers.get(trip.get("driver_id"))
        now_stage = stage(order, slot, trip)
        promised = deadline(slot, trip)
        view = {k: order[k] for k in ("id", "name", "area", "gallons", "status", "created_at", "delivered_at")}
        view |= {k: trip.get(k) for k in ("price", "confirmed_at", "departed_at", "new_eta", "delay_reason")}
        view |= {
            "address": detail and detail["address"],
            "slot": slot,
            "stage": now_stage,
            "late": bool(promised) and order["status"] == "pending" and rules.is_past(promised, db.now()),
            "point": [trip["lat"], trip["lon"]] if trip.get("lat") is not None else None,
            "driver": driver and {k: driver[k] for k in ("id", "name", "phone", "vehicle")},
            "driver_location": None,
            "eta_minutes": None,
            "rating": ratings.get(order["id"]) and ratings[order["id"]]["stars"],
        }
        if now_stage == "on_the_way" and trip.get("driver_lat") is not None:
            here = [trip["driver_lat"], trip["driver_lon"]]
            view["driver_location"] = {"point": here, "at": trip["driver_at"]}
            view["eta_minutes"] = view["point"] and rules.eta_from_distance(here, view["point"])
        if user_id is not None:
            view["code"] = order["code"]
        else:
            view["phone"] = detail and users[detail["user_id"]]["phone"]
        result.append(view)
    return result


def one(order_id, **who):
    return next((o for o in views(**who) if o["id"] == order_id), None)


def forget_location(order_id):
    trip = booking.trip_for(order_id)
    if trip:
        db.update("trips", trip["id"], {"driver_lat": None, "driver_lon": None, "driver_at": None})
