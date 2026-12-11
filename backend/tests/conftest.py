from datetime import datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from app.main import create_app
from app.db import make_admin

def when(days):
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()

def event(**changes):
    data = dict(code="EV1", name="Rock Night", venue="Raipur", category="concert",
                starts_at=when(5), ticket_price=500, seats=10)
    return {**data, **changes}

@pytest.fixture
def db_path(tmp_path):
    return str(tmp_path / "test.db")

@pytest.fixture
def client(db_path):
    return TestClient(create_app(db_path, secret="test-secret-that-is-at-least-32-bytes"))

@pytest.fixture
def login(client, db_path):
    def _login(email="user@x.com", admin=False):
        body = {"email": email, "password": "password123"}
        client.post("/api/auth/register", json=body)
        if admin:
            make_admin(db_path, email)
        token = client.post("/api/auth/login", json=body).json()["token"]
        return {"Authorization": f"Bearer {token}"}
    return _login

@pytest.fixture
def admin(login):
    return login("admin@x.com", admin=True)
