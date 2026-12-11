BODY = {"email": "a@x.com", "password": "password123"}

def test_register_then_login_returns_token_and_normalized_email(client):
    assert client.post("/api/auth/register", json=BODY).status_code == 201
    res = client.post("/api/auth/login", json=BODY)
    assert res.status_code == 200
    data = res.json()
    assert data["token"]
    assert data["email"] == "a@x.com"
    assert data["is_admin"] is False

def test_duplicate_email_rejected_case_insensitively(client):
    client.post("/api/auth/register", json=BODY)
    assert client.post("/api/auth/register", json=BODY).status_code == 409
    assert client.post("/api/auth/register", json={"email": "A@X.COM", "password": "password123"}).status_code == 409
    login_res = client.post("/api/auth/login", json={"email": "A@X.COM", "password": "password123"})
    assert login_res.status_code == 200

def test_wrong_password_rejected(client):
    client.post("/api/auth/register", json=BODY)
    r = client.post("/api/auth/login", json={**BODY, "password": "wrong-password"})
    assert r.status_code == 401

def test_blank_or_short_password_and_bad_email_rejected(client):
    assert client.post("/api/auth/register", json={"email": "not-an-email", "password": "password123"}).status_code == 422
    assert client.post("/api/auth/register", json={"email": "b@x.com", "password": "short"}).status_code == 422
    assert client.post("/api/auth/register", json={"email": "b@x.com", "password": "        "}).status_code == 422
