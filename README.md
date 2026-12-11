# Event Ticket Booking System
FastAPI + SQLite API with JWT auth, and a React + Tailwind frontend. Prices are whole rupees; dates need a timezone.

## Run both (needs Python 3.10+ and Node 18+)
    npm run setup
    npm run dev
App: http://localhost:5173 and API docs: http://localhost:8000/docs

Register in the app, then make yourself admin and log in again:

    python backend/make_admin.py you@example.com

## Tests
    npm test
Backend output: TEST_REPORT.txt

## My AI Usage
- Tool: Claude (claude.ai). It generated the backend and frontend code, tests and this setup guide.
- My reflection: TODO (write in your own words)
