"""Usage: python backend/make_admin.py you@example.com"""
import os, sys
from app.db import make_admin

make_admin(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tickets.db"), sys.argv[1])
print("Admin enabled (if that email is registered). Log in again.")
