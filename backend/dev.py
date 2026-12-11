"""Local development server. Set JWT_SECRET (or backend/.env) to keep logins across restarts."""
import os
import secrets
import uvicorn

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
os.chdir(BASE_DIR)

env_file = os.path.join(BASE_DIR, ".env")
if os.path.exists(env_file):
    with open(env_file, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                os.environ.setdefault(key.strip(), value.strip())

os.environ.setdefault("JWT_SECRET", secrets.token_hex(32))
if __name__ == "__main__":
    uvicorn.run("app.main:create_app", factory=True, port=8000, reload=True)
