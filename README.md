# Appointment Slot Generator

An availability engine that generates 30-minute appointment slots, applies working-hour and lunch-break exclusions, hides past slots, and rejects duplicate or overlapping bookings.

All availability and conflict logic lives on the backend. The frontend renders what the server computes and can never create an invalid booking.

---

## Stack

| Layer    | Choice                                          | Why                                                                    |
| -------- | ----------------------------------------------- | ---------------------------------------------------------------------- |
| Backend  | Node + Express + JavaScript (ES Modules)        | Fast to run locally, simplified structure                              |
| Time     | Luxon                                           | Explicit IANA timezone handling instead of relying on the host clock    |
| Validation | Zod                                           | One schema per input, reused for both parsing and error messages        |
| Storage  | In-memory repository                            | Fast mock database store                                               |
| Frontend | React + Vite + TypeScript                       | Component isolation and instant reloads                                 |
| Tests    | Vitest + Supertest                              | Pure domain tests plus real HTTP round-trips                            |

---

## Running it

Requires Node 20+.

```bash
npm install
```

```bash
npm run dev
```

- API: <http://localhost:4000>
- App: <http://localhost:5173>

The Vite dev server proxies `/api` to port 4000, so the browser only ever talks to one origin.

Other commands:

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run build
```

Environment files are optional; every variable has a safe default. See `backend/app.js` and `client/.env.example`.

---

## Screenshots

### Home Page with Available Slots
![Home](public/screenshots/home.png)
<!-- 
## Available Slots
![Available Slots](public/screenshots/available-slots.png) -->

### Booking Page
![Booking Conflict](public/screenshots/booking.png)

### Successful Booking
![Booking Success](public/screenshots/booking-success.png)


### Workflow diagram
![Lunch Break](public/screenshots/workflow.png)

---

## Assumptions and decisions

### Timezone

**All scheduling is done in `Asia/Kolkata` (IST).**

The server never uses the host machine's local timezone for slot maths. Dates arrive as `YYYY-MM-DD`, are interpreted in `Asia/Kolkata`, and slot boundaries are constructed inside that zone. Every timestamp leaving the API (`startsAt`, `endsAt`) is a UTC ISO string, so the client is never asked to guess. The timezone is a single constant in `backend/utils/timeUtils.js`.

### Slot rules

- Working hours: **09:00 to 18:00**. Lunch break: **13:00 to 14:00**. Slot length: **30 minutes**.
- A slot exists only if its **complete** interval fits inside working hours. The grid therefore ends at `17:30 - 18:00`; a hypothetical `17:45 - 18:15` is never generated.
- `12:30 - 13:00` and `14:00 - 14:30` stay **available**. Exclusion uses half-open interval overlap (`startA < endB && startB < endA`), so touching the lunch boundary is not overlapping it.
- On today, a slot is bookable only if its start is **strictly in the future**. A slot starting exactly now counts as past.
- Bookings are excluded by real interval overlap, not by matching start times. A booking recorded at `10:15 - 10:45` blocks both `10:00` and `10:30`, which keeps the engine correct even if booking data does not align to the grid.

### Status precedence

Each slot gets exactly one status: `lunch` → `past` → `booked` → `available`, evaluated in that order. Lunch wins because it is a structural property of the day, not a consequence of data. The `bookingId` is always attached when a booking overlaps, regardless of which status was assigned.

### Past slots

Past slots are hidden in the UI by default, as required. The API still returns them with `status: "past"` and `bookable: false` so the client can show an accurate breakdown and offer an explicit "Show N past slots" toggle. Whether or not they are displayed, the server rejects any attempt to book them.

### Booking window

Availability and bookings are limited to **today through today + 90 days**. Past dates return `400` with the earliest allowed date in the error details. The date input is bounded by the same values, sourced from `GET /api/schedule` rather than the browser clock.

### Sample data

By default, the backend starts with an empty in-memory bookings repository. For test scenarios, mock booking data is generated dynamically at test execution.

---

## API

Base path `/api`. Success responses are `{ "data": ... }`, errors are `{ "error": { code, message, details? } }`.

| Method   | Path                       | Purpose                                        |
| -------- | -------------------------- | ---------------------------------------------- |
| `GET`    | `/health`                  | Liveness                                       |
| `GET`    | `/schedule`                | Timezone, working hours, lunch, today, horizon  |
| `GET`    | `/availability?date=`      | Full slot grid with per-slot status and totals  |
| `GET`    | `/bookings?date=`          | Bookings for a date                            |
| `POST`   | `/bookings`                | Create a booking                               |
| `DELETE` | `/bookings/:id`            | Cancel a booking                               |

### Example

```bash
curl "http://localhost:4000/api/availability?date=2026-07-29"
```

```bash
curl -X POST http://localhost:4000/api/bookings \
  -H 'Content-Type: application/json' \
  -d '{"date":"2026-07-29","startTime":"15:00","customerName":"Asha Menon"}'
