from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier

import jwt
import pytest
from conftest import event


def test_signed_token_without_subject_is_rejected(client):
    token = jwt.encode({"exp": datetime.now(timezone.utc) + timedelta(minutes=1)},
                       client.app.state.secret, algorithm="HS256")
    assert client.get("/api/events", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_signed_token_without_expiry_is_rejected(client, login):
    headers = login()
    claims = jwt.decode(headers["Authorization"].split()[1], client.app.state.secret, algorithms=["HS256"])
    token = jwt.encode({"sub": claims["sub"]}, client.app.state.secret, algorithm="HS256")
    assert client.get("/api/events", headers={"Authorization": f"Bearer {token}"}).status_code == 401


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
