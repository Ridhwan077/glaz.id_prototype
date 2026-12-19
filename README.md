# GLAZ.ID - Sistem Operasional, Keuangan, dan Prakiraan Booking

Aplikasi web terpusat untuk UMKM jasa auto detailing **GLAZ.ID Auto Care** (coating, wrapping, PPF, kaca film, dan maintenance wash). Dibangun oleh **Tim Capstone A26-CS030** (Asah 2026 led by Dicoding supported by GoTo).

Sebelumnya, pesanan, jadwal teknisi, pengingat perawatan, dan buku kas dikelola terpisah di WhatsApp, Google Calendar, catatan pribadi, serta MyBusiness. Repositori ini menyatukan aplikasi web **Full-Stack** (React, Spring Boot, MySQL V2), paket analisis **Data Science**, serta layanan **Gen AI** (FastAPI peramalan booking `hgb_3_fitur`, ringkasan Gemini ber-guardrail, dan asisten RAG keuangan).

## Fitur utama

Sistem menerapkan kontrol akses berbasis peran (**OWNER** dan **STAFF**) dengan validasi kepemilikan tugas serta pemisahan endpoint backend (anti-BOLA dan anti-BFLA).

| Modul | Peran | Ringkasan |
|---|---|---|
| Dashboard operasional | Owner, Staff | Ringkasan booking harian, mobil aktif, arus kas hari ini, dan pintasan transaksi. |
| Booking & kalender | Owner | CRUD booking Studio/Home Service, normalisasi nomor HP, cek bentrok 3 teknisi di frontend dan backend (`HTTP 409`), proteksi hapus booking `DONE`, serta kalender Hari/Minggu/Bulan. |
| Tautan booking publik | Owner, Publik | Token sekali pakai (berlaku 30 menit) di `/booking/publik` yang masuk ke antrean `booking_requests` untuk ditinjau Owner. |
| Open pool & absensi | Staff, Owner | Check-in/check-out tersimpan di MySQL, rekap kehadiran 30 hari, serta klaim tugas belum tertugaskan (`POST /api/bookings/{id}/claim`). |
| Katalog & matriks harga | Owner | 8 kategori layanan (termasuk Coating Essential, Plus, Prestige x ukuran S/M/L/XL) dan pengaturan tarif uang jalan/komisi di menu Pengaturan (`app_settings`). |
| Pelanggan & reminder | Owner | Direktori pelanggan, garasi multi-kendaraan, riwayat treatment, dan pengingat maintenance otomatis (mis. 180 hari pasca-Coating/PPF) dengan draf pesan WhatsApp manual. |
| Buku kas & upah teknisi | Owner | Kas masuk otomatis saat status `DONE`, kas keluar, ekspor Excel/PDF, dan snapshot upah penuh per teknisi (`Rp50.000` dasar + uang jalan `>10 km` tarif default `Rp7.000/km` + komisi default `5%` dari `service_price`). |
| Prakiraan & Tanya Asisten AI | Owner | Tab Keuangan, sub-tab **Prakiraan & Proyeksi**: prakiraan booking mingguan (`hgb_3_fitur`), ringkasan Gemini ber-guardrail, serta asisten RAG (`POST /api/ai/rag/ask`) dengan konteks kas aktual multi-skala. |

## Struktur repositori

```text
glaz.id_prototype/
  frontend/                  React 19 + Vite 8 + Tailwind CSS 4 + Axios
    public/                  Aset statis (favicon)
    src/                     Pages, komponen UI/AI, context, services/api.js
    vercel.json              Konfigurasi rewrite /api ke backend produksi
  backend/                   Spring Boot 4.0.0 (Java 21) + MySQL 8 / MariaDB
    Skema database markdown/
      glazid_mysql_v2.sql    Skema resmi MySQL V2 (16 tabel + seed awal)
    .env.example             Template environment variable backend
    src/main/java/com/glazid/
  ai/
    training_ML_LLM/         Notebook Training_ML_LLM.ipynb + evaluasi & SQ1-SQ4
    api_forecasting/         FastAPI (/v1/forecast, /v1/rag/ask, Dockerfile, tests/)
  data-science/              Notebook EDA & proxy, DATA_DICTIONARY.md, output/
  scripts/                   Script bantu run-service.js lintas OS
  package.json               npm workspaces dan script dev/build/ai
```

## Teknologi utama

