"""Use cases: combine pure rules with the database."""
import secrets
from io import BytesIO

from PIL import Image, ImageOps

from adapters import db
from core import rules


def shrink(photo, size=1024):
    image = ImageOps.exif_transpose(Image.open(BytesIO(photo))).convert("RGB")
    image.thumbnail((size, size))
    out = BytesIO()
    image.save(out, "JPEG", quality=80)
    return out.getvalue()


def submit_report(kind, note, point, photo, rate, path=None):
    """Merge into a nearby open report, or create a new one. Return (id, merged)."""
    duplicate = rules.find_duplicate(db.fetch_all("reports", path), kind, point)
    if duplicate:
        db.update("reports", duplicate["id"], {"confirms": duplicate["confirms"] + 1}, path)
        return duplicate["id"], True
    rating = rate(kind, photo)
    record = {
        "type": kind, "note": note, "lat": point[0], "lon": point[1], "photo": photo,
        "urgency": rating["urgency"], "reason": rating["reason"],
        "by_ai": int(rating["by_ai"]), "created_at": db.now(),
    }
    return db.insert("reports", record, path), False


def move_report(report_id, action, fix_photo=None, path=None):
    report = db.fetch_one("reports", report_id, path)
    status = report and rules.next_status(report["status"], action)
    if not status or (action == "submit_fix" and not fix_photo):
        return False
    changes = {"status": status, **({"fix_photo": fix_photo} if fix_photo else {})}
    db.update("reports", report_id, changes, path)
    return True


def request_tanker(name, area, gallons, path=None):
    code = f"{secrets.randbelow(10_000):04d}"
    record = {"name": name, "area": area, "gallons": gallons, "code": code, "created_at": db.now()}
    return db.insert("requests", record, path), code


def close_delivery(request_id, entered, path=None):
    request = db.fetch_one("requests", request_id, path)
    if not request:
        return "missing"
    status, attempts = rules.check_code(request, entered)
    changes = {"status": status, "attempts": attempts}
    if status == "delivered" and request["status"] == "pending":
        changes["delivered_at"] = db.now()
    db.update("requests", request_id, changes, path)
    return status


def dispute_delivery(request_id, path=None):
    db.update("requests", request_id, {"status": "disputed"}, path)


def seed(path=None):
    """Sample data so the demo map is not empty after a restart."""
    if db.fetch_all("reports", path):
        return
    samples = (
        ("Leak", 24.9180, 67.0970),
        ("Open manhole", 24.8650, 67.0640),
        ("Sewage overflow", 24.9110, 67.0430),
    )
    for kind, lat, lon in samples:
        submit_report(kind, "SAMPLE DATA", (lat, lon), None, lambda k, _: rules.fallback_urgency(k), path)
