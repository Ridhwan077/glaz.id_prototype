# GLAZ.ID Database Schema Guideline (for the Full-Stack Team)

> **Purpose:** High-level guideline outlining the essential tables, what each table needs to store, and how they relate across GLAZ.ID's MVP workflow. This is **not** final DDL — normalization, column types, indexes, constraints, and migration details are up to the Full-Stack team.

**Sources:** Use Case UMKM GLAZ.ID (22 Okt 2026), Project Plan A26-CS030, owner confirmation (10 Des 2026), DS notebooks + `data-science/output/fullstack/*`, and implemented MySQL V2 schema `backend/Skema database markdown/glazid_mysql_v2.sql` (16 tables on `main`).

> **Implementation Status (17 Des 2026):** All 16 tables in `glazid_mysql_v2.sql` (the 10 core tables + `app_settings`, `maintenance_reminders`, `staff_attendance`, `forecast_logs`, `booking_links`, and `booking_requests`) are now implemented in Spring Boot JPA entities (`backend/src/main/java/com/glazid/...`) and seeded via `DatabaseSeeder.java`. The legacy V1 SQLite/MySQL files have been removed.

---

## 0. TL;DR

- **Keep your V1 schema (10 tables)** as the core foundation — it already covers auth, CRM, pricelist matrix, booking, staff assignment, and cash book cleanly.
- **3 mandatory changes** to existing tables:
  1. `bookings` stores `distance_km` and `travel_fee` separately from `service_price` (so commission never includes travel).
  2. `booking_staff` (or a dedicated payout table) freezes the full per-technician payout per completed job so historical payroll never shifts when settings change.
  3. Pay parameters (`50000`, `7000`, `10`, `0.05`) move into an owner-editable settings table instead of hardcoded code.
- **2 new mandatory tables:** `app_settings` and `maintenance_reminders`.
- **2 optional / recommended tables:** `staff_attendance` (recommended — replaces browser `localStorage`) and `forecast_logs` (optional — audit trail & future retraining).
- **Forecasting needs no dedicated data table** — only one weekly aggregation query over completed bookings.

---

## 1. Legend

| Tag | Meaning |
|---|---|
| **MUST** | Required for the MVP flow, confirmed business rules, or cross-team handoffs |
| **SHOULD** | Strongly recommended to avoid real operational gaps found in the data |
| **TEAM** | Full-Stack decides how to model or implement |
| **OUT** | Out of MVP scope (per Use Case §I) |

---

## 2. Big Picture

```mermaid
erDiagram
    users ||--o| staff : "has profile"
    customers ||--o{ vehicles : "owns"
    customers ||--o{ bookings : "places"
    vehicles ||--o{ bookings : "serviced in"
    service_categories ||--o{ service_packages : "groups"
    service_packages ||--o{ package_prices : "priced by size"
    service_packages ||--o{ bookings : "booked as"
    bookings ||--o{ booking_staff : "assigned"
    staff ||--o{ booking_staff : "works on"
    bookings ||--o| cash_transactions : "cash in when DONE"
    users ||--o{ cash_transactions : "records"
    bookings ||--o| maintenance_reminders : "triggers"
    customers ||--o{ maintenance_reminders : "reminded"
    staff ||--o{ staff_attendance : "checks in"
```

*Note:* `app_settings` and `forecast_logs` are standalone tables (no foreign keys into the booking graph) and are omitted from the diagram above for readability.

---

## 3. Table Overview

