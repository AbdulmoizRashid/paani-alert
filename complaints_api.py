"""Complaints about a booking, from the customer or the driver, with time targets."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import Field

import orders
from adapters import db
from core import rules
from deps import (Body, current_driver, current_user, existing, file_key, key_ok, person, read_photo,
                  read_voice, service_only)

router = APIRouter(prefix="/api")
service = {"dependencies": [Depends(service_only)]}


class Statement(Body):
    text: str = Field(min_length=1, max_length=300)


class Reply(Statement):
    solved: bool = False


class Verdict(Body):
    solved: bool


def add_event(complaint, role, text):
    db.insert("complaint_events", {"complaint_id": complaint["id"], "role": role, "text": text,
                                   "status": complaint["status"], "created_at": db.now()})


def view(complaint, events, viewer):
    answer_by, solve_by = rules.complaint_deadlines(complaint["priority"], complaint["created_at"])
    done = complaint["status"] in ("solved", "closed")
    result = {k: v for k, v in complaint.items() if k not in ("photo", "voice")}
    return result | {
        "number": f"C-{complaint['id']}",
        "label": rules.COMPLAINT_CATEGORIES[complaint["category"]][0],
        "answer_by": answer_by.isoformat(),
        "solve_by": solve_by.isoformat(),
        "answer_overdue": not complaint["answered_at"] and rules.is_past(answer_by, db.now()),
        "solve_overdue": not done and rules.is_past(solve_by, db.now()),
        "mine": viewer == complaint["role"],
        "has_photo": bool(complaint["photo"]),
        "has_voice": bool(complaint["voice"]),
        "key": file_key(f"c{complaint['id']}"),
        "events": [e for e in events if e["complaint_id"] == complaint["id"]],
    }


def listing(viewer, person_id=None):
    """The other party sees only behaviour complaints, so they can give their side."""
    events = db.fetch_all("complaint_events")
    rows = reversed(db.fetch_all("complaints"))
    if viewer == "service":
        by_order = {o["id"]: o for o in orders.views()}
        return [view(c, events, viewer) | {"order": by_order.get(c["order_id"])} for c in rows]
    mine = {o["id"] for o in orders.views(**{f"{viewer}_id": person_id})}
    return [
        view(c, events, viewer) for c in rows
        if (c["role"] == viewer and c["author_id"] == person_id)
        or (c["role"] != viewer and c["category"] == "behaviour" and c["order_id"] in mine)
    ]


def visible(complaint_id, viewer, person_id):
    found = next((c for c in listing(viewer, person_id) if c["id"] == complaint_id), None)
    if not found:
        raise HTTPException(404, "Complaint not found.")
    return found


def create(role, person_id, order_id, category, note, photo, voice):
    if category not in rules.COMPLAINT_CATEGORIES:
        raise HTTPException(400, "Choose what went wrong.")
    if not orders.one(order_id, **{f"{role}_id": person_id}):
        raise HTTPException(404, "Order not found.")
    record = {"order_id": order_id, "role": role, "author_id": person_id, "category": category,
              "note": note.strip(), "priority": rules.COMPLAINT_CATEGORIES[category][1], "created_at": db.now()}
    if photo:
        record["photo"] = read_photo(photo)
    if voice:
        record["voice"], record["voice_type"] = read_voice(voice)
    complaint = existing("complaints", db.insert("complaints", record))
    add_event(complaint, role, "Complaint registered")
    return visible(complaint["id"], role, person_id)


def verdict(role, person_id, complaint_id, solved):
    """Proof first: only the person who complained can close it."""
    if not visible(complaint_id, role, person_id)["mine"]:
        raise HTTPException(403, "Only the person who complained can close it.")
    complaint = existing("complaints", complaint_id)
    if complaint["status"] != "solved":
        raise HTTPException(409, "The service team has not marked it solved yet.")
    changes = {"status": "closed", "closed_at": db.now()} if solved else {"status": "open", "solved_at": None}
    db.update("complaints", complaint_id, changes)
    add_event(complaint | changes, role, "Confirmed solved" if solved else "Not solved, opened again")
    return {"ok": True}


def statement(role, person_id, complaint_id, text):
    visible(complaint_id, role, person_id)
    add_event(existing("complaints", complaint_id), role, text)
    return {"ok": True}


@router.get("/complaint-categories")
def categories():
    return [{"id": k, "label": v[0], "priority": v[1], "answer_minutes": rules.COMPLAINT_TARGETS[v[1]][0],
             "solve_minutes": rules.COMPLAINT_TARGETS[v[1]][1]} for k, v in rules.COMPLAINT_CATEGORIES.items()]


@router.get("/complaints/{complaint_id}/{which}")
def attachment(complaint_id: int, which: str, key: str = ""):
    complaint = db.fetch_one("complaints", complaint_id)
    if not complaint or which not in ("photo", "voice") or not key_ok(f"c{complaint_id}", key) or not complaint[which]:
        raise HTTPException(404, "Not found.")
    return Response(complaint[which], media_type="image/jpeg" if which == "photo" else complaint["voice_type"])


@router.get("/me/complaints")
def user_list(user=Depends(current_user)):
    return listing("user", user["id"])


@router.post("/me/complaints")
def user_create(order_id: int = Form(...), category: str = Form(...), note: str = Form("", max_length=300),
                photo: UploadFile | None = File(None), voice: UploadFile | None = File(None),
                user=Depends(current_user)):
    return create("user", user["id"], order_id, category, note, photo, voice)


@router.post("/me/complaints/{complaint_id}/message")
def user_message(complaint_id: int, body: Statement, user=Depends(current_user)):
    return statement("user", user["id"], complaint_id, body.text)


@router.post("/me/complaints/{complaint_id}/verdict")
def user_verdict(complaint_id: int, body: Verdict, user=Depends(current_user)):
    return verdict("user", user["id"], complaint_id, body.solved)


@router.get("/driver/complaints")
def driver_list(driver=Depends(current_driver)):
    return listing("driver", driver["id"])


@router.post("/driver/complaints")
def driver_create(order_id: int = Form(...), category: str = Form(...), note: str = Form("", max_length=300),
                  photo: UploadFile | None = File(None), voice: UploadFile | None = File(None),
                  driver=Depends(current_driver)):
    return create("driver", driver["id"], order_id, category, note, photo, voice)


@router.post("/driver/complaints/{complaint_id}/message")
def driver_message(complaint_id: int, body: Statement, driver=Depends(current_driver)):
    return statement("driver", driver["id"], complaint_id, body.text)


@router.post("/driver/complaints/{complaint_id}/verdict")
def driver_verdict(complaint_id: int, body: Verdict, driver=Depends(current_driver)):
    return verdict("driver", driver["id"], complaint_id, body.solved)


@router.get("/service/complaints", **service)
def service_list():
    users = {u["id"]: u for u in db.fetch_all("users")}
    drivers = {d["id"]: d for d in db.fetch_all("drivers")}

    def author(c):
        if c["role"] == "user":
            return person(users[c["author_id"]])
        return {k: drivers[c["author_id"]][k] for k in ("id", "name", "phone")}

    return [c | {"author": author(c)} for c in listing("service")]


@router.post("/service/complaints/{complaint_id}/reply", **service)
def reply(complaint_id: int, body: Reply):
    complaint = existing("complaints", complaint_id)
    if complaint["status"] == "closed":
        raise HTTPException(409, "This complaint is closed.")
    now = db.now()
    changes = {"status": "solved" if body.solved else "answered", "answered_at": complaint["answered_at"] or now}
    if body.solved:
        changes["solved_at"] = now
    db.update("complaints", complaint_id, changes)
    add_event(complaint | changes, "service", body.text)
    return {"ok": True}