```

### Error codes

| Status | Code                | Raised when                                                        |
| ------ | ------------------- | ------------------------------------------------------------------ |
| `400`  | `VALIDATION_ERROR`  | Malformed date/time/name, impossible calendar date, out-of-window date |
| `404`  | `NOT_FOUND`         | Unknown booking id or unknown route                                |
| `409`  | `BOOKING_CONFLICT`  | Slot already booked, or lost a race to another request             |
| `422`  | `SLOT_NOT_BOOKABLE` | Lunch break, past slot, off-grid time, outside working hours        |
| `429`  | `RATE_LIMITED`      | Rate limit exceeded                                                |
| `500`  | `INTERNAL_ERROR`    | Unexpected failure; details are never leaked outside development    |

`400` means the input was never valid. `422` means the input was well-formed but the schedule forbids it. `409` means the schedule allowed it but someone else got there first.

---

## Architecture

```
backend/
├── routes/          defines router and routes mapping (appointmentRoutes.js)
├── controllers/     request handling, input schema validation (appointmentController.js)
├── services/        availability checking and slot booking workflows (appointmentService.js)
├── data/            in-memory bookings repository (bookings.js)
├── utils/           slot generators and date/time helpers (slotGenerator.js, timeUtils.js)
├── app.js           express setup and middlewares
├── server.js        http server startup
└── package.json     backend scripts and dependencies

client/src
├── api/             typed HTTP client, ApiError, endpoint definitions
├── components/      ErrorBoundary + presentational UI primitives
├── features/        the availability feature: hooks and its components
├── hooks/           reusable useAsyncResource and useMutation
├── types/           API response types
└── utils/           date formatting
```

### Separation of concerns

- **Utils/Slot Generation** is pure. `buildDayAvailability` takes a date, bookings, `now`, and config, and returns the day. It has no idea Express or HTTP exists, which is why tests can drive it with a frozen clock.
- **Services** own use cases and throw typed domain errors. Booking creation asks availability for the truth rather than re-deriving the rules.
- **Controllers/Routes** do one job: validate query parameters and request bodies with Zod, call a service, shape the response. No business logic.
- **Data** sits behind the bookings repository. Swapping the in-memory map for a persistent database means writing one new implementation in `backend/data/bookings.js`.
- **Dependencies are injected.** `createApp({ repository, clock })` is what lets the test suite pin "now" to a fixed instant and start from an empty store.

### Reusable pieces

- Server: `AppError` subclasses, `asyncHandler`, `parseWithSchema`, the repository helper functions, the domain time helpers.
- Client: `Button`, `Card`, `Alert`, `Badge`, `Spinner`, `EmptyState`, `Field` are presentational and feature-agnostic. `useAsyncResource` and `useMutation` are generic and used by three different callers.

### Frontend to backend boundary

The client holds **no scheduling rules**. It does not know that lunch is 13:00-14:00 or that slots are 30 minutes; it renders `status` and `bookable` flags from the server and reads working hours from `GET /api/schedule`. Disabled buttons are a convenience, not a control. Every booking is re-validated server-side against a freshly computed grid, so a crafted `POST` for a lunch slot, a past slot, or an off-grid time such as `10:15` is rejected with a typed error.

---

## Error handling

**Backend**

- Every route handler is wrapped in `asyncHandler`, so thrown and rejected errors both reach the central handler.
- One `errorHandler` converts errors into the `{ error: { code, message, details } }` shape. Anything that is not an `AppError` becomes a generic `500` — internal messages and stack traces never reach the client outside development.
- `4xx` logs at warn, `5xx` logs at error with a stack, as structured JSON.
- `SIGINT`/`SIGTERM` shut the server down gracefully; `unhandledRejection` and `uncaughtException` are logged rather than silently killing the process.

**Frontend**

- `httpClient` normalises everything into an `ApiError` with a code, status and details. Network failure, a 10-second timeout, and a malformed response body each produce a distinct, readable message instead of an unhandled rejection.
- `useAsyncResource` cancels in-flight requests through `AbortSignal` when the date changes or the component unmounts, so a slow response for a previous date can never overwrite the current one.
- Recoverable errors (`409`, `422`) are shown as a warning **and trigger a refresh** of the grid, so the user immediately sees the slot that was taken. Field-level errors from the server are attached to the matching input.
- `ErrorBoundary` is a real boundary in two places: around the whole app in `main.tsx`, and around the scheduler in `App.tsx` with a `resetKey` so recovery is possible without a full page reload. A render crash inside the slot grid shows a fallback with retry and reload, not a blank page.

---

## Validation and security

- Every input is parsed by a Zod schema at the edge; unparsed request data never reaches a service.
- `date` must be `YYYY-MM-DD` **and** a real calendar date — `2026-02-30` matches the regex and is still rejected, by Luxon.
- `customerName` is trimmed, length-bounded (2-60) and restricted to a Unicode letter/space/`'`/`.`/`-` pattern, so markup like `<script>alert(1)</script>` is rejected at the boundary. React escapes on render as a second layer.
- `helmet` for security headers, CORS restricted to configured origins, `x-powered-by` disabled, JSON body capped at 16 kb, and rate limiting at 120 requests/minute.
- No secrets exist in this project, and none are read by the frontend. Configuration is validated at startup, and the process refuses to boot on an invalid value rather than running with a silently wrong port or origin.

