# ABHI Clinic: project guide

The one reference for this repository, written for coding agents and for people. It replaces the old README, START, DEPLOYMENT, PRD, PROJECT_ANALYSIS, TEST_REPORT and backend README files. Everything here was checked against the code in December 2026. If the code and this file disagree, trust the code and update this file.

The product has had several names: Arogya Clinic, New Life Clinic, Goclinicbox. They are all this app. The live site is `clinic.drabhishekanand.co.in`.

---

## 1. What the app is

A clinic and OPD (outpatient) management system for a single clinic:

- reception books appointments and registers patients
- doctors run their consultation queue and write prescriptions
- the pharmacy sells medicines from batch-tracked stock
- billing creates invoices and records payments
- admins manage users, roles, settings and reports

| Part | Stack | Folder | Hosted on |
|---|---|---|---|
| Frontend | Next.js 14 (App Router, all client components), React 18, Tailwind CSS, lucide-react, Recharts | `frontend/` | Vercel |
| Backend | Python, FastAPI, SQLAlchemy 2, Pydantic v2, PyJWT, Uvicorn | `backend/` | Render (`render.yaml`) |
| Database | PostgreSQL on Supabase, reached through the transaction pooler (Tokyo region, so each query has noticeable latency) | none | Supabase |

The frontend has no database access and no API routes of its own. All data goes through the FastAPI REST API under `/api/v1`.

---

## 2. Running it locally

### Backend (terminal 1)

```bash
cd backend
python3 -m venv venv          # first time only
./venv/bin/pip install -r requirements.txt
./venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --timeout-graceful-shutdown 3
```

- Use `./venv/bin/python -m uvicorn`, not `uvicorn` or `./venv/bin/uvicorn`. The scripts inside the existing venv were created at an older folder path, so their shebangs are broken.
- Always pass `--timeout-graceful-shutdown`. Browsers hold an open realtime (SSE) connection. Without the flag, `--reload` waits forever for it to close, and the server stops answering after a code change. If that happens, press Ctrl+C (twice if needed) and restart. If port 8000 is still taken, run `lsof -ti tcp:8000 | xargs kill`.
- API docs: `http://127.0.0.1:8000/docs`. Health check: `http://127.0.0.1:8000/health`.

### Frontend (terminal 2)

```bash
cd frontend
npm install                   # first time only
npm run dev                   # http://localhost:3000
```

Run only one copy of each server. If Next.js starts on 3001 because 3000 is busy, logins fail with a CORS error, because the backend only allows the configured origins.

### Environment files (never commit them; both are gitignored)

`backend/.env`, template in `backend/.env.example`. Settings are read by `backend/app/core/config.py`:

| Key | Purpose |
|---|---|
| `DATABASE_URL` | Postgres URL (Supabase pooler, port 6543). If it is missing, the code falls back to a local SQLite `clinic.db`, which is not the real data. |
| `SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES` (720), `REFRESH_TOKEN_EXPIRE_DAYS` (14) | JWT signing and lifetimes |
| `BACKEND_CORS_ORIGINS` | Allowed frontend origins. `*.vercel.app` preview URLs are also allowed by a regex in `main.py`. |
| `INITIAL_SUPER_ADMIN_*` | The first super-admin account, created at startup if it doesn't exist |
| `ENVIRONMENT`, `DEBUG`, `PROJECT_NAME`, `API_V1_STR` | General settings |

`frontend/.env.local`, template in `frontend/.env.example`:

| Key | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend base URL. Works with or without a trailing `/api/v1`. |
| `NEXT_PUBLIC_USE_API_PROXY` | Optional, `true` routes calls through the Next.js `/api/v1` rewrite in `next.config.js`. By default the browser calls the backend directly. |

The local `.env` points at the **production** Supabase database. Anything you create, edit or delete while running locally changes real clinic data. Test with read-only queries, or point `DATABASE_URL` at a separate database.

---

## 3. Repository map

```
backend/
  app/
    main.py                 FastAPI app, CORS, middleware, startup (lifespan)
    api/deps.py             get_current_user, require_permission(...)
    api/v1/router.py        mounts every endpoint module under /api/v1
    api/v1/endpoints/       one file per domain (see section 5)
    core/config.py          settings from .env
    core/security.py        password hashing, JWT create/decode
    core/cache.py           in-memory read cache (fast_cache) and WRITE_INVALIDATES
    core/realtime.py        realtime_manager: SSE/WebSocket broadcast
    db/session.py           two connection pools (writes, autocommit reads), get_db
    db/parallel.py          run_parallel_reads(): independent queries at the same time
    db/init_db.py           creates roles/permissions, super admin, seed data (runs at startup)
    models/                 SQLAlchemy tables (section 4)
    schemas/                Pydantic request/response models
  alembic/                  schema migrations (see section 4, "Changing the schema")
  *.py at backend root      one-off scripts and test scripts (see section 9)

frontend/
  app/<route>/page.jsx      one folder per screen (section 6)
  components/               UI, grouped by domain: appointments/, billing/, clients/, consultation/,
                            dashboard/, pharmacy/, inventory/, reports/, revenue/, services/, ...
  context/AppContext.jsx    global state in three contexts: useAuth(), useUI(), useClinicData()
  services/api.js           every backend call, auth headers, client cache, normalizers
  services/realtime.js      SSE connection, cross-tab sync, onClinicDataChange()
  services/dashboardCache.js  IndexedDB snapshot of dashboard data for instant reloads
  data/doctorSlots.js       OPD slot time maths (expiry, auto-selection)
  data/options.js           fixed option lists for forms/filters (categories, follow-up types, ...)
  components/AuthGuard.jsx  login redirect and per-route permission check

render.yaml                 Render service definition for the backend
.mcp.json                   Supabase MCP config with an access token (local only, gitignored)
.agents/skills/             Supabase agent skills (third-party, not project docs)
```

---

## 4. Data model (PostgreSQL)

Inspect the live schema before changing it, for example with the Supabase MCP `list_tables`.

### Changing the schema (Alembic)

`create_all` still runs at startup, but it only creates **missing tables**. It never adds columns or indexes to existing ones, which is how the database drifted from the models before. Every schema change goes through Alembic:

```bash
cd backend
./venv/bin/python -m alembic revision --autogenerate -m "describe the change"   # then READ and edit the file
./venv/bin/python -m alembic upgrade head --sql      # review the SQL without touching the database
./venv/bin/python -m alembic upgrade head            # apply (production database; get approval first)
```

- Autogenerate also reports old JSON/JSONB and timestamp type differences that are harmless. Delete those from generated files rather than applying them blindly.
- A brand-new empty database: start the app once (`create_all` builds everything), then run `alembic stamp head`.
- Revisions: `a5c532006942` (medicine batches), `b7d2e41f9c10` (indexes and patient foreign keys), then `c4e8a1f2d3b5` (pharmacy ledger indexes: `stock_movements(created_at)`, `stock_movements(medicine_id, created_at)`, `dispensing_records(created_at)`), then `d5a9b3c7e1f4` (age in months: `patients.age_months`, `appointments.patient_age_months`, `consultations.patient_age_months`). The code needs the `d5a9b3c7e1f4` columns, so add them before deploying it; its `ADD COLUMN IF NOT EXISTS` statements can be run on their own, without the earlier pending revisions. They were added to production that way on 14 December 2026, so `alembic_version` doesn't record it. In December 2026 the production database was still on `a5c532006942` (`alembic_version`), so check it before upgrading.

### Foreign keys

| Link | On delete |
|---|---|
| `appointments.patient_id` → `patients.id` | CASCADE |
| `consultations.patient_id` → `patients.id` | CASCADE |
| `consultations.appointment_id` → `appointments.id` | SET NULL (the medical record is kept) |

These are `DEFERRABLE INITIALLY DEFERRED`, so they're checked at commit. A consultation or appointment must therefore point at a real patient row: `POST /consultations` returns 400 for an unregistered patient.

These links have **no** foreign key yet, on purpose:
- `doctor_id` everywhere: deleting a doctor is a hard delete.
- `invoices`, `payments` and `dispensing_records` `patient_id`: walk-in sales use the placeholder `WALK-IN`.
- `stock_movements.medicine_id`: some point at permanently deleted medicines.

| Table | Model file | Notes |
|---|---|---|
| `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `audit_logs` | `auth.py` | Login accounts and role-based access |
| `doctors`, `doctor_profile_audits` | `doctor.py` | Doctor profile, per-weekday OPD slots, photo, letterhead, change history |
| `patients` | `patient.py` | Patient registry. `id` is the UHID. |
| `appointments` | `appointment.py` | Bookings: date, slot, `serial_no`/`token`, status, `patient_id`, `doctor_id` |
| `consultations` | `consultation.py` | Doctor's notes, vitals, prescription, linked to an appointment |
| `medicines`, `medicine_batches`, `stock_movements`, `dispensing_records` | `pharmacy.py` | Medicine catalogue, batches with expiry/cost/price, stock ledger, pharmacy sales |
| `invoices`, `payments` | `billing.py` | Bills (line items in a JSON `items` column) and individual payments |
| `clinical_services`, `clinical_service_categories`, `service_audit_logs` | `service.py` | Billable services and procedures (dressing, etc.) |
| `lab_tests`, `lab_test_categories`, `lab_test_audit_logs` | `lab_test.py` | Lab test catalogue |
| `invoice_layout_settings` | `clinic_setting.py` | Printed invoice layout |

Records are linked mostly by **string IDs and copied names** (`patient_id`, `patient_name`, `doctor_name`), not database foreign keys. Some old rows have no `patient_id`. When matching records to a patient, match by ID. Use the name only for rows with no ID, because two patients can share a name.

### ID formats

| Thing | Format | Made in |
|---|---|---|
| Patient (UHID) | `UHID-YYYYMMDD-NNN`, counter resets daily (e.g. `UHID-20261117-005`). Older rows use `UHID-2026-NNNN`. | `patients.py` `generate_daily_patient_id` |
| Appointment | `APT-<n>` (sequential). Follow-ups booked from a consultation: `APT-FU-<n>` | `appointments.py`, `consultations.py` |
| Queue token | `#<n>`, see section 7.2 | `appointments.py` |
| Invoice | `INV-YYYY-MMDD`, with a suffix such as `-01` added to keep it unique | `billing.py` `create_invoice` |
| Pharmacy sale | `DSP-YYYYMMDD-NNNN`. It also creates an invoice with `invoice_type="Pharmacy"`. | `pharmacy.py` dispense |

---

## 5. Backend API

All routes are under `/api/v1`. Every route except login and refresh needs `Authorization: Bearer <access token>`. Permissions are checked with `Depends(require_permission("module:action"))` or `get_current_user` (`app/api/deps.py`).

| Prefix | File | What it does |
|---|---|---|
| `/auth` | `auth.py` | `login`, `refresh`, `me`, `logout`, `change-password`, `setup-super-admin` |
| `/users` | `users.py` | User CRUD, `roles`, `permissions`, `audit-logs`, password reset |
| `/doctors` | `doctors.py` | Doctor CRUD, availability, status, photo/letterhead/documents upload, history |
| `/patients` | `patients.py` | Patient CRUD. Delete also removes that patient's appointments, consultations, invoices, payments and dispensing records. |
| `/appointments` | `appointments.py` | List (filter by date/doctor/status), book, edit/reschedule (`PUT /{id}`, see 7.8), `{id}/edit-history`, delete |
| `/consultations` | `consultations.py` | Create/update, `complete`, edit a completed consultation (`PUT /{id}` with `edit_reason`, see 7.8), `{id}/edit-history`, `change-patient`, patient history |
| `/services` | `services.py` | Clinical services and categories, archive/restore, audit log |
| `/lab-tests` | `lab_tests.py` | Lab test catalogue |
| `/pharmacy` | `pharmacy.py` | Medicines, batches, `stock-in`, `stock-adjustment`, `dispense`, `movements`, `analytics`, Excel `import`, audit trail |
| `/billing` (also mounted at `/invoices`) | `billing.py` | Invoices CRUD, `{id}/payment`, `{id}/cancel`, `{id}/refund`, `analytics`, `payments`, `receptionist-cash`, `services`, invoice `layout-settings` |
| `/dashboard` | `dashboard.py` | `GET /metrics`: every dashboard figure in one response |
| `/reports` | `reports.py` | `overview`, `financial`, `patients`, `appointments`, `pharmacy`, `doctor-performance`, `export`, `filters` |
| `/realtime` | `realtime.py` | `GET /events` (Server-Sent Events) and `/ws` (WebSocket) |

