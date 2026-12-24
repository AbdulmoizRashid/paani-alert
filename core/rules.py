"""Pure business rules: no database, network or UI here."""
from math import asin, cos, radians, sin, sqrt

DUPLICATE_RADIUS_M = 50
MINUTES_PER_DELIVERY = 30  # assumption for the demo, not KWSC data
WATCH_MM = 10
WARNING_MM = 15
MAX_CODE_ATTEMPTS = 5

REPORT_TYPES = ("Leak", "Flooded street", "Open manhole", "Sewage overflow", "Wire in water",
                "No water supply", "Dirty water", "Container problem", "Other")
# These belong to one household, so two nearby reports are never merged.
PERSONAL_TYPES = ("No water supply", "Dirty water", "Container problem", "Other")
BASE_URGENCY = {
    "Leak": 2,
    "Flooded street": 3,
    "Sewage overflow": 4,
    "Open manhole": 5,
    "Wire in water": 5,
    "No water supply": 4,
    "Dirty water": 3,
    "Container problem": 2,
    "Other": 2,
}
AREAS = ("Gulshan-e-Iqbal", "Gulistan-e-Jauhar", "North Nazimabad", "North Karachi",
         "Liaquatabad", "Korangi", "Landhi", "Malir", "Orangi", "Lyari", "Saddar", "Clifton")
GALLONS = (1000, 2000, 3000)
TRANSITIONS = {
    ("new", "start"): "in_progress",
    ("in_progress", "submit_fix"): "fix_submitted",
    ("fix_submitted", "confirm"): "fixed",
    ("fix_submitted", "reject"): "in_progress",
}


def distance_m(a, b):
    lat1, lon1, lat2, lon2 = map(radians, (*a, *b))
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
    return 2 * 6_371_000 * asin(sqrt(h))


def find_duplicate(reports, kind, point):
    return next(
        (
            r
            for r in reports
            if r["type"] == kind
            and kind not in PERSONAL_TYPES
            and r["status"] != "fixed"
            and distance_m((r["lat"], r["lon"]), point) <= DUPLICATE_RADIUS_M
        ),
        None,
    )


def fallback_urgency(kind):
    return {
        "urgency": BASE_URGENCY.get(kind, 3),
        "reason": f"Default rule for '{kind}'. The photo was not read by AI.",
        "by_ai": False,
    }


def next_status(status, action):
    """Return the new status, or None when the action is not allowed."""
    return TRANSITIONS.get((status, action))


def queue_position(requests, request_id):
    mine = next((r for r in requests if r["id"] == request_id), None)
    if mine is None or mine["status"] != "pending":
        return None
    ahead = [
        r
        for r in requests
        if r["status"] == "pending" and r["area"] == mine["area"] and r["id"] < mine["id"]
    ]
    return len(ahead) + 1


def eta_minutes(position):
    return position * MINUTES_PER_DELIVERY


def check_code(request, entered):
    """Return (new_status, attempts) after a driver enters a code."""
    if request["status"] != "pending":
        return request["status"], request["attempts"]
    if entered.strip() == request["code"]:
        return "delivered", request["attempts"]
    attempts = request["attempts"] + 1
    return ("disputed" if attempts >= MAX_CODE_ATTEMPTS else "pending"), attempts


def flood_level(rain_mm, flooding_reported):
    if flooding_reported or rain_mm >= WARNING_MM:
        return "warning"
    if rain_mm >= WATCH_MM:
        return "watch"
    return "clear"


def spots_near(spots, point, radius_m=2000):
    measured = ({**s, "distance_m": distance_m((s["lat"], s["lon"]), point)} for s in spots)
    return sorted((s for s in measured if s["distance_m"] <= radius_m), key=lambda s: s["distance_m"])


def flooding_near(reports, point, radius_m=2000):
    return any(
        r["type"] == "Flooded street"
        and r["status"] != "fixed"
        and distance_m((r["lat"], r["lon"]), point) <= radius_m
        for r in reports
    )
