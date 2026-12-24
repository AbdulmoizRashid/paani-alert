"""Shared by the API routers: who is calling, and safe file handling."""
import hmac
import secrets

from fastapi import Depends, Header, HTTPException, Request
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, ConfigDict

import auth
import auth_bridge
import services
from adapters import db

MAX_UPLOAD = 8 * 1024 * 1024
MAX_VOICE = 2 * 1024 * 1024
FILE_SECRET = secrets.token_bytes(32)


class Body(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


def signed_in(request: Request):
    account = auth_bridge.session_user(request.headers)
    if not account:
        raise HTTPException(401, "Please log in.")
    return account


def linked_user(account_id):
    rows = db.run("SELECT user_id FROM auth_links WHERE auth_user_id = ?", (account_id,))
    return db.fetch_one("users", rows[0]["user_id"]) if rows else None


def current_user(account=Depends(signed_in)):
    user = linked_user(account["id"])
    if not user:
        raise HTTPException(409, "Add your address and phone first.")
    return user


def current_driver(x_driver_token: str = Header("")):
    driver_id = auth.driver_session(x_driver_token)
    driver = driver_id and db.fetch_one("drivers", driver_id)
    if not driver:
        raise HTTPException(401, "Driver login needed.")
    return driver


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


def file_key(name):
    """Lets an <img> or <audio> tag open a file that the caller was allowed to see."""
    return hmac.new(FILE_SECRET, str(name).encode(), "sha256").hexdigest()[:24]


def key_ok(name, key):
    return hmac.compare_digest(key.encode(), file_key(name).encode())


def read_photo(upload):
    data = upload.file.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "Photo is larger than 8 MB.")
    try:
        return services.shrink(data)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(400, "This file is not a readable photo.")


def read_voice(upload):
    """Return (bytes, media type). The type comes from the file itself, not from the browser."""
    data = upload.file.read(MAX_VOICE + 1)
    if len(data) > MAX_VOICE:
        raise HTTPException(413, "Voice note is larger than 2 MB.")
    if data[:4] == bytes.fromhex("1a45dfa3"):
        return data, "audio/webm"
    if data[:4] == b"OggS":
        return data, "audio/ogg"
    if data[4:8] == b"ftyp":
        return data, "audio/mp4"
    raise HTTPException(400, "This file is not a voice recording.")