- **Frontend:** React 19 (`^19.3.1`), Vite 8 (`^8.3.5`), Tailwind CSS 4 (`^4.3.4`), React Router v7, Axios, Lucide React, jsPDF (`jspdf-autotable`), dan SheetJS (`xlsx`).
- **Backend:** Spring Boot `4.0.0`, Java `21`, Spring Data JPA/Hibernate, Spring Security, JJWT `0.12.6`, dan MySQL 8 / MariaDB (`mysql-connector-j`, skema `glazid_mysql_v2.sql` 16 tabel).
- **AI / ML:** Python `3.12+`, FastAPI `0.168.0`, Pydantic `2.14.4`, scikit-learn `1.6.1` (`HistGradientBoostingRegressor`), `google-genai 3.9.0` (`gemini-3.5-flash-lite` dan `gemini-embedding-001`), ChromaDB / FAISS / NumPy, dan pytest `9.2.0`.
- **Data Science:** Python `3.13`, Jupyter Notebook, `pandas 2.2.3`, `numpy 2.4.6`, `matplotlib 3.10.9`, `seaborn 0.13.2`, dan `scikit-learn 1.6.1`.

## Model ML dan dokumentasi terkait

Seluruh artefak model (`model_hgb_3_fitur.joblib`, model pembanding, `model_sepi.joblib`, parameter prakiraan, katalog peringatan, dan skema JSON) tersedia di Google Drive (akses Viewer untuk `capstone@student.devacademy.id`):

- Folder artefak model ML: https://drive.google.com/drive/folders/1p_d77mbx15-5-nty5BgzslqqDmXqyToW?usp=drive_link
- Eksperimen dan perbandingan model: [ai/training_ML_LLM/README.md](ai/training_ML_LLM/README.md)
- API serving, RAG, dan uji otomatis: [ai/api_forecasting/README.md](ai/api_forecasting/README.md) (OpenAPI: [ai/api_forecasting/docs/openapi.json](ai/api_forecasting/docs/openapi.json))
- Analisis data dan handoff Data Science: [data-science/README.md](data-science/README.md) dan [data-science/DATA_DICTIONARY.md](data-science/DATA_DICTIONARY.md)
- Aturan bisnis dan 12 query KPI V2: [data-science/output/fullstack/business_rules.md](data-science/output/fullstack/business_rules.md) dan [data-science/output/fullstack/kpi_definitions.md](data-science/output/fullstack/kpi_definitions.md)

## Sumber data dan privasi

1. **Data primer UMKM (anonim) - Google Calendar GLAZ.ID:** Digunakan atas izin pemilik untuk audit operasional (478 kunjungan bersih dalam 54 minggu penuh) dan validasi model (`data-science/output/genai/glaz_weekly_validation.csv`, 46 minggu). File `.ics` mentah dikecualikan lewat `.gitignore`; seluruh nama, nomor HP, dan tautan peta telah disamarkan.
2. **Dataset publik - City of Cincinnati Fleet Preventative Maintenance & Repair Work Orders (`2a8x-bxjm`):** https://data.cincinnati-oh.gov/resource/2a8x-bxjm (salinan di `data-science/data/raw/cincinnati_fleet_workorders.csv`). Dipakai sebagai proxy pelatihan model peramalan booking mingguan (`proxy_weekly_panel.csv`, 2.004 baris dari 8 bengkel kendaraan penumpang).
3. **Data simulasi aplikasi web (`DatabaseSeeder.java`):** Akun uji, pelanggan contoh, dan riwayat demo mingguan (`APP_SEED_DEMO_BOOKINGS=true`) memakai data dummy demi privasi.

## Cara menjalankan di lokal

### Prasyarat

- Node.js 18+ dan npm
- JDK 21
- MySQL 8.0+ atau MariaDB 10.4+
- Python 3.12+

### 1. Clone repo dan impor database V2

```bash
git clone https://github.com/Ridhwan077/glaz.id_prototype.git
cd glaz.id_prototype
mysql -u root -e "CREATE DATABASE IF NOT EXISTS glazid CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root glazid < "backend/Skema database markdown/glazid_mysql_v2.sql"
```

### 2. Konfigurasi environment variable

- **Backend:** Gunakan `backend/.env.example` sebagai acuan (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `AI_BASE_URL`, `AI_API_KEY`, `CORS_ALLOWED_ORIGINS`). Untuk lokal, nilai default aman tersedia di `backend/src/main/resources/application.properties`. Aktifkan `APP_SEED_DEMO_BOOKINGS=true` bila ingin mengisi booking demo dari CSV (`APP_SEED_DEMO_WEEKS=8` bawaan; isi `0` untuk seluruh 54 minggu).
- **AI FastAPI:** Salin `ai/api_forecasting/.env.example` menjadi `ai/api_forecasting/.env`, lalu isi `API_KEYS` (samakan dengan `AI_API_KEY` di backend) dan opsional `GEMINI_API_KEY`.

