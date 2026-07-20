# Doctor Booking System

Region-based doctor allotment (`del`, `blr`) built for high throughput: the booking hot path is a **single atomic Redis Lua script call** — Postgres is never queried per booking. Postgres is the source of truth and stays in sync via direct background writes, an event bus, and a periodic reconciliation job.

**Stack:** Node.js, Express 5, Drizzle ORM (hosted Postgres), ioredis (hosted Redis).

## How it works

**Booking (Redis-first):** `POST /bookings` runs `bookDoctor.lua` atomically in Redis:
- a doctor id is `SPOP`ped from `region:{r}:available` → booking **assigned**, doctor marked `busy`
- otherwise the requestId is `RPUSH`ed onto `region:{r}:queue` → booking **queued** (client polls `GET /bookings/:requestId`)
- either way, the outcome is synced to Postgres in the background — the response never waits on the DB

**Doctor status toggle (DB-first):** `PATCH /doctors/:id/status` writes the new status to **Postgres first**, then emits a `doctor:status-changed` event on the in-process event bus. The listener syncs Redis:
- doctor came **online** → `releaseDoctor.lua` hands them straight to the oldest queued request (auto-assign, doctor stays busy) or returns them to the available pool
- doctor went **busy** → removed from the pool

**Reconciliation job:** every 30s (`REDIS_SYNC_INTERVAL_MS`) the sync job re-reads doctors from Postgres and repairs Redis drift — rebuilds missing hashes, ensures available doctors are bookable (draining the queue if users were left waiting), and evicts busy doctors from the pool. Doctors marked busy in Redis are never touched: live booking state wins.

**Boot:** `warmRedis` rebuilds all Redis state (doctor hashes, available sets, queued bookings in FIFO order) from Postgres when Redis is empty, guarded by a marker key so a normal restart never clobbers live state.

## Structure

```
├── index.js                  # express app entry (warms redis, starts sync job)
├── config.js                 # regions, port
├── routes/                   # path wiring only
├── controllers/              # request validation + response shaping
├── services/                 # business logic (redis scripts, event listener)
├── repositories/             # all Drizzle/Postgres access
├── jobs/redisSyncJob.js      # periodic db → redis reconciliation
├── utils/                    # asyncHandler, eventBus, syncToDb
├── db/                       # drizzle schema + pg pool
├── redis/                    # ioredis client + lua scripts
├── bootstrap/warmRedis.js    # rebuild redis from postgres on boot
└── scripts/seed.js           # sample doctors + redis reset
```

## Setup

```bash
cp .env.example .env   # fill in your hosted DATABASE_URL and REDIS_URL
npm install
npm run db:push        # create tables in postgres
npm run seed           # sample doctors (2 in del, 1 in blr) + clean redis
npm run dev            # start api on :3000
```

## API

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/bookings` | `{ "userId": "u1", "region": "del" }` | `201 { requestId, status: "assigned", doctorId }` or `202 { requestId, status: "queued", position }` |
| GET | `/bookings/:requestId` | — | booking status (poll while queued) |
| PATCH | `/doctors/:id/status` | `{ "status": "available" \| "busy" }` | `{ doctorId, region, status }` — redis sync + queue auto-assign fire via event |
| GET | `/doctors?region=del` | — | roster with live statuses |
| GET | `/health` | — | `{ ok: true }` |
