from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier

import sqlite3
import jwt
import pytest
from fastapi.testclient import TestClient
from app.db import connect
from app.main import create_app
from conftest import event, when


def test_signed_token_without_subject_is_rejected(client):
    token = jwt.encode({"exp": datetime.now(timezone.utc) + timedelta(minutes=1)},
                       client.app.state.secret, algorithm="HS256")
    assert client.get("/api/events", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_signed_token_without_expiry_is_rejected(client, login):
    headers = login()
    claims = jwt.decode(headers["Authorization"].split()[1], client.app.state.secret, algorithms=["HS256"])
    token = jwt.encode({"sub": claims["sub"]}, client.app.state.secret, algorithm="HS256")
    assert client.get("/api/events", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_expired_or_unknown_user_token_is_rejected(client):
    secret = client.app.state.secret
    expired = jwt.encode({"sub": "1", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
                         secret, algorithm="HS256")
    unknown = jwt.encode({"sub": "9999", "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
                         secret, algorithm="HS256")
    assert client.get("/api/events", headers={"Authorization": f"Bearer {expired}"}).status_code == 401
    assert client.get("/api/events", headers={"Authorization": f"Bearer {unknown}"}).status_code == 401


def test_persistence_across_app_restart(db_path, admin, client, login):
    event_id = client.post("/api/events", json=event(seats=10), headers=admin).json()["id"]
    user = login("persist@x.com")
    client.post(f"/api/events/{event_id}/book", json={"tickets": 4}, headers=user)

    restarted_client = TestClient(create_app(db_path, secret=client.app.state.secret))
    login_res = restarted_client.post("/api/auth/login", json={"email": "persist@x.com", "password": "password123"})
    assert login_res.status_code == 200
    headers = {"Authorization": f"Bearer {login_res.json()['token']}"}
    assert restarted_client.get("/api/events", headers=headers).json()[0]["seats"] == 6
    assert restarted_client.get("/api/bookings/me", headers=headers).json()[0]["tickets"] == 4


def test_concurrent_booking_and_admin_past_update_respects_time_boundary(client, admin, login):
    event_id = client.post("/api/events", json=event(seats=10), headers=admin).json()["id"]
    user = login("race@x.com")
    barrier = Barrier(2)

    def try_book():
        barrier.wait(timeout=5)
        return client.post(f"/api/events/{event_id}/book", json={"tickets": 2}, headers=user).status_code

    def move_to_past():
        barrier.wait(timeout=5)
        payload = {k: v for k, v in event(starts_at=when(-1)).items() if k != "seats"}
        return client.put(f"/api/events/{event_id}", json=payload, headers=admin).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        f_book = pool.submit(try_book)
        f_put = pool.submit(move_to_past)
        book_code, put_code = f_book.result(), f_put.result()

    assert put_code == 200
    assert book_code in (201, 409)
    ev = client.get("/api/events?include_past=true", headers=admin).json()[0]
    bookings = client.get("/api/bookings/me", headers=user).json()
    assert ev["seats"] == (8 if book_code == 201 else 10)
    assert len(bookings) == (1 if book_code == 201 else 0)


def test_concurrent_requests_cannot_oversell(client, admin, login):
    event_id = client.post("/api/events", json=event(seats=3), headers=admin).json()["id"]
    users = [login("first@x.com"), login("second@x.com")]
    barrier = Barrier(2)
    def book(headers):
        barrier.wait(timeout=5)
        return client.post(f"/api/events/{event_id}/book", json={"tickets": 2}, headers=headers).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(book, users)) == [201, 409]
    assert client.get("/api/events", headers=admin).json()[0]["seats"] == 1
    bookings = [b for headers in users for b in client.get("/api/bookings/me", headers=headers).json()]
    assert len(bookings) == 1
    assert bookings[0]["tickets"] == 2


def test_concurrent_cancellation_restores_seats_only_once(client, admin, login):
    event_id = client.post("/api/events", json=event(), headers=admin).json()["id"]
    user = login()
    booking = client.post(f"/api/events/{event_id}/book", json={"tickets": 2}, headers=user).json()
    barrier = Barrier(2)
    def cancel(_):
        barrier.wait(timeout=5)
        return client.post(f"/api/bookings/{booking['id']}/cancel", headers=user).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(cancel, range(2))) == [200, 409]
    assert client.get("/api/events", headers=user).json()[0]["seats"] == 10


@pytest.mark.parametrize("method,path,body", [
    ("PUT", "/api/events/{id}", event()),
    ("DELETE", "/api/events/{id}", None),
    ("POST", "/api/events/{id}/add-seats", {"seats": 5}),
])
def test_customer_cannot_manage_events(client, admin, login, method, path, body):
    event_id = client.post("/api/events", json=event(), headers=admin).json()["id"]
    assert client.request(method, path.format(id=event_id), json=body, headers=login()).status_code == 403


def test_concurrent_case_insensitive_event_codes_rejected(client, admin):
    barrier = Barrier(2)

    def create_code(code):
        barrier.wait(timeout=5)
        return client.post("/api/events", json=event(code=code), headers=admin).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(create_code, ["ev_race", "EV_RACE"])) == [201, 409]


def test_db_unique_index_blocks_case_insensitive_duplicate_codes(client, db_path):
    conn = connect(db_path)
    try:
        conn.execute(
            "INSERT INTO events(code,name,venue,category,starts_at,ticket_price,seats)"
            " VALUES('RAW1','N','V','C','2030-01-01T00:00:00+00:00',100,5)"
        )
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute(
                "INSERT INTO events(code,name,venue,category,starts_at,ticket_price,seats)"
                " VALUES('raw1','N','V','C','2030-01-01T00:00:00+00:00',100,5)"
            )
    finally:
        conn.close()
