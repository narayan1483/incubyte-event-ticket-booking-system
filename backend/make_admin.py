"""Usage: python backend/make_admin.py you@example.com"""
import os
import sys
from app.db import make_admin

if len(sys.argv) < 2:
    print("Usage: python backend/make_admin.py <email>")
    sys.exit(1)

backend_dir = os.path.dirname(os.path.abspath(__file__))
raw_db = os.getenv("DB_PATH", "tickets.db")
db_path = raw_db if os.path.isabs(raw_db) else os.path.join(backend_dir, raw_db)
email = sys.argv[1]
if make_admin(db_path, email):
    print(f"Admin enabled for {email.strip().lower()}. Log in again to refresh token.")
else:
    print(f"No user found with email {email.strip().lower()}.")
    sys.exit(1)
