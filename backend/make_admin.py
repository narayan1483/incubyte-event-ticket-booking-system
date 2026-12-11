"""Usage: python backend/make_admin.py you@example.com"""
import os
import sys
from app.db import make_admin

if len(sys.argv) < 2:
    print("Usage: python backend/make_admin.py <email>")
    sys.exit(1)

default_db = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tickets.db")
db_path = os.getenv("DB_PATH", default_db)
email = sys.argv[1]
if make_admin(db_path, email):
    print(f"Admin enabled for {email.strip().lower()}. Log in again to refresh token.")
else:
    print(f"No user found with email {email.strip().lower()}.")
    sys.exit(1)
