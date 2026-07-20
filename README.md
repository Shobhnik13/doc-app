# Doctor Booking

Region-based doctor booking with a Redis-first matchmaking engine.

- **`backend/`** — Express API: atomic Redis assign-or-queue, Postgres source of truth, event-driven doctor toggles, periodic reconciliation. See `backend/README.md` for the full architecture.
- **`frontend/`** — Next.js dashboard: book doctors, watch queued requests get auto-assigned live, and toggle doctor availability. Talks to the API through a dev proxy (`/api/*` → `localhost:3000`), so no CORS setup needed.

## Run it

```bash
# terminal 1 — backend (fill backend/.env with hosted DATABASE_URL + REDIS_URL first)
cd backend
npm install
npm run db:push && npm run seed
npm run dev            # api on :3000

# terminal 2 — frontend
cd frontend
npm install
npm run dev            # ui on :3001
```

Open http://localhost:3001 — book in `del` until both doctors are taken, watch the third booking sit queued, then toggle a doctor available and see the queued booking flip to assigned.
