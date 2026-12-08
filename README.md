# MediSlot Clinic Appointment Booking System

Full-stack clinic appointment booking system built with **Node.js + Express + MongoDB + Mongoose** (`/backend`) and **React + Vite + React Router** (`/frontend`).

---

## 1. Architecture & Key Features

### Backend (`/backend`)
- **Database Collections (exact names):** `User`, `Doctor`, `Appointment`
- **API Endpoints under `/api/v1`:**
  1. `POST /api/v1/auth/register` — Patient registration with bcrypt password hashing and JWT issuance
  2. `POST /api/v1/auth/login` — Email/password authentication returning JWT and user profile
  3. `GET /api/v1/doctors` — Doctor listing with `node-cache` (60s TTL) and `X-Cache: MISS | HIT` headers
  4. `PATCH /api/v1/doctors/:id` — Role-protected (`doctor`, `admin`) availability update with automatic cache invalidation
  5. `GET /api/v1/appointments/my` — Patient-only listing filtering by `req.user.id` (`patientId`) and populating `doctorId` (`name`, `specialization`)
  6. `POST /api/v1/appointments` — Booking creation with `validateAppointment`, conflict detection (`409`), server-side fee calculation (`video` = 80% rounded to nearest rupee), unique `appointmentNumber` generation, and non-blocking `EventEmitter` 2-second reminder listener
  7. `PATCH /api/v1/appointments/:id/cancel` — Ownership-checked patient cancellation (`403` for different owner, `400` unless status is `booked`)
  8. `PATCH /api/v1/appointments/:id/status` — Sequential doctor status transitions (`booked -> checked-in -> in-consultation -> completed`)
  - *Note:* `GET /api/v1/appointments` (`doctor`, `admin`) also supports loading the doctor schedule in `DoctorPanel`.
- **Middleware Pipeline:** `requestLogger`, `authGuard` (JWT verification), `authorize(...roles)`, `validateAppointment`, `notFoundHandler` (404), and global `errorHandler`.

### Frontend (`/frontend`)
- **Pages & Components:** `LoginPage`, `BookAppointmentPage`, `MyAppointmentsPage`, lazy-loaded `DoctorPanel` (`React.lazy` + `Suspense`), `AppointmentCard`, `NavBar`, `ProtectedRoute`, and `AuthContext`.
- **Client Behaviors:**
  - Role-based protected routes (`/book`, `/appointments` for patients; `/doctor` for doctors/admins)
  - Render-time consultation fee calculation (`video = Math.round(fee * 0.8)`)
  - Combined client-side `status` + `visitType` filtering in `MyAppointmentsPage`
  - Optimistic/direct state updates on cancellation and status transition without refetching
  - Automatic `logout()` and redirect to `/login` on HTTP `401`
  - `AppointmentCard` displays `DD/MM/YYYY` date formatting, coloured status badges, `VIDEO` tag for video visits, and `Cancel` button only for `booked` appointments.

---

## 2. Run Instructions

### Prerequisites
- Node.js v20+ (verified on v24.13.0)
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a valid `MONGO_URI`)

