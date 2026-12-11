"""Password hashing, JWT handling and request dependencies."""
import hashlib, hmac, os
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPBearer
from .db import connect

bearer = HTTPBearer()

def hash_password(password, salt=None):
    salt = salt or os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}:{digest.hex()}"

def verify_password(password, stored):
    salt = bytes.fromhex(stored.split(":")[0])
    return hmac.compare_digest(hash_password(password, salt), stored)

def create_token(user_id, secret):
    expiry = datetime.now(timezone.utc) + timedelta(hours=8)
    return jwt.encode({"sub": str(user_id), "exp": expiry}, secret, algorithm="HS256")

def get_db(request: Request):
    conn = connect(request.app.state.db_path)
    try:
        yield conn
    finally:
        conn.close()

def current_user(request: Request, creds=Depends(bearer), db=Depends(get_db)):
    try:
        claims = jwt.decode(creds.credentials, request.app.state.secret, algorithms=["HS256"],
                            options={"require": ["sub", "exp"]})
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid or expired token")
    user = db.execute("SELECT * FROM users WHERE id=?", (claims["sub"],)).fetchone()
    if not user:
        raise HTTPException(401, "Unknown user")
    return user

def admin_user(user=Depends(current_user)):
    if not user["is_admin"]:
        raise HTTPException(403, "Admin only")
    return user
