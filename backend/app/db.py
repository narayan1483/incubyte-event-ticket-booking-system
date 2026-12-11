"""SQLite persistence: schema, connection, and transaction helpers."""
from contextlib import contextmanager
import sqlite3

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL, is_admin INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL,
  name TEXT, venue TEXT, category TEXT, starts_at TEXT, ticket_price INTEGER,
  seats INTEGER CHECK(seats >= 0));
CREATE UNIQUE INDEX IF NOT EXISTS idx_events_code_nocase ON events(code COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES users(id), event_id INTEGER REFERENCES events(id),
  tickets INTEGER, total_price INTEGER, booked_at TEXT, status TEXT);
"""

def connect(path):
    conn = sqlite3.connect(path, timeout=15.0, isolation_level=None, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn

@contextmanager
def tx(conn):
    """Acquire an IMMEDIATE write lock before reads so concurrent checks stay consistent."""
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield conn
    except Exception:
        if conn.in_transaction:
            conn.execute("ROLLBACK")
        raise
    else:
        if conn.in_transaction:
            conn.execute("COMMIT")

def init(path):
    conn = connect(path)
    try:
        if path != ":memory:":
            conn.execute("PRAGMA journal_mode = WAL")
        conn.executescript(SCHEMA)
    finally:
        conn.close()

def make_admin(path, email):
    conn = connect(path)
    try:
        with tx(conn):
            cur = conn.execute("UPDATE users SET is_admin=1 WHERE lower(email)=?",
                               (email.strip().lower(),))
            return cur.rowcount > 0
    finally:
        conn.close()
