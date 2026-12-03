# Smart Campus — Room Availability Checker (team repository, Practice #13)

Team: Kassymbay Nazym (24B032147) · Kassym Gulnaz (24B032145) · Kassym Kuralay (24B032146)
Course: AI-Driven Software Engineering, KBTU.

All rooms and bookings are **fictional**. The current time is fixed at 09:00.
There is no login, no database, no payments and no real booking is ever created.

## What the app does
1. Enter the number of attendees and tick the equipment you need.
2. Only rooms with enough seats and all ticked equipment are listed.
3. Choose a room and a time and press **Check availability**.

Acceptance criteria that every change must keep:

| ID | Rule |
|----|------|
| AC1 | start time is in the future |
| AC2 | duration is > 0 and ≤ 120 minutes |
| AC3 | overlapping bookings are unavailable (touching bookings are allowed) |
| AC4 | a blocked room is unavailable |
| AC5 | the result is clear; existing bookings are never changed |
| AC6 | invalid inputs show understandable feedback |

## Setup
Requires Node.js 18 or newer.
```bash
npm install
```

## Run the app
```bash
npm run dev
```
Open http://localhost:5173 (main app) or http://localhost:5173/p12.html (single-room page).

The optional "Explain availability" button uses an offline **mock** adapter by default,
so no API key is needed. See `.env.example` if you ever want a real model — the real
`.env` file is ignored by Git and must never be committed.

## Run the tests
```bash
npm test
```
Verbose list of every test:
```bash
npx vitest run --reporter=verbose
```
Lint:
```bash
npm run lint
```

## Project files
```
index.html, p12.html        pages
src/data/rooms.js           5 fictional rooms, their fictional bookings, current time
src/domain/availability.js  booking rules AC1–AC5 (decision logic — do not change in feature PRs)
src/domain/filtering.js     capacity and equipment filters
src/domain/time.js          "HH:MM" <-> minutes
src/ui/render.js            builds messages and HTML (presentation only)
src/ui/app.js               page events
src/explain/, server/       optional explanation feature (mock by default)
src/*.test.js, src/p12/*.test.js   Vitest tests
AGENTS.md                   rules for any AI assistant working in this repository
```

## Team workflow
1. Every change starts with a GitHub **issue** (problem, expected behaviour, acceptance criteria, owner, label).
2. Work happens on a **branch** (`fix/...`, `test/...`, `docs/...`) — never directly on `main`.
3. Commit messages reference the issue, e.g. `fix: clearer message for too-long booking (#1)`.
4. Open a **pull request** into `main`; another team member reviews it. Nobody approves their own PR.
5. Merge only when tests pass **and** a human reviewer approved. Otherwise the PR stays open (NO MERGE).
