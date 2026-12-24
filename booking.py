"""Container booking: match a customer's order with the availability the service added."""
import threading
from datetime import datetime, timedelta, timezone

import services
from adapters import db

_lock = threading.Lock()  # one server process: stops two people taking the last container


def today():
    return datetime.now(timezone(timedelta(hours=5))).date().isoformat()  # Karachi


def slots_with_space(path=None):
    """Every slot with provider details and how many containers are still free."""
    providers = {p["id"]: p for p in db.fetch_all("providers", path)}
    booked = [d["slot_id"] for d in db.fetch_all("order_details", path)]
    return [
        {
            **slot,
            "provider": providers[slot["provider_id"]]["name"],
            "provider_phone": providers[slot["provider_id"]]["phone"],
            "free": slot["capacity"] - booked.count(slot["id"]),
        }
        for slot in sorted(db.fetch_all("slots", path), key=lambda s: (s["date"], s["start_time"]))
    ]


def fits(slot, area, gallons):
    return slot["area"] == area and slot["gallons"] == gallons and slot["date"] >= today() and slot["free"] > 0


def find_slot(slot_id, area, gallons, path=None):
    return next((s for s in slots_with_space(path) if s["id"] == slot_id and fits(s, area, gallons)), None)


def trip_for(order_id, path=None):
    return next((t for t in db.fetch_all("trips", path) if t["order_id"] == order_id), None)


def order(user, area, gallons, address, slot_id=None, point=None, path=None):
    """Book a slot, or leave the order waiting. Return the order id, or None if the slot is gone."""
    with _lock:
        slot = find_slot(slot_id, area, gallons, path) if slot_id is not None else None
        if slot_id is not None and not slot:
            return None
        order_id, _ = services.request_tanker(user["name"], area, gallons, path)
        details = {"order_id": order_id, "user_id": user["id"], "slot_id": slot_id, "address": address}
        db.insert("order_details", details, path)
        trip = {"order_id": order_id, "lat": point and point[0], "lon": point and point[1]}
        if slot:
            trip |= {"price": slot["price"], "confirmed_at": db.now()}
        db.insert("trips", trip, path)
        return order_id


def assign(order_id, slot_id, path=None):
    """The service gives a waiting order a slot. Return True on success."""
    with _lock:
        request = db.fetch_one("requests", order_id, path)
        detail = next((d for d in db.fetch_all("order_details", path) if d["order_id"] == order_id), None)
        if not request or not detail or detail["slot_id"] or request["status"] != "pending":
            return False
        slot = find_slot(slot_id, request["area"], request["gallons"], path)
        if not slot:
            return False
        db.update("order_details", detail["id"], {"slot_id": slot_id}, path)
        trip = trip_for(order_id, path)
        trip_id = trip["id"] if trip else db.insert("trips", {"order_id": order_id}, path)
        db.update("trips", trip_id, {"price": slot["price"], "confirmed_at": db.now()}, path)
        return True
