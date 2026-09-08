# RideFlow Backend

A production-style REST API backend for a ride management platform (RIDER / DRIVER / ADMIN), built as an SDE-1 portfolio project. This phase covers the full backend + PostgreSQL database — no frontend, no Socket.IO/Redis/file storage/payment gateway yet (see [Future Improvements](#future-improvements)).

For a step-by-step walkthrough of how this was built (including the real setup issues hit along the way) and a full interview prep Q&A, see [BUILD_LOG.md](BUILD_LOG.md).

## Project Overview

RideFlow models the core backend of an Uber/Ola-style platform: authentication, driver onboarding and verification, ride requests, a strict ride lifecycle state machine, fare estimation, simulated payments, ratings, support tickets, in-app notifications, and an admin console — all backed by PostgreSQL via Prisma.

## Features

- JWT access + refresh token authentication, bcrypt password hashing
- Role-based authorization (RIDER / DRIVER / ADMIN) with ownership checks
- Strict ride status state machine enforced server-side, with full status history
- Deterministic fare estimation (Haversine distance + configurable rate card)
- Driver verification workflow, vehicles, documents
- Simulated payment processing structured for a real gateway later
- Ratings, support tickets, in-app notifications
- Admin dashboard with real KPIs computed from the database (no hardcoded stats)
- Pagination, search, filtering, and whitelisted sorting on list endpoints
- Centralized error handling (Zod, Prisma, JWT, and business errors) with consistent response shape
- Prisma migrations + seed script

## Architecture

```
Route → Controller → Service → Prisma → PostgreSQL
```

Controllers are thin (parse request, call service, send response). All business logic and DB queries live in services. Input validation lives in Zod validators run as middleware. Auth/authorization live in middleware. This separation is deliberate so Socket.IO, Redis, file storage, and a real payment gateway can be added later without restructuring — e.g. `PaymentService.processPayment` already isolates the "gateway call" behind a single internal function.

## Tech Stack

Node.js · Express.js · TypeScript (strict) · PostgreSQL · Prisma ORM · JWT · bcrypt · Zod · dotenv · cors · helmet · morgan

## Folder Structure

```
rideflow-backend/
├── src/
│   ├── config/        env.ts, database.ts
│   ├── controllers/    thin HTTP handlers
│   ├── services/       business logic + Prisma queries
│   ├── routes/          Express routers
│   ├── middleware/     auth, role, validate, error, not-found
│   ├── validators/      Zod schemas
│   ├── utils/           jwt, password, response, pagination, ride-status, app-error, async-handler
│   ├── constants/       roles, ride-status transitions, fare config
│   ├── types/           AuthenticatedUser / Express.Request augmentation
│   ├── app.ts
│   └── server.ts
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── postman/
│   ├── RideFlow.postman_collection.json
│   └── RideFlow.postman_environment.json
├── .env / .env.example
└── README.md
```

## Database Schema

PostgreSQL database `rideflow`, managed with Prisma migrations. Models: `User`, `Driver`, `Vehicle`, `DriverDocument`, `Ride`, `RideStatusHistory`, `Payment`, `Rating`, `SupportTicket`, `Notification`. All primary keys are UUIDs. Key relations:

- `User 1—1 Driver` (only DRIVER-role users may have a profile)
- `Driver 1—N Vehicle`, `Driver 1—N DriverDocument`
- `User(rider) 1—N Ride`, `Driver 1—N Ride` (nullable `driverId` until accepted)
- `Ride 1—N RideStatusHistory` (append-only audit trail)
- `Ride 1—1 Payment`, `Ride 1—1 Rating`
- `User 1—N SupportTicket`, `User 1—N Notification`

### Ride status state machine

```
REQUESTED → ACCEPTED → DRIVER_ARRIVING → DRIVER_ARRIVED → IN_PROGRESS → COMPLETED
REQUESTED / ACCEPTED / DRIVER_ARRIVING / DRIVER_ARRIVED → CANCELLED
```

Any other transition (e.g. `COMPLETED → IN_PROGRESS`, `CANCELLED → ACCEPTED`) is rejected with `400 INVALID_RIDE_STATUS`. The transition table lives in `src/constants/ride-status.ts` and is enforced in `src/utils/ride-status.ts`, used by every ride lifecycle service function. Every transition writes a `RideStatusHistory` row inside the same Prisma transaction as the `Ride` update.

## Environment Setup

Copy `.env.example` to `.env` and fill in real values:

```env
PORT=5000
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/rideflow"
JWT_ACCESS_SECRET="..."
JWT_REFRESH_SECRET="..."
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"
NODE_ENV="development"
FRONTEND_URL="http://localhost:3000"
```

`JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` in this repo's `.env` were generated with `crypto.randomBytes(48).toString('hex')` — replace them for any real deployment. Never commit `.env`.

## Installation

```bash
npm install
```

## Database Setup

1. Ensure PostgreSQL is running and you have a role/database you can connect with.
2. Create the database (if it doesn't exist):
   ```sql
   CREATE DATABASE rideflow;
   ```
3. Set `DATABASE_URL` in `.env` to point at it, e.g.:
   ```
   DATABASE_URL="postgresql://rideflow_user:yourpassword@localhost:5432/rideflow"
   ```

## Migration

```bash
npx prisma migrate dev --name init
npx prisma generate
```

`migrate dev` creates the migration history under `prisma/migrations/` and applies it — this project intentionally does not use `prisma db push` as the setup path.

## Seed

```bash
npm run seed
```

Creates 1 admin, 2 riders, 3 drivers (one unverified), vehicles, driver documents, a completed ride with full status history + payment + rating, a requested ride, a cancelled ride, a support ticket, and notifications.

### Seed login credentials (development only — not real credentials)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@rideflow.dev` | `Password123!` |
| Rider 1 | `rider1@rideflow.dev` | `Password123!` |
| Rider 2 | `rider2@rideflow.dev` | `Password123!` |
| Driver 1 (verified, online) | `driver1@rideflow.dev` | `Password123!` |
| Driver 2 (verified, offline) | `driver2@rideflow.dev` | `Password123!` |
| Driver 3 (unverified) | `driver3@rideflow.dev` | `Password123!` |

## Run Locally

```bash
npm run dev
```

Server starts at `http://localhost:5000`. Health check:

```bash
curl http://localhost:5000/api/health
```

## API Documentation

All responses follow a consistent shape:

```json
// success
{ "success": true, "message": "...", "data": {} }

// paginated
{ "success": true, "message": "...", "data": [], "pagination": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 } }

// error
{ "success": false, "message": "...", "error": "ERROR_CODE" }
```

### Auth — `/api/auth`
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/register` | — | `role` optional, defaults to RIDER. Cannot register as ADMIN. |
| POST | `/login` | — | |
| POST | `/refresh` | — | Exchanges refresh token for a new access+refresh pair. |
| POST | `/logout` | — | Stateless (client discards tokens). |
| GET | `/me` | ✓ | |

### Users — `/api/users`
| Method | Path | Auth |
|---|---|---|
| GET | `/me` | ✓ |
| PATCH | `/me` | ✓ |
| GET | `/me/rides` | ✓ (paginated) |

### Drivers — `/api/drivers`
| Method | Path | Auth |
|---|---|---|
| GET | `/:driverId/ratings` | ✓ (any role) |
| POST | `/profile` | ✓ DRIVER |
| GET | `/me` | ✓ DRIVER |
| PATCH | `/me` | ✓ DRIVER (location) |
| PATCH | `/me/status` | ✓ DRIVER (`isOnline` — blocked while on an active ride) |
| POST | `/me/documents` | ✓ DRIVER |
| GET | `/me/documents` | ✓ DRIVER |
| GET | `/me/rides` | ✓ DRIVER (paginated) |
| GET | `/me/earnings` | ✓ DRIVER |

### Vehicles — `/api/vehicles`
| Method | Path | Auth |
|---|---|---|
| POST | `/` | ✓ DRIVER |
| GET | `/` | ✓ DRIVER (own only) |
| GET | `/:id` | ✓ DRIVER (own only) |
| PATCH | `/:id` | ✓ DRIVER (own only) |
| DELETE | `/:id` | ✓ DRIVER (own only) |

### Rides — `/api/rides`
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/estimate` | ✓ RIDER | Haversine distance + rate card, deterministic |
| POST | `/` | ✓ RIDER | Creates `REQUESTED` ride + history row |
| GET | `/` | ✓ | Scoped to caller's role (rider/driver own rides, admin all); filter `status`, sort `sortBy`/`sortOrder`, paginated |
| GET | `/:id` | ✓ | Ownership enforced |
| GET | `/:id/history` | ✓ | `RideStatusHistory` |
| PATCH | `/:id/accept` | ✓ DRIVER | Verified + online + no active ride; race-safe conditional update |
| PATCH | `/:id/arriving` | ✓ DRIVER | |
| PATCH | `/:id/arrived` | ✓ DRIVER | |
| PATCH | `/:id/start` | ✓ DRIVER | |
| PATCH | `/:id/complete` | ✓ DRIVER | Creates `Payment` (PENDING) + rider/driver notifications |
| PATCH | `/:id/cancel` | ✓ RIDER/DRIVER/ADMIN | Only from an active state |

### Payments — `/api/payments`
| Method | Path | Auth |
|---|---|---|
| POST | `/:rideId/process` | ✓ RIDER/ADMIN |
| GET | `/:id` | ✓ (own or ADMIN) |
| GET | `/` | ✓ (own, or all for ADMIN; filter `status`, paginated) |

### Ratings — `/api/ratings`
| Method | Path | Auth |
|---|---|---|
| POST | `/` | ✓ RIDER | Ride must be COMPLETED, owned by caller, rated once |

### Support — `/api/support`
| Method | Path | Auth |
|---|---|---|
| POST | `/tickets` | ✓ |
| GET | `/tickets` | ✓ (own, or all for ADMIN) |
| GET | `/tickets/:id` | ✓ (own or ADMIN) |
| PATCH | `/tickets/:id` | ✓ ADMIN |

### Notifications — `/api/notifications`
| Method | Path | Auth |
|---|---|---|
| GET | `/` | ✓ (paginated) |
| PATCH | `/:id/read` | ✓ |
| PATCH | `/read-all` | ✓ |

### Admin — `/api/admin` (all ✓ ADMIN)
| Method | Path |
|---|---|
| GET | `/dashboard` |
| GET | `/users` (search, filter `role`/`status`, sort, paginated) |
| GET | `/riders` |
| GET | `/drivers` (search, filter `verified`/`online`, sort, paginated) |
| GET | `/drivers/:id` |
| PATCH | `/drivers/:id/verify` |
| PATCH | `/drivers/:id/reject` |
| GET | `/rides` (search, filter `status`, sort, paginated) |
| GET | `/payments` (filter `status`, paginated) |
| GET | `/support/tickets` (filter `status`, paginated) |

### Health
`GET /api/health` — also reports `databaseConnected: boolean`.

## Authentication

Access tokens (short-lived, default 15m) carry `{ userId, role }` and are sent as `Authorization: Bearer <accessToken>`. Refresh tokens (default 7d) are exchanged via `POST /api/auth/refresh` for a new pair. This phase is stateless JWT — refresh tokens are not persisted server-side, so logout simply means the client discards its tokens (revocation/rotation is listed under Future Improvements).

## Postman Testing

Import both files from `postman/`:

- `RideFlow.postman_collection.json`
- `RideFlow.postman_environment.json` (select **RideFlow Local** as the active environment)

Requests are grouped into folders: Health, Auth, Users, Drivers, Vehicles, Rides, Payments, Ratings, Support, Notifications, Admin. Key requests carry test scripts that automatically capture `riderAccessToken`, `riderRefreshToken`, `riderId`, `driverAccessToken`, `driverRefreshToken`, `driverUserId`, `adminAccessToken`, `driverProfileId`, `vehicleId`, `rideId`, `paymentId`, `ticketId`, and `notificationId` into the environment as you go.

### Suggested run order

1. Health → Health Check
2. Auth → Register Rider, Login Rider, Get Current User
3. Auth → Register Driver, Login Driver
4. Drivers → Create Driver Profile
5. Vehicles → Add Vehicle
6. Drivers → Add Driver Document
7. Auth → Login Admin (seeded)
8. Drivers → Admin Verifies Driver
9. Drivers → Driver Goes Online
10. Rides → Estimate Fare
11. Rides → Request Ride
12. Rides → List Requested Rides (Driver view)
13. Rides → Driver Accepts Ride → Arriving → Arrived → Start → Complete
14. Rides → Get Ride Status History
15. Payments → Process Payment → Get Payment → List My Payments
16. Ratings → Rate Driver
17. Users → Get My Ride History
18. Drivers → Get My Rides (Driver), Get My Earnings
19. Admin → Dashboard KPIs, List Users, List Drivers, List Rides, List Payments
20. Support → Create Ticket → Admin Updates Ticket
21. Notifications → List My Notifications → Mark Read / Mark All Read

## Business Rules

- A user with the DRIVER role gets exactly one `Driver` profile (`userId` unique).
- Only ADMIN can verify/reject a driver; only verified drivers may accept rides or go online.
- A driver cannot go offline while on an active ride; cannot accept a ride while already on one.
- Ride status transitions are enforced server-side via a whitelist table — invalid transitions return `400 INVALID_RIDE_STATUS`.
- Ride acceptance uses a conditional `updateMany` (`status = REQUESTED AND driverId IS NULL`) inside a transaction so two drivers cannot both accept the same ride.
- Every ride status change writes a `RideStatusHistory` row in the same transaction as the `Ride` update.
- Completing a ride creates a `Payment` (PENDING) and notifications for both rider and driver, all in one transaction.
- Only completed rides can be rated, only by the rider who took them, only once.
- Passwords are bcrypt-hashed and never returned in any response.
- Ownership is checked in the service layer for every "my resource" endpoint — role alone is never sufficient.

## Future Improvements

Deliberately out of scope for this phase, but the service-layer boundaries (`RideService`, `PaymentService`, `NotificationService`) are structured so these can be added without rewriting controllers/routes:

- Socket.IO for real-time ride/location updates and notification delivery
- Redis for caching and pub/sub (e.g. nearby-driver lookups)
- Real file storage (Cloudinary/S3) for driver documents instead of raw URLs
- A real payment gateway (Razorpay/Stripe) behind `PaymentService.processPayment`
- Refresh token persistence + rotation/revocation (server-side logout)
- Live GPS tracking and a real distance/ETA provider (currently Haversine + assumed average speed)
- Email/SMS/push notifications
- Rate limiting and request throttling

## Known Limitations

- Distance/duration/fare are computed deterministically (Haversine + fixed rate card + assumed 30 km/h average speed), not from a real routing/maps API.
- Payment processing is simulated and always resolves to `SUCCESS`; the gateway call is isolated behind one function for easy replacement later.
- Refresh tokens are stateless JWTs, not tracked server-side — `logout` cannot revoke a token before it expires.