| # | Table | In repo V1? | Priority | Purpose |
|---|---|---|---|---|
| 1 | `users` | Yes | **MUST** (keep) | Login accounts & Owner/Staff role separation |
| 2 | `staff` | Yes, adjust | **MUST** | Technician profiles linked to staff user accounts |
| 3 | `customers` | Yes, adjust | **MUST** | Customer directory (CRM) & acquisition tracking |
| 4 | `vehicles` | Yes | **MUST** | Customer vehicles & S/M/L/XL sizing for pricing |
| 5 | `service_categories` | Yes, adjust seed + flag | **MUST** | Real GLAZ.ID categories + maintenance flag for forecasting |
| 6 | `service_packages` | Yes, small change | **MUST** | Packages, durations, warranty & numeric reminder interval |
| 7 | `package_prices` | Yes | **MUST** | Fixed-rate pricing matrix (package × vehicle size) |
| 8 | `bookings` | Yes, adjust | **MUST** | Core operational record with separate service price, distance, and travel fee |
| 9 | `booking_staff` | Yes, adjust | **MUST** | Technician assignments + frozen per-technician payout snapshot |
| 10 | `cash_transactions` | Yes | **MUST** | Cash-in from `DONE` bookings & operating cash-out |
| 11 | `app_settings` | **NEW** | **MUST** | Owner-editable pay & travel parameters |
| 12 | `maintenance_reminders` | **NEW** | **MUST** | Separate 6-month maintenance reminders (never mixed into bookings) |
| 13 | `staff_attendance` | **NEW** (now `localStorage`) | **SHOULD** | Persistent check-in/out visible to Owner across devices |
| 14 | `forecast_logs` | **NEW** | Optional | Audit log of forecast requests/results + actuals for future retraining |

---

## 4. Table Details

### 4.1 `users`
Authentication accounts enforcing Owner vs Staff access control.

| Field | Meaning | Priority |
|---|---|---|
| `username` | Unique login identifier | **MUST** |
| `password` | Hashed password | **MUST** |
| `full_name` | Display name | **MUST** |
| `role` | `OWNER` or `STAFF` | **MUST** |
| `is_active` | Soft-disable flag | **MUST** |

- Only `OWNER` can edit prices, `app_settings`, and finance records; `STAFF` only views their own assigned tasks and check-in (Use Case explicitly notes access limits are needed so cash flow stays balanced at month-end).

---

### 4.2 `staff`
Technician-specific profile linked 1:1 to a `users` row (currently 3 active technicians).

| Field | Meaning | Priority |
|---|---|---|
| `user_id` | Link to `users` | **MUST** |
| `phone` | Contact / WhatsApp number | **SHOULD** |
| `home_address` / `home_area` | Technician base area (useful if staff-to-customer distance is added later; auto-distance is **OUT**) | **SHOULD** |
| `position` | Role label (e.g. Detailer) | **TEAM** |
| `commission_rate` | Either drop (always read `app_settings.commission_rate`) or keep nullable as a per-staff override (`NULL` = use global default) | **TEAM** |
| `is_active` | Active technician flag | **MUST** |

- A **global default commission rate MUST exist** in `app_settings` regardless of whether a per-staff override column is kept.

---

### 4.3 `customers`
Centralized customer directory replacing scattered WhatsApp chats.

| Field | Meaning | Priority |
|---|---|---|
| `name` | Customer name | **MUST** |
| `phone` | WhatsApp / phone number (primary customer identifier) | **MUST** |
| `address` | Default address for Home Service | **SHOULD** |
| `area` | City / district (`kota`/`kecamatan`, e.g. Jakarta Selatan, Depok, Bekasi) | **SHOULD** |
| `source` | Acquisition channel (`Instagram`, `Facebook`, `Referral`, `Dealer`, `Other`) | Optional |
| `notes` | General customer notes | Optional |

- **DS evidence:** 22.0% of calendar visits lacked a phone number and 32.4% had no readable area name (GPS link only or blank). Use Case reports 80–90% of customers come from social media, while NB01 found Jaecoo J5 EV + BYD Atto 1 account for 65.1% of visits (unconfirmed dealer-referral hypothesis — `source` makes this measurable).

---

### 4.4 `vehicles`
Vehicles belonging to a customer (one customer can own multiple vehicles).

| Field | Meaning | Priority |
|---|---|---|
| `customer_id` | Owner of the vehicle | **MUST** |
| `brand` | Vehicle brand (e.g. BYD, Jaecoo, Honda) | **MUST** |
| `model` | Vehicle model (e.g. Atto 1, J5 EV, HR-V) | **MUST** |
| `size` | `S`, `M`, `L`, or `XL` (drives fixed-rate pricing) | **MUST** |
| `plate_number` | License plate | **SHOULD** |
| `color` | Vehicle color | Optional |
| `notes` | Paint / condition notes | Optional |

