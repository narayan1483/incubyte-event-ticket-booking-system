# Event Ticket Booking System
FastAPI + SQLite backend with JWT auth. Prices are whole rupees; dates need a timezone.

## Run the backend
    cd backend
    pip install -r requirements.txt
    export JWT_SECRET="put-a-long-random-string-of-32+chars"   # PowerShell: $env:JWT_SECRET="..."
    uvicorn app.main:create_app --factory --reload
API docs: http://localhost:8000/docs

Make a registered user an admin:

    python -c "from app.db import make_admin; make_admin('tickets.db','you@example.com')"

## Tests
    python -m pytest --cov=app
Latest output: TEST_REPORT.txt

## My AI Usage
- Tool: Claude (claude.ai). It generated the backend code, tests and this setup guide.
- My reflection: TODO (write in your own words)