Plus `GET /health` outside `/api/v1`.

### Startup (`main.py` lifespan)

1. `create_all` creates any missing tables.
2. `init_db()` creates roles, permissions and the super admin, and seeds data if it's missing.
3. The realtime manager is registered.
4. The dashboard metrics cache is warmed in the background.

---

## 6. Frontend

### Screens (`frontend/app/`)

| Route | Screen |
|---|---|
| `/login` | Login |
| `/dashboard` | Role-specific dashboard: Quick Actions, KPI cards, revenue, alerts. Doctors get `DoctorDashboardView`. |
| `/appointments`, `/appointments/new` | Appointment list/schedule and booking |
| `/consultation` | Doctor's consultation desk: today's queue, notes, prescription, complete, next patient |
| `/clients`, `/clients/create`, `/clients/[id]/edit` | Patient registry (patients were once called "clients") |
| `/clients/[id]` | Full patient record: profile, medical history, visits, prescriptions, appointments (`GET /patients/{id}/record`; consultation details need `consultations:view`) |
| `/follow-ups` | Follow-up tracking |
| `/staff`, `/staff/[id]`, `/doctors/[id]` | Doctors and staff, doctor profile and weekly slots |
| `/pharmacy` | Pharmacy sales (dispense) |
| `/inventory`, `/inventory/restock` | Medicine stock, batches, stock-in |
| `/billing`, `/billing/new`, `/invoices`, `/invoices/new` | Invoices, payments, new bill (with optional follow-up booking) |
| `/services`, `/lab-tests` | Catalogues |
| `/reports` | Reports and exports |
| `/users`, `/settings`, `/profile` | Admin and account |
| `/prescriptions`, `/schedule`, `/equipment`, `/checklists`, `/inspections`, `/cleaning-jobs` | Secondary screens. `/schedule`, `/cleaning-jobs`, `/equipment`, `/checklists` and `/inspections` only redirect (nothing is built behind them). |

### Auth and permissions

- On login, `services/api.js` stores `arogya_access_token`, `arogya_refresh_token` and `arogya_user` in `localStorage`. An expired access token is refreshed automatically.
- `AuthGuard.jsx` redirects to `/login` when logged out, and blocks a route when the user lacks its permission (`ROUTE_PERMISSION_MAP`, e.g. `/billing` needs `billing:view`).
- `hasPermission(code)` in `AppContext`: super admin passes everything. Otherwise the user needs the exact code, `*:*`, `module:manage` or `module:*`.

### Roles (seeded in `backend/app/db/init_db.py`)

| Role | Main job | Typical permissions |
|---|---|---|
| `super_admin` | Owns the system | `*:*` |
| `clinic_admin` | Operations, staff, settings, reports | users, staff, reports, settings |
| `doctor` | Consultation queue, prescriptions, own availability | consultations, prescriptions, patients:view, appointments:view |
| `receptionist` | Registration, booking, check-in, follow-ups | appointments, patients, follow_ups |
| `pharmacist` | Stock-in, batches, dispensing | pharmacy, inventory |
| `billing_staff` | Invoices, payments, refunds | billing, services:view |

The exact lists live in `init_db.py`. The backend enforces permissions; the frontend checks only hide UI.

### How data reaches the screen (`AppContext` + `services/api.js`)

- **Global state is split into three contexts** so a component re-renders only when the part it reads changes:
  - `useAuth()`: user, sign-in state, `hasPermission`, `hasRole`, login/logout
  - `useUI()`: header search, sidebar, chart period, notifications, the patient dialog targets, the follow-up banner
  - `useClinicData()`: dashboard metrics, patients, doctors, medicines, invoices, appointments (`jobs`), `refreshDashboardData`
  Use the narrowest hook. `useApp()` still returns all three merged, but re-renders on every change, so no component uses it.
- **Desktop screens are zoomed to 110%** (1024 px and wider; end of `app/globals.css`). `zoom` doesn't shrink viewport units, so every `vh`/`vw`/`*-screen` class in use is corrected there: add a line when using a new one. The prescription print preview is excluded.
- **Charts, report tabs and dialogs/drawers over ~150 lines are loaded on demand** with `next/dynamic` (`ssr: false`). New ones should be too.
- **Search boxes:** searches that hit the API wait 250 ms after typing and cancel the previous request (pass `signal` from an `AbortController`; `isAbortError(err)` tells a cancellation from a failure). Lists filtered in the browser use `useDeferredValue`.
- **The patient registry (`/clients`) is paged on the server:** `getPatientsPage({ search, limit, offset })` calls `GET /patients/?with_total=true`, and the total comes back in the `X-Total-Count` header.

- **List endpoints never include images.** Doctor photos, letterheads and user photos are stored as base64 text in the database (the letterhead alone is ~1.6 MB). `GET /doctors/` and `GET /users/` return them as `null`. A screen that shows a photo or prints a letterhead must call `getDoctorById()` / `GET /doctors/{id}`. Don't add images back to lists.

- **Every API call goes through `requestApi()` in `services/api.js`.** It adds the auth header and an `X-Client-Id`, applies timeouts (15 s by default, 60 s for dashboard metrics), and runs `normalize*` helpers. Those helpers turn snake_case backend fields into the camelCase the UI expects, so run new payloads through them too.
- **GET responses are cached briefly in the browser.** Any successful write (POST/PUT/PATCH/DELETE) clears that cache and announces a `data_changed` event.
- **The dashboard loads instantly on reload.** `AppContext.refreshDashboardData()` fetches metrics, appointments, patients, medicines, doctors and invoices together. It saves a snapshot to IndexedDB (`dashboardCache.js`), which is shown immediately on the next load while fresh data is fetched. Only one refresh runs at a time. If it fails, it retries with backoff, and the dashboard shows "Couldn't load the latest data · Retry".
- **No polling.** Screens refresh when a change happens, via `onClinicDataChange()` from `services/realtime.js`, or when the tab becomes visible again after more than 60 s. The callback receives the changed API sections; pass `{ resources: [...] }` to be called only for those (`*`, e.g. after a reconnect, always calls). The dashboard refresh in `AppContext` fetches only the parts that section can change (`DASHBOARD_KEYS_FOR_RESOURCE`).
- **After saving something, don't `await refreshDashboardData()`.** Call it without `await`. Waiting for it made actions such as deleting a patient take 5–15 s.