### Step 1: Configure Environment
Copy the example environment file to create your local `backend/.env`:
```bash
cp backend/.env.example backend/.env
```
*(Or on Windows PowerShell: `Copy-Item backend\.env.example backend\.env`. Then set your `JWT_SECRET` and `MONGO_URI`. `frontend/.env` is optional because Vite's dev server proxies `/api` to `http://localhost:5000`; see `frontend/.env.example` if overriding `VITE_API_URL`.)*

### Step 2: Install Dependencies & Seed Database
```bash
# Backend
cd backend
npm install
npm run seed

# Frontend
cd ../frontend
npm install
```

### Step 3: Start Both Servers
Terminal 1 (Backend on port `5000`):
```bash
cd backend
npm run dev
```
*(Or `npm start` for production mode.)*

Terminal 2 (Frontend on port `5173`):
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

### Seeded Demo Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| Patient | `patient@medislot.com` | `Password123!` |
| Doctor (Cardiology) | `dr.sharma@medislot.com` | `Password123!` |
| Doctor (Dermatology) | `dr.verma@medislot.com` | `Password123!` |
| Doctor (General Medicine) | `dr.nair@medislot.com` | `Password123!` |
| Doctor (Pediatrics) | `dr.patel@medislot.com` | `Password123!` |

---

## 3. API Endpoint Contract (`/api/v1`)

| # | Method & Path | Auth / Role | Purpose | Key Status Codes |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `POST /api/v1/auth/register` | Public | Register patient account | `201`, `400`, `409` |
| 2 | `POST /api/v1/auth/login` | Public | Authenticate & issue JWT | `200`, `400`, `401` |
| 3 | `GET /api/v1/doctors` | Public | List doctors (cached 60s, `X-Cache`) | `200` |
| 4 | `PATCH /api/v1/doctors/:id` | JWT (`doctor`, `admin`) | Update availability & flush cache | `200`, `400`, `401`, `403`, `404` |
| 5 | `GET /api/v1/appointments/my` | JWT (`patient`) | Patient's bookings (`doctorId` populated) | `200`, `401`, `403` |
| 6 | `POST /api/v1/appointments` | JWT (`patient`) | Create booking + conflict check + fee + event | `201`, `400`, `401`, `403`, `409` |
| 7 | `PATCH /api/v1/appointments/:id/cancel` | JWT (`patient` owner) | Cancel `booked` appointment | `200`, `400`, `401`, `403`, `404` |
| 8 | `PATCH /api/v1/appointments/:id/status` | JWT (`doctor`, `admin`) | Sequential status update (`booked -> checked-in -> in-consultation -> completed`) | `200`, `400`, `401`, `403`, `404` |
| + | `GET /api/v1/appointments` | JWT (`doctor`, `admin`) | Doctor schedule list for `DoctorPanel` | `200`, `401`, `403`, `404` |

---

## 4. Richardson Maturity Model (RMM) Analysis

The Richardson Maturity Model grades REST APIs across four levels:

- **Level 0 (The Swamp of POX):** Uses a single endpoint (e.g., `POST /api`) and tunnels actions in the request body (`{ "action": "bookAppointment" }`), ignoring HTTP semantics.
- **Level 1 (Resources):** Introduces distinct resource URIs (e.g., `/api/v1/doctors`, `/api/v1/appointments`) instead of one monolithic RPC endpoint, but still relies on a single HTTP verb like `POST`.
- **Level 2 (HTTP Verbs & Status Codes) — Current MediSlot Implementation:** Combines distinct resource URIs with standard HTTP methods (`GET` for safe reads, `POST` for resource creation, `PATCH` for partial state updates) and meaningful HTTP status codes (`200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`).
- **Level 3 (Hypermedia Controls / HATEOAS):** Responses include hypermedia links (`_links`) telling clients which state transitions are currently valid (e.g., returning a `cancel` link only when `status === "booked"`, or `confirm` link for a doctor). MediSlot currently sits firmly at **Level 2** and can reach **Level 3** by attaching context-aware `_links` to appointment payloads.

---

## 5. Frontend Bundle Size Table

Measured from `npm run build` (`vite build`, Vite v6.4.6, 51 modules transformed in `1.06s`):

| Asset | Purpose | Raw Size | Gzipped Size |
| :--- | :--- | ---: | ---: |
| `dist/index.html` | HTML entry shell | `0.42 kB` | `0.29 kB` |
| `dist/assets/index-C7B6WYWJ.css` | Global application styles | `2.96 kB` | `1.07 kB` |
| `dist/assets/DoctorPanel-CZngW_NJ.js` | **Lazy-loaded** `DoctorPanel` route chunk (`React.lazy`) | `2.73 kB` | `1.21 kB` |
| `dist/assets/index-DxRfb0f0.js` | Main bundle (React, Router, Auth, Patient pages) | `278.56 kB` | `87.91 kB` |

Because `DoctorPanel` is split via `React.lazy(() => import('./pages/DoctorPanel'))` and `<Suspense>`, patients never download the doctor dashboard chunk during initial load.

---

## 6. Cache Timing Table (`GET /api/v1/doctors`)

Measured via integration test (`backend/tests/api.test.js`) against `node-cache` (`stdTTL: 60` seconds):

| Request Scenario | `X-Cache` Header | Handler Time (`X-Response-Time`) | Total HTTP Request Time | Behavior |
| :--- | :--- | ---: | ---: | :--- |
| First request (cold cache) | `MISS` | `3.31 ms` | `3.93 ms` | Queries MongoDB `Doctor` collection & populates cache |
| Second request (within 60s TTL) | `HIT` | `0.18 ms` | `0.50 ms` | Served directly from in-memory `node-cache` (~18x faster handler) |
| After `PATCH /api/v1/doctors/:id` | `MISS` | — | `2.22 ms` | `doctorCache.flushAll()` invalidated stale entry; re-fetched fresh state |

---

## 7. Scaling Analysis

1. **Distributed Caching (Replacing `node-cache`):**
   - *Current limitation:* `node-cache` lives inside a single Node.js process heap. When scaling horizontally behind a load balancer (N instances), availability updates on Instance A will not invalidate Instance B's cache, causing stale doctor availability for up to 60s.
   - *Production solution:* Replace `node-cache` with a shared **Redis** cluster and invalidate keys centrally on `PATCH /api/v1/doctors/:id`.
2. **Database Concurrency & Indexing:**
   - Application-level conflict checks (`findOne`) can race under concurrent requests. MediSlot mitigates this with a **MongoDB partial unique compound index** on `{ doctorId: 1, appointmentDate: 1, timeSlot: 1 }` for active statuses (`booked`, `checked-in`, `in-consultation`, `completed`), returning `11000` -> `409 Conflict` atomically.
   - Read-heavy doctor catalog queries can be offloaded to MongoDB read replicas while appointment writes remain on the primary node.
3. **Durable Asynchronous Reminders (Replacing in-process `EventEmitter`):**
   - *Current limitation:* `appointmentEvents` + `setTimeout(..., 2000)` runs in memory; if the Node process crashes or restarts within the 2-second window, pending reminders are lost.
   - *Production solution:* Push reminder jobs onto a persistent queue (e.g., **BullMQ on Redis**, **RabbitMQ**, or **AWS SQS**) with retry policies and dead-letter queues.
4. **Stateless Authentication:**
   - JWT Bearer tokens require no server-side session store, allowing API replicas to scale horizontally without sticky sessions.

---

## 8. Current Implementation Status

- **Backend API & Models:** Complete (`User`, `Doctor`, `Appointment` collections; all `/api/v1` endpoints, JWT + bcrypt, `node-cache` with 60s TTL + invalidation, `validateAppointment` pre-DB checks, conflict detection, server-side fee calculation, sequential status workflow `booked -> checked-in -> in-consultation -> completed`, and async 2-second `EventEmitter` reminder).
- **Frontend SPA:** Complete (`LoginPage`, `BookAppointmentPage`, `MyAppointmentsPage`, lazy-loaded `DoctorPanel`, `AppointmentCard`, `NavBar`, `ProtectedRoute`, `AuthContext`).
- **Verification:**
  - `backend`: `npm test` passed **8/8** integration tests against local `mongod.exe` (temporary port `27019`).
  - `frontend`: `npm run build` passed (`51` modules transformed in `1.06s`).
  - **Pending local runtime step:** Start the local `MongoDB` service (`Start-Service MongoDB` as Administrator on Windows), run `cd backend && npm run seed && npm run dev`, and run `cd frontend && npm run dev` for live browser interaction.
