# Final QA Test Report

**Run date:** 2026-12-13
**Repository:** Event Ticket Booking System
**Scope:** Existing application; no backend business logic or schema was changed during this documentation/history workflow.

## Test results

| Suite | Command | Result |
|---|---|---:|
| Backend unit | `npm run test:backend` | 151 passed, 0 failed (15 files) |
| Backend PostgreSQL integration | `npm run test:backend:integration` | 18 passed, 0 failed (4 files) |
| Frontend unit | `npm run test:frontend` | 52 passed, 0 failed (10 files) |
| Browser E2E | `npm run test:e2e` | 1 passed, 0 failed (one end-to-end journey) |
| **Total test cases** |  | **222 passed, 0 failed, 0 skipped** |

The PostgreSQL integration and browser fixtures verify the configured connection identifies the dedicated `event_booking_test` database and test role before migrations or test writes. They do not use production credentials or databases. The integration tests exercised schema constraints, seat addition, concurrent booking/overselling, transaction rollback, booking history isolation, price snapshotting, concurrent cancellation, and exactly-once seat restoration.

The Playwright scenario covers public discovery/search, registration/login, session restoration after reload, booking, booking history, eligible cancellation, regular-user denial of admin access, and admin create/add-seats/update/delete. It also checks horizontal overflow at 375, 768, 1024, and 1440 px and refreshes the screenshots under `docs/screenshots/`.

### README screenshot refresh follow-up — 2026-12-13

- `npm run typecheck:e2e`: passed.
- `npm run test:e2e`: final run passed, 1 test. It recaptured homepage desktop, mobile, login, registration, event booking, booking history, and admin dashboard screenshots with isolated synthetic fixtures.
- One preceding refresh attempt failed because the venue assertion still expected the previous fixture text. The assertion was updated; the final run passed.
- A read-only post-run check confirmed the connection remained `event_booking_test` / `event_booking_test_user` and the E2E event and user fixtures had been cleaned up.
- The full backend/frontend suites, lint, production builds, and formatting checks above were not rerun during this screenshot refresh.

## Quality checks

| Check | Command | Result |
|---|---|---|
| Backend lint | `npm run lint:backend` | Passed |
| Frontend lint | `npm run lint:frontend` | Passed |
| Backend typecheck | `npm run typecheck:backend` | Passed |
| Frontend typecheck | `npm run typecheck:frontend` | Passed |
| E2E typecheck | `npm run typecheck:e2e` | Passed |
| Backend production build | `npm run build:backend` | Passed |
| Frontend production build | `npm run build:frontend` | Passed |
| Formatting | `npm run format:check` | Passed |

Coverage instrumentation was not run; no coverage percentage is claimed. The migration runner emitted `Can't determine timestamp` warnings while inspecting the existing numbered SQL migrations, then reported `No migrations to run`; all schema and application integration tests passed. Playwright also emitted Node.js `NO_COLOR`/`FORCE_COLOR` notices; the browser test passed.

## Historical evidence and remaining limitations

- The available Git history does not show per-feature Red-Green-Refactor commits or AI co-author trailers. This report does not infer that history from passing tests.
- No original AI conversation exports were present in the repository or recoverable from its Git history. No raw Codex rollout logs were copied or inspected.
- No Incubyte assessment PDF was present in the repository. The supplied Google Docs prompt reference was inaccessible with the available tools. See `docs/ASSESSMENT-AUDIT.md` for requirement-by-requirement evidence and statuses.
- Past events are not included in the admin event listing because the current API listing is upcoming-only; no all-events admin endpoint is documented.
- No automated coverage percentage was measured.

## Current conversation preservation

This tool session did not automatically export the complete conversation into the repository. To preserve it, request an account export in ChatGPT via **Profile → Settings → Data controls → Export data → Confirm export**, then download and inspect the archive locally. The export may contain unrelated private conversations, so do not commit an account-wide archive. Add only a genuine complete project-related original export if it can be included without disclosing unrelated private data; otherwise keep the archive private and provide a genuine share link or an approved conversation-specific export. Follow `prompts/README.md` and do not create a reconstructed transcript.

OpenAI says delivery may take up to 7 days; download while signed into the same account and within 24 hours after the notice arrives. If no conversation-specific export is supported, manually copy this complete conversation verbatim into a `.txt` file, including both sides and relevant tool output, and mark it as a manual copy. Do not ask AI to reconstruct it. Keep mixed account archives private.