---

## 7. Core flows

### 7.1 Realtime sync (how every screen stays current)

```
user saves something ──► backend write succeeds (2xx)
                          │  SyncOnWriteMiddleware (main.py):
                          │   1. invalidate_for_write(section) drops the caches that write affects
                          │      invalidate_user_cache()       signed-in users are looked up again
                          │   2. broadcast "data_changed"     to every browser over SSE
                          │   3. re-warm dashboard metrics    after 1.5 s, in the background
                          ▼
other browsers ──► realtime.js receives data_changed ──► client cache cleared ──► screens refetch
same browser   ──► api.js already announced it locally (and to other tabs via BroadcastChannel);
                   its own SSE echo is ignored by matching X-Client-Id
```

Writes to `/auth`, `/realtime` and requests with `preview_only=true` are skipped. When the SSE connection drops and reconnects, the browser treats it as a change and refetches, because it may have missed events.

### 7.2 Booking an appointment (`POST /appointments`)

1. Past dates are rejected with HTTP 400, both when booking and when rescheduling. The frontend also blocks past dates and expired slots (`data/doctorSlots.js`).
2. The doctor and their slot for that weekday are checked.
3. A second booking for the same patient name, doctor and date is rejected as a duplicate.
4. If the request carries an existing `patient_id` (UHID), that patient is used and their details are updated. Otherwise a new patient is registered with a new daily UHID.
5. The token is the highest `serial_no` + 1 for the same **date, doctor and session**, ignoring cancelled bookings. Morning is before 2:00 PM and evening is 2:00 PM onward, and each session starts again at `#1`.
6. The appointment is saved with ID `APT-<n>`.

On the frontend, slots that have already ended today are greyed out. The current or next slot is selected automatically, and once every slot today has ended the user is asked to pick another date.

**Age in months.** Infants' ages are entered with a Years/Months choice (0–59 months) on the booking page and the Edit Appointment dialog. `age` / `patient_age` always holds completed years; `age_months` / `patient_age_months` is set only when the age was given in months, and the server derives the years from it (`backend/app/core/age.py`, mirrored in `frontend/services/age.js`). Show ages with `formatAge()`. A new age in years that doesn't match the months clears them. A booking with a newer age in months updates the patient record. The stored age does not advance over time.

### 7.3 Consultation

Follow-ups are ordinary appointments with a follow-up or review type. `/follow-ups` and the header badge read and write them through the API; nothing is kept in `localStorage`.

1. The doctor opens `/consultation` and sees today's queue in token order.
2. They pick a patient, enter vitals, notes and the prescription, and save.
3. `POST /consultations/{id}/complete` marks the consultation completed and the appointment `Completed`.
4. The next waiting patient is offered.
5. A follow-up appointment can be booked from the consultation (`APT-FU-…`).

**Dosage** is text in the `prescriptions` JSON (`0.5 tablet`, `1/2 tablet`, `2.5 ml`), saved exactly as typed and never converted to a number or used for stock. `backend/app/core/dosage.py` (mirrored in `frontend/services/dosage.js`) rejects negative, zero, malformed and unknown-unit amounts; words without a number are accepted, and a dose already saved on the record always passes.

### 7.4 Pharmacy

- **Manual stock entry** (`app/core/stock_entry.py`; used by `POST /pharmacy/medicines`, `.../medicines/{id}/batches` and `/pharmacy/stock-in`, from Add Medicine, Add Batch, Stock In and `/inventory/restock`). A purchase bill is never required.
  - Required with stock: batch number, a future expiry date and MRP. Manufacturing date, purchase price, supplier, bill number and remarks are optional. Selling price defaults to MRP and can't exceed it. A missing purchase price stays empty and is left out of profit: never fill or estimate it, in the API or in a form.
  - The `stock_movements.movement_type` records the source: `Stock In (Manual Entry)` without a bill number, `Stock In (Purchase Bill)` with one. No supplier payment or purchase invoice is created. The signed-in user is recorded, with a `STOCK_ENTRY` audit row.
  - Forms send a `client_txn_id`. Repeating it returns the first entry; reusing it with different values is a 409.
  - A medicine with the same name, strength and form is refused (409) unless `allow_duplicate` is sent. An existing batch number only accepts more stock: a different price, GST or date is a 409 (use a new batch number), and only missing values are filled. Prices are never copied from another batch.
  - Free units are stored and counted but dispensing doesn't sell them.
  - Needs `pharmacy:create`. Editing a medicine (`PUT /medicines/{id}`) writes batch fields onto one batch, so the form doesn't send them when there are several.
  - Test: `backend/test_manual_stock_entry.py` starts its own server on a temporary SQLite database.
- **Medicine type** is `medicines.dosage_form`, free text. `components/pharmacy/DosageFormSelect.jsx` (Add and Edit Medicine) offers the built-ins in `data/options.js` (including Powder and Gel), types already on medicines, and "Add new type". A custom type exists only while a medicine uses it; there is no types table. Unit words stay "tablet"/"capsule" for types containing those words and "unit" otherwise. Adding a medicine to a prescription pre-fills a dose only for tablets, capsules and syrups/liquids.
- **Batch numbers:** the Inventory and Pharmacy tables list every batch of a medicine (`components/pharmacy/BatchList.jsx`). A missing batch number or expiry shows as `—`; `normalizeMedicine` must not fill in a placeholder.
- **Medicine search on the invoice screens** (the Add Pharmacy Medicine window and the inline search, `SelectMedicineModal.jsx`, `MedicineSearchResult.jsx`) lists one row per batch, so a medicine with two batches appears twice, each with its batch number, expiry, stock and that batch's own price. Adding a row bills that batch (`batch_id`/`batch_number` on the line), so sales can be analysed per batch. Expired, empty and free-only batches show greyed with the reason and can't be added. Batch numbers are searchable.
- **Units and prices.** Stock is counted in units (tablets, bottles). A batch's `selling_price`, `mrp` and `purchase_price` are per pack (strip), and the medicine's `pack_size` says how many units a pack holds. GST is included in MRP.
- **Price maths** lives in `backend/app/core/pharmacy_pricing.py`, mirrored exactly in `frontend/services/pharmacyPricing.js` so the sale screen shows the amount the server will record. Keep the two in step.
  - Everything is in integer paise, rounded half-up.
  - A line costs round(units × pack price ÷ pack size).
  - GST included in an amount = amount − round(amount × 100 ÷ (100 + rate)).
  - The bill discount is flat, between 0 and the subtotal. The bill's GST is scaled by net ÷ subtotal.
