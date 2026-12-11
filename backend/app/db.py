"""SQLite persistence: schema and connection helpers."""
import sqlite3

SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL, is_admin INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL,
  name TEXT, venue TEXT, category TEXT, starts_at TEXT, ticket_price INTEGER,
  seats INTEGER CHECK(seats >= 0));
CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES users(id), event_id INTEGER REFERENCES events(id),
  tickets INTEGER, total_price INTEGER, booked_at TEXT, status TEXT);
"""

def connect(path):
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init(path):
    conn = connect(path)
    conn.executescript(SCHEMA)
    conn.close()

def make_admin(path, email):
    conn = connect(path)
    with conn:
        conn.execute("UPDATE users SET is_admin=1 WHERE email=?", (email,))
    conn.close()
