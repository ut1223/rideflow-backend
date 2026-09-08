# RideFlow — Build Log & Interview Prep

A step-by-step account of how this backend was actually built, from an empty folder to a running, tested PostgreSQL-backed REST API — plus interview questions drawn directly from the decisions made along the way.

For setup instructions and API reference, see [README.md](README.md). This file is for understanding *why* things are the way they are.

## Quick reference: the whole sequence

```bash
npm install
cp .env.example .env        # fill DATABASE_URL + secrets

# create the database in Postgres, then:
npx prisma migrate dev --name init
npx prisma generate

npm run seed
npm run dev

curl http://localhost:5000/api/health
```

Everything below explains why each line exists, what it touches in the codebase, and what actually went wrong the first time this was run (and how it was fixed).

---

## Table of contents

**Build steps**
0. [Prerequisites](#00-prerequisites)
1. [Scaffold the project](#01-scaffold-the-project)
2. [Install dependencies](#02-install-dependencies)
3. [Environment configuration](#03-environment-configuration)
4. [Design the Prisma schema](#04-design-the-prisma-schema)
5. [Point it at PostgreSQL](#05-point-it-at-postgresql)
6. [Create & apply the migration](#06-create--apply-the-migration)
7. [Generate the Prisma Client](#07-generate-the-prisma-client)
8. [Wire the layered architecture](#08-wire-the-layered-architecture)
9. [Authentication & authorization](#09-authentication--authorization)
10. [The ride lifecycle engine](#10-the-ride-lifecycle-engine)
11. [Everything built on top](#11-everything-built-on-top)
12. [Seed realistic data](#12-seed-realistic-data)
13. [Run it, then test it](#13-run-it-then-test-it)

**Reference**
- [Schema map](#reference--schema-map)
- [Ride status state machine](#reference--ride-status-state-machine)
- [Interview prep](#interview-prep)

---

## 00. Prerequisites

Two things had to exist before any code was written: a Node.js runtime to run the server, and a PostgreSQL instance to hold the data. Everything else — Express, Prisma, TypeScript — is a package installed on top of Node.

| Needed | Why |
|---|---|
| Node.js 20+ | Runs the TypeScript server (via `tsx`) and the Prisma CLI |
| PostgreSQL | The actual database engine — local install, Docker container, or a hosted instance (Supabase / Neon / Railway) all work, Prisma only cares about the connection string |
| npm | Ships with Node; installs and runs every script in `package.json` |

## 01. Scaffold the project

The repo started as an empty `rideflow-backend` folder, then `package.json` and `tsconfig.json` were added to declare it as a TypeScript/Node project with strict type-checking on.

The final folder layout groups files by **role**, not by feature — every request passes through the same five folders in the same order, which is what makes the codebase predictable to navigate:

```
src/
├── config/        env.ts, database.ts
├── controllers/   thin HTTP handlers
├── services/      business logic + Prisma queries
├── routes/        Express routers
├── middleware/    auth, role, validate, error, not-found
├── validators/    Zod schemas
├── utils/         jwt, password, response, pagination…
├── constants/     roles, ride-status transitions, fare config
├── types/         Express.Request augmentation
├── app.ts
└── server.ts
prisma/
├── schema.prisma
└── seed.ts
postman/
```

## 02. Install dependencies

Each package earns a specific job — nothing was added "just in case":

| Package | Job |
|---|---|
| `express` | HTTP server + routing |
| `@prisma/client` + `prisma` | Type-safe database client + migration CLI |
| `jsonwebtoken` | Sign/verify access & refresh tokens |
| `bcrypt` | One-way password hashing |
| `zod` | Runtime request validation |
| `helmet` | Secure HTTP headers by default |
| `cors` | Restrict cross-origin access to the configured frontend |
| `morgan` | Request logging |
| `dotenv` | Load `.env` into `process.env` |
| `tsx` | Run & watch TypeScript directly in dev, no manual build step |

## 03. Environment configuration

Secrets and environment-specific values never live in code. `.env.example` documents the shape; the real `.env` is gitignored. [src/config/env.ts](src/config/env.ts) reads it once at boot and fails loudly if anything required is missing:

```ts
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const env = {
  port: parseInt(process.env.PORT ?? "5000", 10),
  databaseUrl: requireEnv("DATABASE_URL"),
  jwtAccessSecret: requireEnv("JWT_ACCESS_SECRET"),
  jwtRefreshSecret: requireEnv("JWT_REFRESH_SECRET"),
  // … expiries, frontendUrl, isProduction
};
```

This means a missing `DATABASE_URL` crashes the app at startup with a clear message, instead of failing mysteriously on the first database query.

## 04. Design the Prisma schema

Before any migration runs, the data model is written once in [prisma/schema.prisma](prisma/schema.prisma) — ten models (`User`, `Driver`, `Vehicle`, `DriverDocument`, `Ride`, `RideStatusHistory`, `Payment`, `Rating`, `SupportTicket`, `Notification`), UUID primary keys throughout, and enums for every closed set of values (`Role`, `RideStatus`, `PaymentStatus`…).

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Ride {
  id       String     @id @default(uuid())
  riderId  String
  driverId String?    // null until a driver accepts
  status   RideStatus @default(REQUESTED)
  // …
  rider  User    @relation("RiderRides", fields: [riderId], references: [id])
  driver Driver? @relation("DriverRides", fields: [driverId], references: [id])
}
```

The schema is the single source of truth: Prisma generates both the SQL migration *and* the fully-typed client from this one file.

## 05. Point it at PostgreSQL

`DATABASE_URL` in `.env` is the only thing connecting the app to a real database:

```
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/rideflow"
```

[src/config/database.ts](src/config/database.ts) creates one shared `PrismaClient` instance and exposes `connectDatabase()` / `disconnectDatabase()`, called from `server.ts` on boot and on shutdown. The connection itself was verified independently of the app with:

```bash
npx prisma migrate status
```

> **What actually happened here:** the first connection attempt succeeded — credentials were valid — but Prisma reported `"The current database is not empty"` once a migration was attempted. Introspecting with `prisma db pull` against a throwaway schema file revealed a leftover `users` table (with unrelated `username`/`age` columns) and a `test` table already sitting in that database from something else entirely. Rather than assume it was safe to overwrite, that got flagged and confirmed before dropping anything.

## 06. Create & apply the migration

Normally this is one command:

```bash
npx prisma migrate dev --name init
```

It diffs the schema against the database, writes a timestamped SQL file under `prisma/migrations/`, and applies it — recording the migration in a `_prisma_migrations` tracking table so Prisma always knows what state the database is in.

> **What actually happened here:** `migrate dev` refuses to run in a non-interactive terminal (it may need to prompt about destructive changes). The equivalent was done in two explicit steps instead: `prisma migrate diff --from-empty --to-schema-datamodel` generated the raw SQL into a manually created migration folder, then `prisma migrate deploy` — the non-interactive, CI-safe command — applied it. Same result, same migration history, no interactive prompt required.

This project deliberately never uses `prisma db push` for setup: `db push` syncs the schema straight to the database with no migration file and no history, which is fine for quick prototyping but leaves nothing to review, replay, or deploy consistently across environments.

## 07. Generate the Prisma Client

```bash
npx prisma generate
```

This reads the schema and writes a fully-typed client into `node_modules/@prisma/client` — `prisma.ride.findMany(…)`, `prisma.user.create(…)`, and so on, all typed against the actual columns and relations. Every service imports the same shared client from `src/config/database.ts`.

> **What actually happened here:** regeneration failed on Windows with `EPERM: operation not permitted, rename … query_engine-windows.dll.node`. The dev server (`npm run dev`) was already running and had the native query-engine binary locked. Stopping the running `tsx watch` process freed the file; `prisma generate` then succeeded immediately.

## 08. Wire the layered architecture

Every route follows the same pipeline. Controllers stay thin on purpose — they parse the request and shape the response, nothing else. All business logic and every Prisma call live in the service layer.

```
Route → authenticate → authorize → validate → controller → service → Prisma Client → PostgreSQL
           (verify JWT)  (role check)  (Zod schema)  (thin)   (business logic)
```

Any throw at any stage — bad token, wrong role, failed validation, a business rule in the service, or a Prisma constraint — skips the rest of the chain and lands in one central error handler, which is the only place that decides what status code and JSON shape the client sees.

[src/app.ts](src/app.ts) assembles this for every one of the ten resource areas — auth, users, drivers, vehicles, rides, payments, ratings, support, notifications, admin — each mounted under its own `/api/…` prefix, followed by a catch-all 404 handler and the error handler last.

## 09. Authentication & authorization

Registration hashes the password with bcrypt (10 salt rounds) before it ever touches the database; the hash is never selected back out in any response. Login compares the hash, then issues two separate signed JWTs:

| Token | Payload | Lifetime | Secret |
|---|---|---|---|
| access | `{ userId, role }` | 15m | `JWT_ACCESS_SECRET` |
| refresh | `{ userId }` | 7d | `JWT_REFRESH_SECRET` |

Two *different* secrets, deliberately — leaking one token type doesn't compromise the other. [src/middleware/auth.middleware.ts](src/middleware/auth.middleware.ts) reads the `Authorization: Bearer <token>` header, verifies the access token, and attaches `req.user = { userId, role }`. [src/middleware/role.middleware.ts](src/middleware/role.middleware.ts) then gates by role with `authorize(ROLES.DRIVER)`, etc.

Role alone is never enough, though: a RIDER checking role only proves *a* rider is asking, not that it's *their* ride. Ownership is checked one layer deeper, inside the service:

```ts
function assertRideAccess(ride, user) {
  if (user.role === ROLES.ADMIN) return;
  if (user.role === ROLES.RIDER && ride.riderId === user.userId) return;
  if (user.role === ROLES.DRIVER && ride.driver?.userId === user.userId) return;
  throw new AppError("You do not have access to this ride", 403, "FORBIDDEN");
}
```

## 10. The ride lifecycle engine

This is the core of the app. A ride moves through a strict, server-enforced state machine — a client can never push a ride into an invalid state, no matter what it sends:

```ts
export function assertValidTransition(current, next) {
  const allowed = RIDE_STATUS_TRANSITIONS[current];
  if (!allowed.includes(next)) {
    throw new AppError(`Cannot transition ride from ${current} to ${next}`, 400, "INVALID_RIDE_STATUS");
  }
}
```

Every single transition — accept, arriving, arrived, start, complete, cancel — runs inside a `prisma.$transaction` that updates the `Ride` row *and* appends a `RideStatusHistory` row atomically, so the audit trail can never drift from the ride's actual current status.

The one genuinely tricky part: two drivers tapping "accept" on the same ride at the same instant. That's solved with a conditional write instead of a read-then-write:

```ts
const result = await tx.ride.updateMany({
  where: { id: rideId, status: "REQUESTED", driverId: null },
  data: { driverId: driver.id, status: "ACCEPTED", acceptedAt: new Date() },
});
if (result.count === 0) {
  throw new AppError("Ride is no longer available", 409, "RIDE_ALREADY_ACCEPTED");
}
```

The `WHERE` clause is the guard: only the first request that still finds `status = REQUESTED AND driverId IS NULL` can win. The loser gets `count === 0` back and a clean 409, with no lock, no race window, and no second query needed to find out it lost.

## 11. Everything built on top

With auth and the ride engine in place, the remaining domains followed the same route → controller → service pattern:

- **Fare estimation** — Haversine great-circle distance between pickup/destination, an assumed 30 km/h average speed for duration, then a linear rate card (base + per-km + per-minute). Deterministic, no external maps API.
- **Payments** — completing a ride creates a `Payment` row (PENDING) in the same transaction as the status update; the actual "gateway call" is isolated behind one function in `PaymentService` so a real provider can be dropped in later without touching controllers.
- **Ratings** — only a COMPLETED ride can be rated, only by the rider who took it, only once.
- **Support tickets & notifications** — standard CRUD scoped to the caller, with an admin-only escalation path for tickets.
- **Admin console** — dashboard KPIs computed live from the database (no hardcoded numbers), plus search/filter/sort/paginate over users, drivers, rides, payments, and tickets.

List endpoints share two small utilities worth calling out: `parsePagination` clamps `page`/`limit` (max 100) and computes `skip`/`take`; `parseSort` takes an explicit per-endpoint whitelist of sortable fields, so a client can never pass an arbitrary column into Prisma's `orderBy`.

## 12. Seed realistic data

```bash
npm run seed
```

[prisma/seed.ts](prisma/seed.ts) populates 1 admin, 2 riders, 3 drivers (one deliberately left unverified), vehicles, driver documents, a fully completed ride with status history + payment + rating, a still-requested ride, a cancelled ride, a support ticket, and notifications — enough to exercise every endpoint without registering a dozen accounts by hand first.

## 13. Run it, then test it

```bash
npm run dev
# RideFlow API listening on http://localhost:5000

curl http://localhost:5000/api/health
# {"success":true,"message":"RideFlow API is running","data":{"databaseConnected":true}}
```

From there, the two files in `postman/` take over: `RideFlow.postman_collection.json` holds every request grouped by resource, and `RideFlow.postman_environment.json` holds `baseUrl` plus empty slots for every token/id that gets captured automatically as requests run (login saves `riderAccessToken`, requesting a ride saves `rideId`, and so on) — so a full ride lifecycle can be exercised top to bottom without manually copying a single value between requests.

---

## Reference — schema map

Ten models, all UUID-keyed, wired together with the relations below:

| Relation | Meaning |
|---|---|
| `User 1—1 Driver` | Only a DRIVER-role user may have (at most) one driver profile |
| `Driver 1—N Vehicle` | A driver can register multiple vehicles |
| `Driver 1—N DriverDocument` | License, RC, insurance, ID proof uploads |
| `User(rider) 1—N Ride` | A rider's ride history |
| `Driver 1—N Ride` | Nullable `driverId` until a ride is accepted |
| `Ride 1—N RideStatusHistory` | Append-only audit trail of every status change |
| `Ride 1—1 Payment` | Created when the ride completes |
| `Ride 1—1 Rating` | Optional, rider-authored, post-completion only |
| `User 1—N SupportTicket` | Optionally linked to a specific ride |
| `User 1—N Notification` | In-app notifications, read/unread |

## Reference — ride status state machine

```
REQUESTED → ACCEPTED → DRIVER_ARRIVING → DRIVER_ARRIVED → IN_PROGRESS → COMPLETED

REQUESTED, ACCEPTED, DRIVER_ARRIVING, DRIVER_ARRIVED  ──▶  CANCELLED
                                (cancellable from any active state)
```

The happy path runs left to right through six states. From any of the first four active states the ride can also be cancelled. Any transition not drawn here — including going backwards, or touching a COMPLETED or CANCELLED ride at all — is rejected server-side with `400 INVALID_RIDE_STATUS`, regardless of what the client requests.

---

## Interview prep

Every question below is answerable directly from a decision made somewhere above — the point isn't to memorize the bullet points, it's to be able to point at the actual line of code or the actual incident (the locked Windows DLL, the stray tables in the database, the race on ride acceptance) when asked "can you walk me through that."

### Architecture

**Walk me through what happens when a request hits `POST /api/rides`.**
- Express matches the route in `ride.routes.ts`, which already ran `router.use(authenticate)` for the whole router.
- `authenticate` reads the `Authorization: Bearer` header, verifies the access JWT, attaches `req.user`.
- `authorize(ROLES.RIDER)` rejects anyone who isn't a rider with 403.
- `validate(createRideSchema)` parses `req.body` through Zod — bad lat/lng ranges or missing fields never reach the controller.
- The controller calls `rideService.requestRide()`, which opens a `prisma.$transaction` that creates the `Ride` row and its first `RideStatusHistory` row together.
- The controller wraps the result in the shared `{ success, message, data }` envelope.
- Any throw anywhere in that chain skips straight to the single `errorHandler` middleware at the bottom of `app.ts`.

**Why split Route / Controller / Service instead of writing logic straight in the route handler?**
- Controllers stay a thin translation layer between HTTP and business logic — easy to unit-test services without spinning up Express.
- Business rules (ownership, state machine, transactions) live in one place per domain instead of being duplicated across handlers.
- New transports (a Socket.IO event, a CLI script, a cron job) can call the same service functions directly without going through HTTP at all.

**How would you add real-time updates (Socket.IO) without rewriting this?**
- Services already isolate the side effects that would need to become "also emit an event" — e.g. `createNotification()` is one function called from inside the ride-completion transaction, and `PaymentService.processPayment` already isolates the simulated "gateway call" behind one call site.
- The plan is to hook a socket emit at those same call sites rather than restructure controllers/routes.

### Database & Prisma

**Why UUID primary keys instead of auto-increment integers?**
- Sequential integer IDs are guessable — `/api/rides/1042` leaks how many rides exist and invites IDOR probing by incrementing the number.
- UUIDs need no central counter, which matters if this ever runs across multiple app instances writing to the same table.
- `@default(uuid())` in the schema is the only change needed — Prisma generates them application-side.

**What's the difference between `migrate dev`, `migrate deploy`, and `db push` — and which did you actually end up using?**
- `migrate dev`: diffs the schema, writes a new migration file, applies it, and can prompt interactively about destructive changes — meant for local development.
- `migrate deploy`: applies existing migration files with no diffing and no prompts — the safe command for CI and non-interactive environments.
- `db push`: syncs schema straight to the database with no migration file at all — fine for prototyping, useless for a reviewable history.
- On this project, the working terminal was non-interactive, so `migrate dev` refused to run at all. The fix was `prisma migrate diff --from-empty --to-schema-datamodel` to generate the SQL, saved into a manually created migration folder, then applied with `migrate deploy` — same end state, same migration history, zero interactive prompts.

**What would you do if you connected to a database and found tables already in it that you didn't expect?**
- Exactly what happened here: run `prisma db pull` against a throwaway schema file to introspect what's actually there before touching anything.
- It turned up an unrelated `users` table and a `test` table — not part of this project's schema.
- Rather than assume it was safe to drop, that got surfaced explicitly and confirmed before running any destructive SQL.

**How do you keep raw Prisma/database errors from leaking to the client as unhandled 500s?**
- The central `errorHandler` pattern-matches on `Prisma.PrismaClientKnownRequestError.code`: `P2002` (unique constraint) → 409 `DUPLICATE_RECORD`, `P2025` (record not found) → 404 `NOT_FOUND`, `P2003` (FK violation) → 400 `INVALID_REFERENCE`.
- Everything else falls through to a generic 500 that only exposes the raw message outside production.

**Two drivers tap "accept" on the same ride at the same moment. What stops both from succeeding?**
- A conditional `updateMany` inside a transaction: `WHERE id = rideId AND status = 'REQUESTED' AND driverId IS NULL`.
- Only the first request that still matches that predicate actually updates a row; the database itself resolves the race, not application code.
- The second request gets `result.count === 0` back and throws a clean `409 RIDE_ALREADY_ACCEPTED` — no separate lock, no re-read, no window between checking and writing.

### Auth & security

**Why bcrypt instead of a fast hash like SHA-256 for passwords?**
- SHA-256 is designed to be fast — exactly the wrong property for password storage, since it makes brute-forcing leaked hashes cheap.
- bcrypt is deliberately slow and per-hash salted (10 rounds here), which makes both dictionary attacks and precomputed rainbow tables impractical.

**Why two separate JWT secrets for access vs. refresh tokens?**
- Blast-radius containment — a leaked access-token secret can't be used to forge refresh tokens, and vice versa.
- Also lets each token type carry a different lifetime and rotation policy independently.

**Your refresh tokens are stateless JWTs with nothing stored server-side. What's the tradeoff, and what would you change for production?**
- Upside: no database/Redis lookup needed on every refresh, simpler to reason about.
- Downside: there's no way to revoke a single refresh token before it expires — "logout" today just means the client discards the token client-side.
- Flagged directly in the README's Future Improvements as: persist refresh tokens server-side with rotation and revocation.

**Role-based middleware checks that a caller is a RIDER. Is that enough to let them view a specific ride?**
- No — role only proves *a* rider is making the request, not that it's *their* ride.
- Ownership is checked one layer deeper, in the service (`assertRideAccess`, `driverOwnsRide`) — comparing `ride.riderId` / `ride.driver.userId` against the authenticated caller before returning anything.
- This pattern repeats for every "my resource" endpoint across the app — vehicles, payments, tickets, notifications.

### Business logic

**Why enforce the ride status state machine on the server instead of trusting the client to send valid transitions?**
- Any client bug, race condition, or malicious request could otherwise push a ride into a nonsensical state — e.g. completing a ride that was never started, or reviving a cancelled one.
- A single whitelist table (`RIDE_STATUS_TRANSITIONS`) and one assertion function (`assertValidTransition`) are the only place this rule is expressed, and every lifecycle service function calls it before writing anything.
- Rejected transitions return a consistent `400 INVALID_RIDE_STATUS` regardless of which endpoint triggered them.

**How is fare calculated without integrating a real maps/routing API?**
- Haversine formula computes great-circle distance between pickup and destination lat/lng.
- Duration is derived from that distance with an assumed constant average speed (30 km/h).
- Fare is a linear rate card: base fare + distance × per-km rate + duration × per-minute rate, rounded to a whole number.
- Deterministic and dependency-free, but explicitly called out as a known limitation versus a real routing provider that accounts for actual roads and traffic.

**What happens, transactionally, when a driver marks a ride complete?**
- One `prisma.$transaction` does all of: update the `Ride` to COMPLETED with `finalFare` and `completedAt`, append a `RideStatusHistory` row, create a `Payment` row (PENDING), and create a notification for both the rider and the driver.
- All-or-nothing — if any part fails, none of it commits, so you never end up with a completed ride and no payment record.

### API design

**Why validate with Zod in middleware rather than checks inside each controller?**
- One declarative schema per route (`validate(createRideSchema)`) instead of scattered manual `if (!x) throw` checks in every controller.
- Runs before the controller or service ever sees the request — invalid input never reaches business logic.
- A single `ZodError` type is caught centrally and turned into one consistent `422 VALIDATION_ERROR` response listing every failing field at once, not just the first one found.

**How do list endpoints stop a client from sorting by an arbitrary or unsafe column?**
- `parseSort()` takes an explicit `allowedFields` whitelist per endpoint; a requested field outside that list silently falls back to a safe default rather than being passed through to Prisma's `orderBy`.
- Pagination is clamped the same way — `limit` capped at 100, invalid `page`/`limit` values fall back to defaults instead of erroring or being passed through raw.

**Every response follows the same `{ success, message, data }` shape. Why bother standardizing that?**
- A consumer can branch on `success` and a machine-readable `error` code without parsing human-readable message strings.
- List endpoints add a `pagination` block in the same envelope, so the shape stays predictable whether the caller is hitting `/rides` or `/admin/support/tickets`.

### Node & Express fundamentals

**Your `errorHandler` takes four arguments. Why does that matter to Express?**
- Express identifies error-handling middleware specifically by arity — a 4-argument `(err, req, res, next)` function is only ever invoked when something calls `next(err)` or throws synchronously inside a normal middleware/route.
- It's registered last in `app.ts` so it sits after every route and the 404 handler, catching anything that reaches it.

**What does the `asyncHandler` wrapper around every controller actually do, and why is it needed?**
- Express 4 does not automatically catch a rejected Promise returned from an `async` route handler — an unhandled rejection would otherwise crash or hang the request instead of reaching `errorHandler`.
- `asyncHandler` wraps a controller so any thrown error or rejected promise is passed to `next(err)`, keeping the single central error handler as the one place all failures converge.

**How does the server shut down cleanly, and why does that matter?**
- `server.ts` listens for `SIGINT`/`SIGTERM`, calls `server.close()` so in-flight requests finish, then `prisma.$disconnect()` to close the database connection pool, then exits.
- Without this, a deploy or restart could kill requests mid-query and leave connections dangling instead of releasing them.

### Talking about the project

**What was the hardest part of building this?**
- Good honest answers with real substance behind them: getting the ride state machine and the race-safe accept logic correct, or getting Prisma migrations working cleanly in a non-interactive environment without falling back to `db push`.

**What's explicitly out of scope right now, and what would you build next?**
- Socket.IO for real-time ride/location updates and notification delivery.
- Redis for caching and nearby-driver lookups.
- Real file storage (S3/Cloudinary) for driver documents instead of raw URLs.
- A real payment gateway behind the already-isolated `PaymentService.processPayment`.
- Refresh token persistence with rotation/revocation.
- A real routing/maps provider instead of Haversine + assumed speed.
- Rate limiting, and email/SMS/push delivery for notifications.

**What limitation would you flag to a reviewer yourself, unprompted?**
- Distance/duration/fare are computed deterministically, not from a real routing API — fine for a portfolio project, not production-accurate.
- Payment processing is simulated and always resolves to SUCCESS; the gateway call is isolated behind one function specifically so that's a contained, known-shape change later.
- Refresh tokens can't be revoked before expiry since nothing is tracked server-side.
