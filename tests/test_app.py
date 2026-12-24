from adapters import db
from core import rules
import services

POINT = (24.86, 67.06)


def rate(kind, _photo):
    return rules.fallback_urgency(kind)


def make_db(tmp_path):
    path = tmp_path / "test.db"
    db.init(path)
    return path


def test_nearby_same_report_merges(tmp_path):
    path = make_db(tmp_path)
    first, merged_first = services.submit_report("Leak", "", POINT, None, rate, path)
    second, merged_second = services.submit_report("Leak", "", (24.8601, 67.06), None, rate, path)
    assert (merged_first, merged_second, first) == (False, True, second)
    assert db.fetch_one("reports", first, path)["confirms"] == 2


def test_fix_needs_photo_and_neighbour(tmp_path):
    path = make_db(tmp_path)
    report_id, _ = services.submit_report("Leak", "", POINT, None, rate, path)
    assert not services.move_report(report_id, "confirm", path=path)
    assert services.move_report(report_id, "start", path=path)
    assert not services.move_report(report_id, "submit_fix", path=path)
    assert services.move_report(report_id, "submit_fix", b"photo", path=path)
    assert services.move_report(report_id, "confirm", path=path)
    assert db.fetch_one("reports", report_id, path)["status"] == "fixed"


def test_delivery_needs_the_code_and_locks_after_five_tries(tmp_path):
    path = make_db(tmp_path)
    first, code = services.request_tanker("A", "Malir", 1000, path)
    second, _ = services.request_tanker("B", "Malir", 1000, path)
    assert rules.queue_position(db.fetch_all("requests", path), second) == 2
    assert services.close_delivery(first, "nope", path) == "pending"
    assert services.close_delivery(first, code, path) == "delivered"
    assert rules.queue_position(db.fetch_all("requests", path), second) == 1
    assert [services.close_delivery(second, "x", path) for _ in range(5)][-1] == "disputed"


def test_flood_levels():
    assert [rules.flood_level(mm, False) for mm in (5, 10, 15)] == ["clear", "watch", "warning"]
    assert rules.flood_level(0, True) == "warning"


def test_photo_is_shrunk_to_jpeg():
    from io import BytesIO

    from PIL import Image

    raw = BytesIO()
    Image.new("RGBA", (3000, 2000)).save(raw, "PNG")
    small = Image.open(BytesIO(services.shrink(raw.getvalue())))
    assert (small.format, max(small.size)) == ("JPEG", 1024)


def test_gemini_without_a_key_uses_the_default_rule():
    from adapters.gemini import rate_photo

    assert rate_photo("", "any", "Open manhole", b"x") == rules.fallback_urgency("Open manhole")
