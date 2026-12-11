BODY = {"email": "a@x.com", "password": "password123"}

def test_register_then_login_returns_token(client):
    assert client.post("/api/auth/register", json=BODY).status_code == 201
    assert client.post("/api/auth/login", json=BODY).json()["token"]

def test_duplicate_email_rejected(client):
    client.post("/api/auth/register", json=BODY)
    assert client.post("/api/auth/register", json=BODY).status_code == 409

def test_wrong_password_rejected(client):
    client.post("/api/auth/register", json=BODY)
    r = client.post("/api/auth/login", json={**BODY, "password": "wrong-password"})
    assert r.status_code == 401
