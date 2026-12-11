"""Local development server. Set JWT_SECRET to keep logins across restarts."""
import os, secrets, uvicorn

os.chdir(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("JWT_SECRET", secrets.token_hex(32))
if __name__ == "__main__":
    uvicorn.run("app.main:create_app", factory=True, port=8000, reload=True)
