# Submission Checklist

- [x] Read the original Incubyte assessment and review every endpoint and business rule.
- [x] Confirm repository is fresh; preserve existing commit history and AI co-author trailers.
- [x] Run backend and frontend from a fresh local environment (`.venv` + `npm ci`); verify SQLite persistence across backend restart.
- [x] Verify customer registration/login; protected routes and admin-only create/update/delete/add seats.
- [x] Verify all search filter fields (name, venue, category, date range, price range).
- [x] Verify unique code on create/update, invalid ticket quantities, sold-out and past events, price at booking time, ownership, cancellation, seat restoration, and `BEGIN IMMEDIATE` transaction boundaries.
- [x] Review existing implementation decisions (whole-rupee `StrictInt` pricing, deletion blocked for events with bookings, preserving `seats` when omitted on edit, `BEGIN IMMEDIATE` write locks) and improve using TDD.
- [x] Upgrade frontend to EventSphere UI/UX with loading/error/empty states, confirmation modals, password visibility toggle, Admin Dashboard, and React component tests.
- [x] Run all backend tests (32 passed, 100% coverage), frontend tests (11 passed), and production build; update `TEST_REPORT.txt` with real outputs.
- [x] Capture real application screenshots in `docs/screenshots/` and link them in `README.md`.
- [ ] Personally review all code and complete your own reflection under `## My AI Usage` in `README.md`.
- [ ] Add original complete AI histories or permitted public share links for Claude, ChatGPT, and Antigravity in `prompts/`.
- [ ] Verify `git status` and tracked files for secrets or local DB files, then push to your fresh public GitHub repository (`incubyte-event-ticket-booking-system`) and submit before **December 13, 2026, 10:00 PM IST**.