- **DS evidence:** Vehicle size was missing in **91.0%** of Google Calendar entries, making size-mix reporting impossible. Making `size` required in the booking/vehicle form fixes this permanently.

---

### 4.5 `service_categories`
Top-level grouping of GLAZ.ID services. Replace the 5 generic V1 seed categories with the 8 real GLAZ.ID categories observed in operations:

1. `Coating & Full Packages`
2. `Promo Coating / Package`
3. `Maintenance Wash`
4. `PPF (Paint Protection Film)`
5. `Wrapping / Two-Tone`
6. `Window Film / Tint`
7. `Detailing & Polish`
8. `Warranty / Repair Visit`

| Field | Meaning | Priority |
|---|---|---|
| `name` | Category name | **MUST** |
| `is_maintenance` | Boolean flag (`true` only for `Maintenance Wash`) | **MUST** |
| `is_active` | Active flag | **MUST** |

- **Why `is_maintenance` is MUST:** The weekly forecast query counts `maintenance_bookings` every week; relying on string matching against category names breaks if someone renames a label.
- `Warranty / Repair Visit` bookings can legitimately have a price of `0` (FOC).

---

### 4.6 `service_packages`
Concrete service packages under each category (e.g. Coating Essential / Plus / Prestige).

| Field | Meaning | Priority |
|---|---|---|
| `category_id` | Link to `service_categories` | **MUST** |
| `name` | Package name | **MUST** |
| `description` | Short description | **MUST** |
| `product_name` | Coating / film product used | **SHOULD** |
| `warranty_duration` / `warranty_description` | Warranty terms | **SHOULD** |
| `maintenance_interval_days` | Integer days until maintenance reminder (e.g. `180` for Coating/PPF; `NULL` if none) | **MUST** (for Coating/PPF) |
| `estimated_duration_hours` | Typical job duration for clash checking | **SHOULD** |
| `is_active` | Active flag | **MUST** |

- **Changes vs V1:** Replace V1's free-text `maintenance_interval` with numeric `maintenance_interval_days` so `due_date = completed_date + interval` can be computed cleanly (NB01 observed a median return gap of **186 days**).
- **DS evidence:** 97.7% of Google Calendar events used the default 60-minute duration, so `estimated_duration_hours` on the package is the only usable duration source for technician clash checks.

---

### 4.7 `package_prices`
Fixed-rate pricing matrix (`package_id` × `vehicle_size` → `price`).

| Field | Meaning | Priority |
|---|---|---|
| `package_id` | Link to `service_packages` | **MUST** |
| `vehicle_size` | `S`, `M`, `L`, or `XL` (unique with `package_id`) | **MUST** |
| `price` | Standard fixed rate (IDR) | **MUST** |

- Keep V1 as-is. Owner edits prices here; any per-booking override/discount with a reason already lives on `bookings`.

---

### 4.8 `bookings` *(core operational record)*
Every scheduled customer service visit (Workshop or Home Service).