- **Packs and loose units.** Quantity screens take packs (strips) and loose units separately: total units = packs × `pack_size` + units (`units_from_parts` / `unitsFromParts`, entered with `PackUnitQuantityInput.jsx`). Dispense items send `pack_quantity` + `unit_quantity`; the older `quantity` + `unit_type` is still accepted. Sale and invoice lines freeze `pack_size`, `pack_quantity`, `unit_quantity` and `quantity_label` at sale time, so a later pack-size change doesn't rewrite history.
- **Dispense** (`POST /pharmacy/dispense`; `POST /pharmacy/dispense/quote` prices a cart without saving):
  - Each item sends `quantity` with `unit_type` `strip` or `unit`. Half strips are allowed when they make whole units.
  - `pack_price` is optional. It may go below the batch price but never above MRP. The default price is the batch selling price capped at MRP (`batch_list_price_paise` / `batchPackPrice`), so a batch whose selling price was entered above MRP still sells at MRP.
  - The server prices everything itself, from the batch.
  - It takes stock from the chosen batch, or from the unexpired batches expiring first (FEFO). Expired batches can't be sold.
  - If any item is short, invalid or expired, nothing is saved.
  - It writes:
    - a `dispensing_records` row
    - one `stock_movements` row per line, in units
    - a Paid `DSP-YYYYMMDD-NNNN` invoice (`invoice_type="Pharmacy"`, numbered by IST date)
    - its `payments` row
  - The invoice's `tax` stays 0, because GST is included. Each line carries:
    - `gst_amount`
    - its share of the bill discount, so line totals add up to `net_payable`
    - for each batch it took from, in `deducted_batches`: purchase price per pack (`unit_cost`), `cost`, printed `mrp` and `pack_size`, frozen at sale time. `unit_cost`/`cost` are null when the batch has no purchase price. Billing-screen sales record the same.
  - Billing-screen sales also refuse expired batches.
  - Duplicate sales: the screen sends a `client_txn_id`, and a repeat of the same id (a double click or a retry) returns the first sale. Sales are serialised by a process lock plus row locks on the batches. Like the caches, this assumes one server process.
  - Speed (each round trip is ~100-180 ms): `_load_sale_medicines` locks and loads the sale's batches and medicines in one query (`FOR UPDATE OF medicine_batches`); the sale number is read in parallel (`submit_read`); sold batches and medicines are flagged with the same columns so the psycopg2 write engine (`executemany_mode="values_plus_batch"`) sends one UPDATE per table; the response is built before `COMMIT`, with no refresh after it. `GET /pharmacy/medicines` caches the encoded JSON bytes, so a warm hit does no re-serialising. The whole list is still sent and filtered in the browser (~25-40 KB gzipped at today's ~130 medicines); add server paging with server-side summaries if the catalogue grows several-fold.