---

## Tests

```bash
npm test
```

40 tests across two files.

`backend/tests/slots.test.js` — pure slot grid math, frozen clock:

- 18 windows generated; no window ends after 18:00
- `13:00` and `13:30` are lunch; `12:30` and `14:00` remain available
- past slots on today; a slot starting exactly now is past; a future date has none
- an overlapping `10:15 - 10:45` booking blocks two windows, while an adjacent booking blocks neither
- bookings from another date do not leak; totals always sum to the slot count

`backend/tests/api.test.js` — real HTTP through Supertest:

- booking succeeds and the slot flips to `booked`
- duplicate booking → `409`; lunch slot → `422`; past slot on today → `422`
- off-grid `10:15` and out-of-hours `18:30` → `422`
- malformed date, impossible date, past date, beyond-horizon date, bad time, missing name, script markup → `400`
- cancel frees the slot; unknown id → `404`; malformed id → `400`; unknown route → `404`

---

## AI-assisted development

AI was used to generate the initial scaffolding and to pressure-test the slot rules for edge cases. Generated code was reviewed line by line, and the behaviour was verified by tests and by driving the running app.

### Suggestions accepted

1. **"A slot starting exactly at `now` is ambiguous — decide and test it."**
   Real gap. The original condition was `slotStart < now`, which left a slot bookable at the exact second it began. Changed to `slotStart <= now` and locked it in with a test that asks for availability at exactly 15:00.

2. **"Check the lunch boundaries explicitly — `12:30-13:00` and `14:00-14:30` are the classic off-by-one."**
   Implemented as half-open overlap plus four dedicated assertions. An inclusive comparison would have wrongly excluded both boundary slots; the tests fail loudly if that regresses.

3. **"Compare booking intervals, not start times."**
   Start-time equality is only correct while all data aligns to the grid. Interval overlap is correct regardless, and is now proven by the `10:15 - 10:45` test.

### Suggestion rejected

**"Cache the generated slot grid per date to avoid recomputing it on each request."**

Rejected. Generating 18 slots is trivial work, but the grid depends on `now`, so a cache would need time-based invalidation and would risk serving a stale "available" for a slot that has just started — turning a cheap computation into a correctness bug. Rejected the optimisation and kept recomputation, which also keeps the code stateless.

**"Store bookings in an array and `find` on it."**

Partially rejected. Lookup by id is a `Map`, because cancellation is an id lookup; overlap detection still scans, which is honest for the data size and would become an indexed query the moment this moves to SQLite.

---

## Demonstration script

1. Open <http://localhost:5173>. Working hours, lunch break and timezone are shown, sourced from the server.
2. Move to tomorrow. The grid shows available slots, and `12:30` and `14:00` are present as normal bookable-boundary slots.
3. **Lunch exclusion:** `13:00` and `13:30` are rendered as a disabled "Lunch break" block.
4. **Normal booking:** select an available slot, enter a name, confirm. The slot flips to booked and the booking appears in the day list.
5. **Rejected conflict:** try to book the same slot again from a second client — or run the `curl` above twice. The API returns `409` and the UI shows the conflict warning after refreshing the grid.
6. **Past slots:** on today, past slots are hidden; the toggle reveals them as disabled. `POST` for a past slot returns `422` even though the UI never offers it.

---

## What I would do with another hour

Replace the in-memory repository with SQLite and add a unique index on `(date, start_time)` plus a transactional insert. Today's guarantee that a check-and-insert cannot interleave relies on Node's single-threaded event loop and holds only for one process. A database constraint moves that guarantee into storage, where it survives multiple workers, and the existing `BookingRepository` interface means nothing above the data layer would change.
# Appointment_Slot_Generator