| Field | Meaning | Priority |
|---|---|---|
| `customer_id`, `vehicle_id`, `package_id` | Who, what car, what package | **MUST** |
| `booking_date`, `start_time` | Actual service date & start time (weekly forecast aggregates Monday–Sunday on `booking_date`) | **MUST** |
| `location` | `WORKSHOP` or `HOME_SERVICE` | **MUST** |
| `home_service_address` | Full service address (required when `HOME_SERVICE`) | **MUST** (if Home Service) |
| `service_area` | City / district for area analytics | **SHOULD** |
| `distance_km` | Distance from studio in km (`NULL` for Workshop; manual entry is fine — auto-distance is **OUT**) | **MUST** (if Home Service) |
| `standard_price`, `custom_price`, `is_custom_price`, `custom_price_reason` | Pricing audit fields (keep V1) | **MUST** |
| `service_price` | Final service value **excluding** travel fee (equivalent to what V1's `final_price` means today) | **MUST** |
| `travel_fee` | Customer travel charge: `7.000 × (km − 10)` if `km > 10`, else `0`; auto-filled from `distance_km` & `app_settings`, with **manual override** allowed | **MUST** |
| `total_price` | `service_price + travel_fee` (amount the customer pays and the `CASH_IN` amount) | **MUST** |
| `status` | `PENDING`, `SCHEDULED`, `IN_PROGRESS`, `DONE`, `CANCELLED` (V1 set is fine) | **MUST** |
| `completed_at` | Timestamp when marked `DONE` | **SHOULD** |
| `created_at` | Booking creation timestamp (exists in V1; used for lead-time analysis) | **MUST** |
| `notes` | Operational notes | Optional |

- **DS evidence:** **78.7%** of visits are Home Service, **26.4%** of calendar entries were missing prices, and calendar travel fees often showed round amounts (`Rp 100.000` / `Rp 50.000`) alongside `Rp 7.000/km` multiples — hence manual override on `travel_fee`.
- **Status rule:** Only `DONE` triggers `CASH_IN`, technician pay, dashboard KPIs, and forecast history. `CANCELLED` never counts. Rescheduling updates `booking_date`/`start_time` (storing a reschedule history log is **TEAM**).
- **Column naming note:** If you prefer keeping the column name `final_price` instead of adding `total_price`, clearly document whether `final_price` includes `travel_fee`. The KPI SQL in `kpi_definitions.md` treats `final_price - travel_fee` as the service value; if you have an explicit `service_price` column, use `service_price` directly.

---

### 4.9 `booking_staff`
Many-to-many assignment between `bookings` and `staff`, plus the frozen per-technician payout snapshot.

| Field | Meaning | Priority |
|---|---|---|
| `booking_id` | Link to `bookings` | **MUST** |
| `staff_id` | Link to `staff` | **MUST** |
| `base_pay` | Snapshot of base pay (`50000`) | **MUST*** |
| `travel_allowance` | Snapshot of technician travel pay: `7000 × max(0, distance_km − 10)` | **MUST*** |
| `commission_rate` | Snapshot of applied rate (default `0.05`) | **MUST*** |
| `commission_amount` | Snapshot: `commission_rate × service_price` (excludes base pay & travel) | **MUST*** |
| `total_pay` | Snapshot: `base_pay + travel_allowance + commission_amount` | **MUST*** |

- **Mandatory assignment:** Require at least 1 assigned technician before a booking can move to `DONE` (73.2% of calendar visits had no technician recorded, and payroll is now per person).
- **\*Freezing rule (`TEAM` choice of structure):** Past payroll **must not change** when the owner edits `app_settings` later. Storing the 5 snapshot columns directly on `booking_staff` is recommended for simplicity; using a separate `staff_payouts` table is equally valid (**TEAM**).
- **Worked example (confirmed owner rule, 10 Des 2026):** Service price `Rp 2.000.000`, Home Service distance `15 km`, **2 technicians**, `5%` commission:
  - Per technician row: `base_pay = 50.000` + `travel_allowance = 7.000 × (15 − 10) = 35.000` + `commission_amount = 5% × 2.000.000 = 100.000` = **Rp 185.000** each.
  - Job total across both rows: `2 × 185.000` = **Rp 370.000**.

---

### 4.10 `cash_transactions`
Cash book tracking studio income (`CASH_IN`) and operating expenses (`CASH_OUT`).

| Field | Meaning | Priority |
|---|---|---|
| `type` | `CASH_IN` or `CASH_OUT` | **MUST** |
| `booking_id` | Link to `bookings` (unique for `CASH_IN`, already enforced in V1) | **MUST** (for `CASH_IN`) |
| `amount` | IDR amount (`CASH_IN` = `bookings.total_price`) | **MUST** |
| `category` | For `CASH_OUT`: `Upah Teknisi`, `Bahan & Kimia`, `Utilitas Studio`, `Konsumsi`, `Lainnya` | **MUST** (for `CASH_OUT`) |
| `transaction_date` | Date of cash movement | **MUST** |
| `recorded_by` | Link to `users` | **SHOULD** |
| `description` / `notes` | Short memo | **SHOULD** |

- Keep V1 structure. Technician payouts can be posted to `CASH_OUT` per completed job or as a monthly payout entry (**TEAM**), as long as the monthly profit report includes total per-technician pay (base + travel + commission).
- **Implemented in `FinanceService` & `BookingService`:** `BookingService.freezeTechnicianPayouts()` snapshots `base_pay`, `travel_allowance`, `commission_rate`, `commission_amount`, and `total_pay` onto `booking_staff` when a booking completes (`DONE`), and `FinanceService` aggregates those frozen snapshots.
- Payment status / partial DP (`DONE DP`, `PAID` seen in calendar) is **OUT** unless the owner requests it.

---

### 4.11 `app_settings` *(NEW — MUST)*
Key-value configuration table editable by `OWNER` only, replacing hardcoded business rates and turning the static Settings page into a live config panel.

| Field | Meaning | Priority |
|---|---|---|
| `key` | Unique setting key | **MUST** |
| `value` | Setting value | **MUST** |
| `description` | Human-readable label for Settings UI | **SHOULD** |
| `updated_by` / `updated_at` | Audit trail of last edit | Optional |

**Required initial rows (no hardcoded numbers in backend/frontend code):**

| `key` | Default | Meaning |
|---|---|---|
| `base_pay_per_technician` | `50000` | Fixed Rp paid to each technician per completed job |
| `travel_rate_per_km` | `7000` | Rp per km above the free radius |
| `free_km` | `10` | Free travel radius in km |
| `commission_rate` | `0.05` | Commission share of `service_price` per technician (**owner explicitly requested this be editable**) |

---

### 4.12 `maintenance_reminders` *(NEW — MUST)*
Separate table for 6-month maintenance follow-ups so reminders are never mixed into bookings.

| Field | Meaning | Priority |
|---|---|---|
| `booking_id` | Source Coating/PPF booking that triggered the reminder | **MUST** |
| `customer_id` | Customer to contact | **MUST** |
| `vehicle_id` | Vehicle due for maintenance | **MUST** |
| `due_date` | `completed_date + service_packages.maintenance_interval_days` | **MUST** |
| `status` | `PENDING`, `CONTACTED`, `BOOKED`, or `DISMISSED` | **MUST** |
| `contacted_at` | When owner reached out via WhatsApp | **SHOULD** |
| `follow_up_booking_id` | Resulting Maintenance Wash booking (nullable) | **SHOULD** |

- **DS evidence:** **44.9%** of raw Google Calendar blocks were non-visits — mostly 6-month reminder clones that duplicated booking text and risked double-counting revenue. Separating reminders eliminates that problem and lets GLAZ.ID track its return rate (historical baseline: **24.5%** overall, **34.1%** among customers past 180 days, median gap **186 days**).
- Auto-create a reminder row when a booking whose package has `maintenance_interval_days` moves to `DONE`. Sending the WhatsApp message itself stays manual (WhatsApp API is **OUT**).

---

### 4.13 `staff_attendance` *(NEW — SHOULD)*
Daily technician check-in/out log.

| Field | Meaning | Priority |
|---|---|---|
| `staff_id` | Link to `staff` | **MUST** |
| `date` | Attendance date | **MUST** |
| `check_in_at` | Check-in timestamp | **MUST** |
| `check_out_at` | Check-out timestamp (nullable until shift ends) | **SHOULD** |
| `note` | Optional note (e.g. leave, late) | Optional |

- **Why:** Replaced the earlier browser `localStorage`-only attendance widget so records persist across devices and the Owner can review/export attendance via `StaffAttendanceController` (`GET /api/attendance`).

---

### 4.14 `forecast_logs` *(NEW — Optional)*
Stores snapshots of weekly forecast calls and outcomes.

| Field | Meaning | Priority |
|---|---|---|
| `target_week_start` | Monday of the forecasted week | **MUST** |
| `requested_at` | When the forecast was requested | **MUST** |
| `predicted_bookings` | Forecasted booking count | **SHOULD** |
| `estimated_revenue_idr` | Forecasted revenue (IDR) | **SHOULD** |
| `model_version` | Model identifier returned by the AI API | **SHOULD** |
| `status` | `ok` or `ditolak` | **MUST** |
| `raw_response` | Full JSON response text for debugging/audit | **SHOULD** |
| `actual_bookings` | Filled after the target week closes (for accuracy tracking) | Optional |

- Project Plan mentions logging forecast outputs for audit, and saving actuals vs predictions is the cleanest way to evaluate and retrain on real GLAZ.ID data once enough weeks accumulate.

---

### 4.15 `booking_links` *(NEW — Implemented in V2)*
One-time public booking link tokens generated by the Owner for customers to submit booking requests without logging in.

| Field | Meaning | Priority |
|---|---|---|
| `token` | Unique URL-safe random token (`VARCHAR(64)`) | **MUST** |
| `expires_at` | Expiration timestamp (default `created_at + 30 min`) | **MUST** |
| `used_at` | Timestamp when customer submits the form (`NULL` = unused) | **MUST** |
| `booking_id` | Optional link to created `bookings` row | **SHOULD** |
| `created_by` | Owner (`users.id`) who created the link | **SHOULD** |

---

### 4.16 `booking_requests` *(NEW — Implemented in V2)*
Staging queue holding public customer submissions until the Owner reviews and confirms or rejects them (`BookingQueueController`).

| Field | Meaning | Priority |
|---|---|---|
| `customer_name` / `customer_phone` / `customer_address` / `customer_area` | Submitted customer contact & location details | **MUST** |
| `vehicle_brand` / `vehicle_model` / `vehicle_size` / `vehicle_plate_number` / `vehicle_color` | Submitted vehicle specifications | **MUST** |
| `preferred_date` / `preferred_time` / `location` / `home_service_address` / `service_area` | Requested schedule and service location | **MUST** |
| `package_id` | Optional selected package (`service_packages.id`, `ON DELETE SET NULL`) | **SHOULD** |
| `service_request` / `notes` | Free-text service request and customer notes | **SHOULD** |

---

## 5. Forecast Needs a Query, Not a Table

No special forecast input table is needed. The backend builds the last **8+ complete Monday–Sunday weeks** directly from `bookings` where `status = 'DONE'`, joining `service_packages` → `service_categories` (see **KPI #11** in `kpi_definitions.md`):

| Output field | How it is computed |
|---|---|
| `week_start` | Monday of `booking_date` (`YYYY-MM-DD`) |
| `bookings` | `COUNT(*)` of `DONE` bookings in that week |
| `maintenance_bookings` | `COUNT(*)` where `service_categories.is_maintenance = true` |
| `revenue_idr` | `SUM(bookings.total_price)` in that week |

- Weeks with zero completed bookings **must still be included as `0`** so the 8-week window has no calendar gaps.
- **Implemented AI API (`ai/api_forecasting` `POST /v1/forecast`):** `WeeklyForecastDataService` aggregates `DONE` bookings directly into `week_start`, `bookings`, `maintenance_bookings`, `revenue_idr`, and `priced_bookings` matching `bookings-1.0-draft`, served by `model_hgb_3_fitur.joblib` trained on `proxy_weekly_panel.csv`.

---

## 6. Mandatory vs Team Decisions

### Mandatory outcomes (**MUST**)
1. Vehicle `size` (`S`/`M`/`L`/`XL`) is required on every vehicle/booking.
2. At least one technician is assigned in `booking_staff` before a booking can be marked `DONE`.
3. `service_price` and `travel_fee` are stored separately so commission never includes travel.
4. `distance_km` is captured for `HOME_SERVICE` bookings.
5. Per-technician payout follows `business_rules.md` (`50.000 + travel + commission% × service_price`, paid in full per technician) and is frozen per completed job.
6. Pay and travel parameters live in `app_settings` (owner-editable, never hardcoded).
7. Only `status = 'DONE'` bookings count toward `CASH_IN`, technician pay, dashboard KPIs, and weekly forecast history.
8. Maintenance reminders live in `maintenance_reminders`, completely separate from `bookings`.
9. `service_categories` carries an `is_maintenance` boolean flag.
10. `OWNER` vs `STAFF` access separation is enforced on prices, settings, and finance.

### Left to Full-Stack (**TEAM**)
- **Database Engine (Resolved):** Standardized on **MySQL 8 / MariaDB** using `backend/Skema database markdown/glazid_mysql_v2.sql` (16 tables) and Spring Boot `DatabaseSeeder.java`; legacy SQLite scripts and V1 SQL dumps have been removed.
- Exact column naming, data types (`REAL` vs `INTEGER`/`DECIMAL`), enums vs lookup tables, indexes, and soft-delete strategy.
- Whether to log reschedule history, handle DP/partial payments, or keep audit columns.
- Freezing technician pay as columns on `booking_staff` vs a separate `staff_payouts` table, and whether to post technician `CASH_OUT` per job or per month.
- Whether `staff.commission_rate` stays as a nullable per-staff override or is dropped in favor of the global `app_settings.commission_rate`.

### Explicitly Out of Scope (**OUT**)
- Inventory / chemical stock opname, complaint log, and vendor pricing tables.
- WhatsApp API, Google Calendar API, automatic map/distance calculation, and AI chatbot.
- Importing messy raw Google Calendar booking history into `bookings` (only the aggregate `demo_riwayat_mingguan.csv` may be used to seed the forecast demo, and only with owner approval).

---

## 7. Migration Summary (V1 → Implemented V2 on `main`)

| Area | Earlier V1 baseline | Implemented V2 status (`glazid_mysql_v2.sql`) |
|---|---|---|
| Travel fee & distance | No distance or travel columns on `bookings` | Implemented (`distance_km`, `travel_fee`, `service_price`, `total_price`, `service_area`) |
| Technician pay & commission | `5% × final_price` only | Implemented (`base_pay`, `travel_allowance`, `commission_rate`, `commission_amount`, `total_pay` frozen on `booking_staff`) |
| Configurable settings | Static settings page | Implemented (`app_settings` table + Owner Settings UI) |
| Service categories | 5 generic categories | Implemented (8 real GLAZ.ID categories + `is_maintenance` flag, including Coating Prestige) |
| Maintenance interval & reminders | Free text interval, no reminders table | Implemented (`maintenance_interval_days` + `maintenance_reminders` table) |
| Staff attendance | Browser `localStorage` | Implemented (`staff_attendance` table + Owner recap API) |
| Public booking queue | Not modeled | Implemented (`booking_links` + `booking_requests` tables) |
| Forecast audit log & AI payload | Old v1 schema, no log table | Implemented (`forecast_logs` table + `WeeklyForecastDataService` `bookings-1.0-draft` payload) |

---

## 8. Open Owner Questions That Touch the Schema

1. **Customer travel fee on multi-technician jobs (> 10 km):** Is the customer charged `7.000 × (km − 10)` once per booking or once per technician? Keep `travel_fee` per booking for now; if the customer pays once while each technician gets the allowance, the studio absorbs the difference.
2. **Flat/round travel tariffs:** Calendar data frequently shows round `Rp 100.000` / `Rp 50.000` travel fees — allowing manual override on `bookings.travel_fee` already handles this regardless of the answer.
3. **DP / partial payments:** Does the owner need `DP` vs `PAID` tracking in MVP, or is full `CASH_IN` on `DONE` sufficient?
4. **Vehicle sizes for top EV models:** Which size tier (`S`/`M`/`L`/`XL`) apply to Jaecoo J5 EV and BYD Atto 1 in the official pricelist?

Full tracking list & cut-off dates live in `../data-science/PERTANYAAN_TERBUKA.md`.

---

## 9. References

- **Data Science handoff files:**
  - `data-science/output/fullstack/business_rules.md` — confirmed operational & payroll formulas
  - `data-science/output/fullstack/kpi_definitions.md` — 12 dashboard & forecast SQL queries (V2)
  - `data-science/output/fullstack/glaz_benchmarks.json` — historical baseline metrics
  - `data-science/output/genai/feature_contract.json` — DS forecast payload & feature specification
- **Repository (`Ridhwan077/glaz.id_prototype`):**
  - `https://github.com/Ridhwan077/glaz.id_prototype`
  - `backend/Skema database markdown/glazid_mysql_v2.sql`
  - `backend/src/main/java/com/glazid/service/FinanceService.java`
  - `ai/api_forecasting/README.md`