- **`_enrich_medicine` writes a column only when its value changes** (`_put`). Plain assignment rewrote every batch of a medicine inside each write, one UPDATE per batch.
- **After a sale the screen takes the sold units off its batches at once** (`applySaleToStock`, from the sale's `deducted_batches`), then reloads in the background. `/pharmacy` and `/inventory` reload only for pharmacy, billing, invoices and patients changes, and no save awaits the reload.
- **`medicines.stock_qty` is paid units only**; free units are in `free_qty`. After changing batches, recalculate the medicine with `_enrich_medicine` (`pharmacy.py`), the only recalculation. Test: `backend/test_stock_recalculation.py` (temporary SQLite database).
- **Stock adjustments** can't take a batch below zero.
- **Deleting or archiving a batch** (`DELETE /pharmacy/medicines/{id}/batches/{batch_id}`) recalculates the medicine from the remaining batches and writes a `Batch Deleted` / `Batch Archived` movement for the paid + free units removed. Test: `backend/test_batch_delete.py` (temporary SQLite database).
- **Medicine-wise and patient-wise figures** (`GET /reports/pharmacy`: `medicine_sales`, `patient_purchases`; the Pharmacy Reports tab) come from invoice lines through `backend/app/core/medicine_sales.py`. The dashboard's medicine revenue, cost and profit use the same code.
  - Cancelled, refunded and draft bills are left out.
  - What counts as a medicine line is decided by the line (`is_medicine_line`): a `medicine_id`, or a Medicines/Pharmacy category. Services and lab tests on a pharmacy invoice count as services; only a line with no category or id falls back to the invoice type. An invoice-level discount comes off every line's share, service and fee lines included. Test: `backend/test_pharmacy_line_classification.py` (temporary SQLite database).
  - The invoice's add-on `tax` and any invoice-level adjustment are split across lines, so line figures add up to the bill.
  - Cost is units × the batch's purchase price per pack ÷ pack size, as recorded at the time of sale, minus the GST included in it (each `deducted_batches` entry records `gst_percent`). A line with no recorded cost is counted (`lines_without_cost`, `net_sales_without_cost`) and left out of cost and profit, never estimated from current prices or an assumed margin.
  - `net_sales` excludes GST (on counter sales the GST inside MRP is removed); `billed_amount` = `net_sales` + `gst`. Profit = net sales − cost; margin = profit ÷ net sales with a known cost.
  - Batch rows split a line by batch and add up to it exactly. They carry purchase price, MRP and average selling price per pack and per unit.
  - Used by the pharmacy report, the Financial report's medicine and patient-profit views, billing analytics and the dashboard.
  - Patient rows are matched by `patient_id`. Walk-in sales share `WALK-IN`. Bill amount, paid and dues are the whole bills that contain medicines, as recorded on the invoices.
- **Who sees cost and profit:** `COST_VIEW_ROLES` in `app/api/deps.py` (super admin, clinic admin, pharmacist, billing staff). Dashboard metrics and billing analytics drop or null those figures for other roles, and the sale screen's estimate (`components/pharmacy/EstimatedProfit.jsx`) is hidden. The raw medicine, invoice and dispensing-history API responses still carry purchase costs.
- **Alerts:** low stock below the reorder level, and near expiry. The dashboard badge counts batches expiring within 90 days.
- **Inventory and Pharmacy tables** count stock over paid + free units (free units are shown but still not sold). Both use one Stock column and one price column (`components/inventory/InventoryCells.jsx`; only Inventory shows the buy price) and have a **Total Profit** column = MRP value − purchase value with GST left in (`totalProfit()`, chosen by the owner, December 2026), beside Potential Profit, which removes GST.
- **Potential profit** (stock on hand, estimate for unsold stock) is computed per batch in `backend/app/core/inventory_valuation.py`. It is never part of revenue, earnings or actual profit.
  - MRP and `purchase_price` both include GST (supplier prices are GST-inclusive; confirmed by the owner, December 2026), so profit = (MRP − GST inside MRP) − (purchase price − GST inside it), at the batch's rate, × units ÷ the batch's `pack_size`.
  - Units are `batch_quantity`. Free units are counted but not valued, because dispensing doesn't sell them.
  - Expired batches (IST date) are reported apart. Batches with no purchase price or MRP are flagged and left out, never assumed. Negative margins are kept.
  - Margin = profit ÷ MRP value without GST.
  - `GET /pharmacy/medicines` adds `potential` to every medicine and batch; `GET /pharmacy/analytics` returns `inventory_valuation`. The Inventory and Pharmacy screens only add these up (`frontend/services/inventoryValuation.js`).
  - Tests: `backend/test_inventory_valuation.py` (pure calculations, no database).

### 7.5 Billing

1. `POST /billing` creates an invoice from line items. Each item has a category (consultation, medicine, service, lab…), quantity, rate and an optional discount.
2. The server computes subtotal, discounts, GST, `net_payable`, `amount_paid`, `balance_due` and `payment_status` (`Pending`, `Partially Paid`, `Paid`).
3. If anything was paid, it also writes a row to `payments`.
4. Later payments go through `POST /billing/{id}/payment`, which updates the balance and status.
5. `cancel` (a reason is required) sets `Cancelled`. `refund` sets `Refunded` and writes a negative payment.
6. Walk-in patients are registered automatically during billing.
7. The new-invoice screen can also book a follow-up appointment.

`amount_paid` and `balance_due` on an invoice should always agree with its rows in `payments`.

**Editing a bill** (`PUT /billing/{id}`) takes stock only for medicine lines that are new or increased; an increase uses the line's batch while it lasts, then FEFO. `deducted_batches` is written by the server only (the client's copy is ignored). Removing or reducing a line returns no stock: a reduced line keeps its records, so cancel or delete returns them, and a removed line's records are lost unless a line of the same medicine is added in the same save. Draft, cancelled and refunded bills take nothing. Test: `backend/test_invoice_edit_stock.py` (temporary SQLite).

**GST %** on an invoice is added only to non-medicine lines, because medicine prices already include GST. A medicine line is one with category Medicines or Pharmacy, or a `medicine_id` (`is_medicine_price_line` / `isMedicineLine`). The server works out the tax itself, marks medicine lines `gst_included` and records their `gst_amount` from the batch rate. A bill discount not listed on the lines is shared across all lines before the tax. Stored invoices are not rewritten: medicine lines saved without the mark keep the GST they were billed with.

**Discounts** allow two decimals, flat or percent, in paise with half-up rounding (`frontend/services/billingMath.js` for invoice screens, `percentOfPaise`/`percent_of_paise` shared with pharmacy). The API refuses negative discounts, more than 100%, and more than the line or subtotal.

### 7.6 Dashboard figures (`GET /dashboard/metrics`, `dashboard.py`)

- **Speed.** The figures take about 5–13 s to compute from scratch, mostly because of database latency. So they are:
  - cached for 10 minutes,
  - computed by only one request at a time, with concurrent callers waiting for that result,
  - recomputed in the background after every write.
- **When the computation fails**, the last good result is returned marked `stale`. If there is no previous result, the endpoint returns 503. It never returns invented numbers.
- **Refunded and cancelled invoices are excluded from every revenue figure.**
- **"Today", the week and the month are the clinic's (IST),** not the server's (`ist_today`, `ist_date`).
- **Today's cards show today only.** Patients visiting today is 0 when there are none; Receptionist Cash shows today's cash (all-time collections are in its tooltips). Consultation Distribution counts this month's appointments.
- **Medicine graphs** are summed from the same lines as the period totals. Test: `backend/test_dashboard_figures.py` (temporary SQLite database).
- **Revenue is split by line item:**
  - **Doctor fees:** consultation lines, credited to the doctor named on the line, or else to the invoice's doctor. A fee billed on a pharmacy invoice still counts.
  - **Medicine sales, cost and profit:** medicine lines, worked out by `app/core/medicine_sales.py` (see 7.4), the same as the Pharmacy report. Cost is the batch purchase cost recorded on each sale line. A line without one adds no cost and is counted in `lines_without_cost`; there is no assumed margin.
  - **Services:** every other line, such as dressings and procedures.
- **`total_revenue`** is all money billed: doctor fees + medicine sales + services + GST (`tax_collected`).
- **The Total Revenue card** (`frontend/components/KPICards.jsx`) covers the current calendar month only. It shows the clinic's earnings instead: **Doctor + Medicine profit + Services**. The billed total and the GST appear in its tooltip.
- **The frontend must not invent numbers.** It shows the server's values, including 0. The old hard-coded fallbacks (e.g. a 17.6% assumed margin) have been removed; don't add them back.

### 7.7 Deleting a patient

