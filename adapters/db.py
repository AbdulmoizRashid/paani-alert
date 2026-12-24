"""SQLite access. Every function opens its own short connection."""
import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(os.environ.get("PAANI_DB") or Path(__file__).resolve().parent.parent / "paani.db")

SCHEMA = """
CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL, note TEXT, lat REAL NOT NULL, lon REAL NOT NULL,
    photo BLOB, fix_photo BLOB,
    urgency INTEGER NOT NULL, reason TEXT, by_ai INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'new', confirms INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, area TEXT NOT NULL, gallons INTEGER NOT NULL,
    code TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL, delivered_at TEXT
);
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, address TEXT NOT NULL, phone TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS credentials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE, login TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_hash TEXT NOT NULL UNIQUE, user_id INTEGER, expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS drivers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, phone TEXT NOT NULL, login TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    vehicle TEXT NOT NULL, provider_id INTEGER NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS driver_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_hash TEXT NOT NULL UNIQUE, driver_id INTEGER NOT NULL, expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS trips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL UNIQUE, driver_id INTEGER, lat REAL, lon REAL, price INTEGER,
    confirmed_at TEXT, departed_at TEXT, new_eta TEXT, delay_reason TEXT,
    driver_lat REAL, driver_lon REAL, driver_at TEXT
);
CREATE TABLE IF NOT EXISTS complaints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL, role TEXT NOT NULL, author_id INTEGER NOT NULL,
    category TEXT NOT NULL, note TEXT, photo BLOB, voice BLOB, voice_type TEXT,
    priority TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL, answered_at TEXT, solved_at TEXT, closed_at TEXT
);
CREATE TABLE IF NOT EXISTS complaint_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    complaint_id INTEGER NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL,
    status TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL UNIQUE, stars INTEGER NOT NULL, comment TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    auth_user_id TEXT NOT NULL UNIQUE, user_id INTEGER NOT NULL UNIQUE, email TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS report_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_id INTEGER NOT NULL, user_id INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS providers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, phone TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider_id INTEGER NOT NULL, area TEXT NOT NULL, gallons INTEGER NOT NULL,
    date TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL,
    capacity INTEGER NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS order_details (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL UNIQUE, user_id INTEGER NOT NULL,
    slot_id INTEGER, address TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS warnings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    area TEXT NOT NULL, message TEXT NOT NULL, user_id INTEGER,
    verified INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
"""


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def run(sql, params=(), path=None):
    """Execute one statement. Return rows as dicts, or the new row id for inserts."""
    with closing(sqlite3.connect(path or DB_PATH)) as con, con:
        con.row_factory = sqlite3.Row
        cur = con.execute(sql, params)
        if sql.lstrip().upper().startswith("INSERT"):
            return cur.lastrowid
        return [dict(row) for row in cur.fetchall()]


def init(path=None):
    with closing(sqlite3.connect(path or DB_PATH)) as con, con:
        con.executescript(SCHEMA)
        # Columns added after the first release: keep existing data.
        if "price" not in [row[1] for row in con.execute("PRAGMA table_info(slots)")]:
            con.execute("ALTER TABLE slots ADD COLUMN price INTEGER NOT NULL DEFAULT 0")


def insert(table, record, path=None):
    """Table and column names come from our own code, never from user input."""
    columns = ", ".join(record)
    marks = ", ".join("?" for _ in record)
    return run(f"INSERT INTO {table} ({columns}) VALUES ({marks})", tuple(record.values()), path)


def update(table, row_id, changes, path=None):
    assignments = ", ".join(f"{column} = ?" for column in changes)
    run(f"UPDATE {table} SET {assignments} WHERE id = ?", (*changes.values(), row_id), path)


def delete(table, row_id, path=None):
    run(f"DELETE FROM {table} WHERE id = ?", (row_id,), path)


def fetch_all(table, path=None):
    return run(f"SELECT * FROM {table} ORDER BY id", path=path)


def fetch_one(table, row_id, path=None):
    rows = run(f"SELECT * FROM {table} WHERE id = ?", (row_id,), path)
    return rows[0] if rows else None
