import sqlite3
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from .security import create_token, get_db, hash_password, verify_password

router = APIRouter(prefix="/api/auth")

class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)

@router.post("/register", status_code=201)
def register(body: Credentials, db=Depends(get_db)):
    try:
        with db:
            db.execute("INSERT INTO users(email, password) VALUES(?,?)",
                       (body.email, hash_password(body.password)))
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Email already registered")
    return {"email": body.email}

@router.post("/login")
def login(body: Credentials, request: Request, db=Depends(get_db)):
    user = db.execute("SELECT * FROM users WHERE email=?", (body.email,)).fetchone()
    if not user or not verify_password(body.password, user["password"]):
        raise HTTPException(401, "Wrong email or password")
    return {"token": create_token(user["id"], request.app.state.secret),
            "is_admin": bool(user["is_admin"])}