`DELETE /patients/{uhid}` finds the patient by UHID only, never by name. It deletes their records matched by patient ID; the name is used only for old rows that have no patient ID. The deletion is permanent.

### 7.8 Editing appointments and completed consultations

The Edit Appointment dialog also opens from the dashboard: the booking success banner and each row of today's schedule (`EditAppointmentById.jsx`).

Both edits keep the record's ID and write one `audit_logs` row per save. Its `details` JSON is `{reason, changes: [{field, previous, new}], edited_by_name, edited_by_role, ...}`, built by `app/core/audit.py` (`record_edit`, `field_changes`). No schema change was needed. `GET /appointments/{id}/edit-history` and `GET /consultations/{id}/edit-history` return these rows newest first, and the UI shows them with `components/common/EditHistoryList.jsx`.

**Appointments** (`PUT /appointments/{id}`, `appointments:edit`; UI: `EditAppointmentModal.jsx`, opened from the list, the day view, the details drawer and `/staff/[id]`):
- Only changed fields are sent, with `edit_reason`. The dialog requires a reason; the API accepts edits without one, because status-only updates (complete, cancel, consultation sync) use the same route.
- Moving it (new date, doctor or time) applies the booking rules: no past dates, the doctor's leave, weekday slots and hours (`check_doctor_availability`, shared with booking; an edit to a time outside the doctor's hours is refused rather than moved), and no second booking of the same patient with that doctor on that date (409).
- A completed appointment can't be moved. A cancelled one can only be moved in the same edit that makes it active again.
- The token is recomputed (`next_queue_serial`) only when the date, doctor or session (morning/evening) changes. A `token`/`serial_no` sent by the client is ignored.
- Patient details (`patient_name`, `patient_phone`, `patient_age`, `patient_gender`, `patient_email`, `patient_address`) update the existing `patients` row by `patient_id`, including `formatted_mobile`. No new UHID is created. The linked consultation's doctor and patient fields are kept in sync.

**Completed consultations** (`PUT /consultations/{id}`, `consultations:edit`; UI: `CompletedConsultationActions.jsx` in the `/consultation` console):
- A completed consultation is read-only in the console (the clinical sections sit in a disabled `<fieldset>`) until the doctor clicks Edit Consultation.
- Only the consulting doctor (matched by `users.doctor_id`, or else by email), a clinic admin or the super admin may edit. Other doctors get 403.
- Only clinical fields may change: complaints, vitals, examination, investigations, diagnosis, prescriptions, advice, follow-up. `edit_reason` is required (400 without it). Changing the status, patient or doctor is refused (400); the patient has its own `change-patient` flow.
- The status and `completed_at` stay as they were. Invoices, payments, dispensed stock and already-booked follow-up appointments are not changed. Editing the follow-up does not book a new appointment.
- A draft is still updated through the same route without a reason.
- `POST /consultations` (create-or-save) returns 409 for an appointment whose consultation is already completed, so re-saving can't silently turn it back into a draft or book a second follow-up.
- Patient history, the table's print button and the console's Print Rx all read the saved record, so edits appear in them (see 7.9).

### 7.9 Printing a prescription

One template, `components/consultation/PrescriptionPrintModal.jsx`, opened from the console (Print Rx / Print Prescription), the consultation table's print button, the patient-history drawer and `/prescriptions`.

- **Data.** A completed consultation is re-read with `getConsultationById()` when the dialog opens; the console passes `savedConsultationId`, so unsaved edits are not printed (the dialog says so). A draft prints what is on screen. The doctor is loaded with `getDoctorById(record.doctor_id)` for the letterhead and qualifications; the caller's doctor object is used only if it is the same doctor. Print stays disabled until the record, doctor and letterhead image have loaded.
- **Nothing is invented.** An empty dose, frequency, duration or instruction prints `—`; no default doctor, qualifications, reg. no. or follow-up period. `diagnosis.notes` and labelled examination parts are printed. Timestamps from the API are naive UTC and are read as UTC.
- **Templates.** Letterhead: the doctor's uploaded `letterhead_image`, or for Dr. Abhishek Anand (name, `DOC-108` or email) the default `/public/templates/dr_abhishek_letterhead.jpg`; other doctors without an upload get the Standard layout (clinic header + consulting doctor box + signature line). "Pre-printed pad" hides the image and prints only the text into the same zones.
- **Layout.** The page is split into blocks (patient strip with vitals, each clinical paragraph, the medicines header, each medicine row, advice paragraphs, follow-up + signature/stamp space). They are measured off-screen at print width and packed into 210×297 mm pages, so the preview is exactly what prints. Content zones are fixed in mm (`ZONES`) to match the letterhead artwork; change them there if the artwork changes. A medicine row or paragraph never splits; continuation pages repeat the letterhead, a patient line with "Page x of n", the medicines column header and "(continued)" section titles. Density Auto picks the largest text (10.25/9.5/8.6 pt) that fits one page, otherwise prints at 9.5 pt on more pages.
- **Print CSS** lives in the component (`RX_CSS`): `@page { size: A4; margin: 0 }`, everything outside `#rx-modal-portal` hidden, one `.rx-frame` per page with a page break after each. Checked in Chrome print-to-PDF: 1 page for short/medium, 3 for a 16-medicine case, no blank trailing page.

---

## 8. Caching summary

