"""Passwords, sessions and login limits."""
import hashlib
import secrets
import time
from datetime import datetime, timedelta, timezone

from adapters import db

USER_DAYS = 30
SERVICE_HOURS = 12
WINDOW_SECONDS = 300
_failures = {}


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def hash_password(password, salt=None):
    salt = salt or secrets.token_bytes(16)
    key = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}${key.hex()}"


def check_password(password, stored):
    salt, _ = stored.split("$")
    return secrets.compare_digest(hash_password(password, bytes.fromhex(salt)), stored)


def login_id(phone):
    """0300 1234567, 0300-1234567 and +92 300 1234567 are the same account."""
    digits = "".join(c for c in phone if c.isdigit())
    return "0" + digits[2:] if digits.startswith("92") and len(digits) == 12 else digits


def blocked(key, limit=5):
    recent = [t for t in _failures.get(key, []) if time.monotonic() - t < WINDOW_SECONDS]
    _failures[key] = recent
    return len(recent) >= limit


def note_attempt(key):
    _failures.setdefault(key, []).append(time.monotonic())


def start_session(user_id=None):
    """user_id None means a service team session."""
    token = secrets.token_urlsafe(32)
    life = timedelta(days=USER_DAYS) if user_id else timedelta(hours=SERVICE_HOURS)
    expires = (datetime.now(timezone.utc) + life).isoformat(timespec="seconds")
    db.insert("sessions", {"token_hash": digest(token), "user_id": user_id, "expires_at": expires})
    return token


def session(token):
    rows = db.run("SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?", (digest(token), db.now()))
    return rows[0] if rows else None


def end_session(token):
    db.run("DELETE FROM sessions WHERE token_hash = ?", (digest(token),))


def start_driver_session(driver_id):
    token = secrets.token_urlsafe(32)
    expires = (datetime.now(timezone.utc) + timedelta(days=USER_DAYS)).isoformat(timespec="seconds")
    db.insert("driver_sessions", {"token_hash": digest(token), "driver_id": driver_id, "expires_at": expires})
    return token


def driver_session(token):
    rows = db.run("SELECT * FROM driver_sessions WHERE token_hash = ? AND expires_at > ?", (digest(token), db.now()))
    return rows[0]["driver_id"] if rows else None


def end_driver_session(token):
    db.run("DELETE FROM driver_sessions WHERE token_hash = ?", (digest(token),))


def end_all_driver_sessions(driver_id):
    db.run("DELETE FROM driver_sessions WHERE driver_id = ?", (driver_id,))