### 3. Jalankan layanan AI (FastAPI, port 8000)

```bash
cd ai/api_forecasting
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1 | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# Swagger: http://localhost:8000/docs
```

### 4. Jalankan frontend, backend, dan AI dari root

```bash
npm install
npm run dev       # frontend (5173) + backend (8080)
# atau per layanan:
npm run frontend
npm run backend
npm run ai        # mendeteksi .venv otomatis
```

## Akun demo (prototype)

Saat backend pertama kali berjalan (`APP_SEED_ENABLED=true`), `DatabaseSeeder.java` membuat akun uji dummy (password di-hash BCrypt):

| Peran | Username | Nama / Posisi |
|---|---|---|
| OWNER | `owner` | Jovanca (akses penuh) |
| OWNER | `deandre` | Deandre (akses penuh) |
| STAFF | `ahmad.rizky` | Lead Detailer (absensi, open pool, tugas) |
| STAFF | `bayu.pratama` | Detailer |
| STAFF | `dimas.mobile` | Detailer Mobile (Home Service) |
| STAFF | `dwi.santoso` | Detailer |

Kata sandi demo tidak ditulis di dokumen publik. Gunakan tombol isi otomatis akun demo di halaman `/login` atau akses konfigurasi seeder lokal (`DatabaseSeeder.java`) saat pengujian. Jangan pernah menyimpan kredensial produksi, `GEMINI_API_KEY`, atau `JWT_SECRET` produksi di repositori.

## Ringkasan REST API

### Autentikasi & publik

- `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/public/health` (status server dan database untuk indikator login)
- `GET /api/public/booking-links/{token}`, `POST /api/public/bookings`, `POST /api/public/booking-links/{token}/submit`

### Booking, tautan publik, & antrean

- `GET/POST /api/bookings`, `GET/PUT/DELETE /api/bookings/{id}`, `PATCH /api/bookings/{id}/status`, `POST /api/bookings/{id}/reschedule`
- `GET /api/bookings/calendar`, `GET /api/bookings/open`, `POST /api/bookings/{id}/claim`
- `POST /api/booking-links`, `GET /api/booking-links/active`
- `GET /api/booking-requests`, `GET /api/booking-requests/{id}`, `POST /api/booking-requests/{id}/confirm`, `DELETE /api/booking-requests/{id}`

### Master data, staf, absensi, reminder, & pengaturan

- `GET/POST/PUT/DELETE /api/customers`, `GET /api/customers/{id}`
- `GET/POST/PUT/DELETE /api/vehicles`, `GET /api/vehicles/{id}`, `GET /api/vehicles/customer/{customerId}`
- `GET /api/services/categories`, `GET/POST/PUT /api/services/packages`, `GET /api/services/packages/{id}`, `GET /api/services/packages/{id}/price/{vehicleSize}`
- `GET/POST/PUT/DELETE /api/staff`, `GET /api/staff/{id}`
- `GET /api/attendance`, `POST /api/attendance/check-in`, `POST /api/attendance/check-out`
- `GET /api/reminders`, `PATCH /api/reminders/{id}/status`
- `GET /api/settings`, `PUT /api/settings/{key}`

### Keuangan, dashboard, & layanan AI

- `GET /api/finance/summary`, `GET /api/finance/transactions`, `POST /api/finance/expenses`, `GET /api/finance/report/{year}/{month}`
- `GET /api/dashboard/owner`, `GET /api/dashboard/staff`
- `POST /api/ai/forecast`, `POST /api/ai/forecast/auto`, `POST /api/ai/rag/ask`, `GET /api/ai/model-info`, `GET /api/ai/health`, `GET /api/ai/logs`
- FastAPI langsung (`ai/api_forecasting`): `GET /health`, `GET /v1/model-info`, `POST /v1/forecast`, `POST /v1/rag/ask`, `POST /v1/rag/reindex`

## Deployment produksi

- Frontend: Vercel (proxy `/api/*` lewat `frontend/vercel.json`)
- Backend Spring Boot dan AI FastAPI: Railway
- Database MySQL V2: Aiven

*(Catatan: daftar tugas pengguna non-teknis tersedia dalam dokumen terpisah Panduan Pengguna PDF sesuai deliverable capstone.)*