| Layer | Where | Lifetime | Cleared by |
|---|---|---|---|
| Server read cache (`fast_cache`) | `backend/app/core/cache.py`, in memory, per server process | 10 min, and always at midnight IST | a successful write, only the prefixes listed for its section in `WRITE_INVALIDATES` (unknown sections clear everything) |
| Signed-in user | `backend/app/api/deps.py` | 30 s | a successful write under `/auth`, `/users` or `/doctors` (`_USER_CACHE_SECTIONS` in `main.py`) |
| Dashboard metrics | same cache plus a last-good copy | 10 min | writes, then re-warmed in the background |
| Browser GET cache | `services/api.js` | short | a write or `data_changed` event, only the prefixes for its section (`WRITE_INVALIDATES_CLIENT`; keep it in step with the server's `WRITE_INVALIDATES`) |
| Dashboard snapshot | IndexedDB, per user | 7 days | replaced on every complete refresh, removed on logout |

The server cache is per process. If the backend ever runs with more than one worker or instance, the caches won't share invalidations. That needs a shared cache (e.g. Redis) first.

---

## 9. Deployment

**Backend on Render** (`render.yaml`):
- Root directory `backend`, build command `pip install -r requirements.txt`.
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --timeout-graceful-shutdown 10`.
- Set the section 2 environment variables in the Render dashboard, with a strong `SECRET_KEY` from `openssl rand -hex 32`.
- Health check: `/health`.
- If the start command was set in the Render dashboard, it overrides `render.yaml`, so update it there too.

**Frontend on Vercel:**
- Root directory `frontend`, the defaults for Next.js.
- Set `NEXT_PUBLIC_API_URL=https://<render-service>.onrender.com/api/v1`.
- The custom domain is a CNAME `clinic` → `cname.vercel-dns.com`.
- Add the domain to `BACKEND_CORS_ORIGINS` on Render.

---

## 10. Rules for agents working in this repo

1. **The database is production.** Don't run writes, deletes, seed or reset scripts against it to "test" something. Verify with read-only queries, or against a separate database.
2. **Scripts in `backend/` can write or wipe data.** This includes `reset_for_handover.py`, `handover_cleanup.py`, `seed_demo_data.py`, `restore_backup.py` and several `test_*.py` files. They are standalone scripts, not a pytest suite. Read one before running it.
3. **Don't stop the user's running servers.** Restart only your own.
4. **Never hard-code or fake values** in the UI or API (no demo fallbacks, assumed margins or fixed counts, and no default vitals, blood group, allergies, age, registration number, manufacturer or dates). Show real values, including 0, or an explicit loading/error state.
5. **Keep the business rules:**
   - no past-date bookings
   - tokens computed per date, doctor and session
   - every stock change logged in `stock_movements`
   - payments kept consistent with invoice balances
   - refunds and cancellations excluded from revenue
6. **Match records by ID, not by name.** Names aren't unique.
7. **New backend writes need nothing extra for realtime.** The middleware clears the affected caches and notifies browsers. If a new section's writes change data cached under other prefixes, add it to `WRITE_INVALIDATES` in `app/core/cache.py`; a new cache key must start with its domain prefix and a colon (e.g. `billing:...`). New frontend screens should subscribe with `onClinicDataChange()`, not `setInterval` polling.
8. **New API calls go in `services/api.js`** and go through `requestApi()` and the `normalize*` helpers.
9. **Put UI in the domain folder under `components/`.** Keep `page.jsx` files thin.
10. **Change the schema only through an Alembic migration** (section 4). Review the SQL with `--sql`, and get approval before applying it to the production database.
11. **Never commit secrets:** `.env` files, `.mcp.json`, tokens.
12. **Restarting the backend:** use `--timeout-graceful-shutdown` (section 2).
13. **Count queries, not just milliseconds.** Every query costs a full network round trip to the database (~100–180 ms today), so avoid per-row lookups (N+1) and avoid loading large columns you don't send.
    - GET requests get an autocommit session (no `BEGIN`/`ROLLBACK` round trips); other methods get a normal transaction. Connections are health-checked only after 60 s idle, not on every checkout.
    - Independent reads in one endpoint go through `run_parallel_reads()` (`app/db/parallel.py`), as in the dashboard metrics and billing analytics. Load everything you need in the task: its session closes when it returns.
    - `users.profile_photo` is big: query `User` with `defer(User.profile_photo)` unless the response includes the photo.
14. **Endpoints are plain `def`, not `async def`.** FastAPI runs `def` endpoints in a thread pool. An `async def` endpoint that calls the database blocks every other request while it waits. To read a raw body in a `def` endpoint, use a small async dependency (see `read_request_body` in `doctors.py`).
15. **Invoice responses are snake_case only.** `normalizeInvoice()` in `services/api.js` adds the camelCase names the UI uses, so every invoice the frontend receives must go through it.

### Known loose ends

- **Realtime is unauthenticated.** `GET /realtime/events` and `/realtime/ws` need no login, and broadcasts can include patient data. They should require a token.
- **`backend/app/core/config.py` has defaults for `SECRET_KEY` and the initial super-admin password** written in code, and that file is in git. Production must set both in the environment. Change the super-admin password if it was ever left at the default.
- **There is no suppliers table.** Entry forms take a supplier name as free text, stored in the movement note.
- **`AppContext` loads at most 100 patients** (the default `limit`) for the dashboard and patient pickers. The registry is paged, but the pickers in billing, pharmacy and consultation use that capped list, so from the 101st patient the oldest ones won't appear in them.
- **Refunding a bill doesn't return its medicines to stock** (cancelling or deleting does). A refunded medicine sale leaves the sales figures, but its units stay deducted. Whether returned medicines go back on the shelf is a business decision that hasn't been made.
- **Pharmacy data to check by hand** (found December 2026, read-only):
  - Sale `DSP-20261119-3292`, made before the pricing fix, deducted and recorded the wrong quantity. It is now Refunded.
  - Two batches have a selling price above MRP. Sales from them are capped at MRP.
  - Two medicines have a `pack_size` that differs from their batches.
- **Doctor-name matching for revenue has hard-coded fallbacks** in `dashboard.py` ("Dr. Abhishek Anand", "Dr. Ananya Mohanty").
- **Region:** the database is in Tokyo, and the backend is probably in Render's default Oregon region (`render.yaml` sets none), while the clinic is in India. Every database query crosses the Pacific. Putting the backend and database in the same region (e.g. both in Singapore) is the largest remaining speed-up.
- **Billing, pharmacy and appointments still load whole lists** (capped at 1000/500/1000) and filter in the browser, because their summary cards are computed from the full list. Paging them needs server-side summaries first.
- **Older consultations may hold vitals that were never taken.** Until December 2026 the console pre-filled normal readings (120/80, 98.6, height 172…) and saved them. They have not been cleared; a doctor has to say which are real. Vitals now start empty: don't pre-fill them.
- **Other screens read API timestamps as local time.** The API returns naive UTC (`2026-12-11T08:00:00`); `new Date()` treats that as local, so times show 5:30 h early in India. The prescription print converts it; the consultation table, history drawer and others don't.
