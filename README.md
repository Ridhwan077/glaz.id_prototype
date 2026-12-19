<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/src/assets/glaz-logo.png">
    <source media="(prefers-color-scheme: light)" srcset="frontend/src/assets/glaz-logo-ink.png">
    <img alt="GLAZ.ID" src="frontend/src/assets/glaz-logo-ink.png" width="260">
  </picture>
</p>

<h3 align="center">Sistem Operasional, Keuangan, dan Prakiraan Booking GLAZ.ID</h3>

<p align="center">
  Capstone Project Asah 2026 (Tim <strong>A26-CS030</strong>) untuk UMKM auto detailing <strong>GLAZ.ID Auto Care</strong>.
</p>

<p align="center">
  <a href="https://glaz-id-prototype.vercel.app/login">Aplikasi Live</a>
  &nbsp;|&nbsp;
  <a href="https://glazidprototype-production-bcba424c.up.railway.app/docs">Swagger API AI</a>
  &nbsp;|&nbsp;
  <a href="https://drive.google.com/drive/folders/1p_d77mbx15-5-nty5BgzslqqDmXqyToW?usp=drive_link">Artefak Model (Drive)</a>
  &nbsp;|&nbsp;
  <a href="#menjalankan-secara-lokal">Cara Menjalankan</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Frontend-React_19-1f2937?style=flat-square" alt="React 19">
  <img src="https://img.shields.io/badge/Backend-Spring_Boot_4.0-1f2937?style=flat-square" alt="Spring Boot 4.0">
  <img src="https://img.shields.io/badge/Database-MySQL_V2-1f2937?style=flat-square" alt="MySQL V2">
  <img src="https://img.shields.io/badge/AI_Service-FastAPI-0052d5?style=flat-square" alt="FastAPI">
  <img src="https://img.shields.io/badge/Python-3.12+-0052d5?style=flat-square" alt="Python 3.12+">
</p>

---

## Tentang proyek

Sebelumnya, **GLAZ.ID** mengelola pesanan, jadwal tiga teknisi, pengingat perawatan, dan buku kas secara terpisah lewat WhatsApp, Google Calendar, catatan pribadi, dan MyBusiness. Kondisi ini memicu jadwal bentrok, salah alamat home service, pengingat perawatan terlewat, serta perhitungan komisi manual.

Repositori ini menyatukan hasil kerja tiga jalur (**Full-Stack**, **Data Science**, dan **Gen AI**) dalam satu monorepo: aplikasi web berbasis peran, analisis data historis dan paket KPI, model peramalan booking mingguan (`hgb_3_fitur`), serta asisten AI berbasis RAG yang membaca dokumen aturan usaha sekaligus ringkasan kas aktual.

## Arsitektur sistem

```mermaid
flowchart LR
    U["Browser (Owner / Staff / Publik)"] --> FE["Frontend React 19 (Vercel)"]
    FE -->|"/api/*"| BE["Backend Spring Boot 4 (Railway)"]
    BE --> DB[("MySQL V2 - 16 Tabel (Aiven)")]
    BE -->|"X-API-Key"| AI["FastAPI ML & RAG (Railway)"]
    AI --> ML["HGB 3 Fitur + Gemini API"]
```

- **Frontend** di-host di Vercel dan meneruskan seluruh panggilan `/api/*` ke backend melalui `frontend/vercel.json`.
- **Backend** Spring Boot mengamankan akses lewat JWT, RBAC (`OWNER` dan `STAFF`), anti-BOLA/BFLA, dan meneruskan permintaan prakiraan serta RAG ke FastAPI secara server-to-server.
- **Layanan AI** tidak menghitung angka menggunakan LLM. Seluruh prediksi booking berasal dari model `scikit-learn` (`hgb_3_fitur`), sedangkan Gemini dipakai untuk menyusun ringkasan naratif ber-guardrail dan menjawab pertanyaan RAG.

## Modul utama

| Modul | Peran | Fungsi |
|---|---|---|
| Dashboard | Owner, Staff | Ringkasan jadwal hari ini, mobil aktif di studio, arus kas harian, dan pintasan transaksi cepat. |
| Booking & kalender | Owner | CRUD booking Studio dan Home Service, normalisasi nomor HP, cek bentrok 3 teknisi di klien dan server (`HTTP 409`), proteksi hapus booking `DONE`, serta kalender Hari/Minggu/Bulan. |
| Tautan booking publik | Owner, Publik | Tautan token sekali pakai (berlaku 30 menit) di `/booking/publik` yang masuk ke antrean `booking_requests` untuk ditinjau Owner. |
| Open pool & absensi | Staff, Owner | Check-in/check-out tersimpan di MySQL, rekap kehadiran 30 hari, serta klaim tugas belum tertugaskan (`POST /api/bookings/{id}/claim`). |
| Katalog & matriks harga | Owner | 8 kategori layanan termasuk Coating Essential, Plus, dan Prestige (ukuran S/M/L/XL) serta parameter tarif uang jalan/komisi di menu Pengaturan (`app_settings`). |
| Pelanggan & reminder | Owner | Direktori pelanggan, garasi multi-kendaraan, riwayat treatment, dan pengingat maintenance otomatis (180 hari pasca-Coating/PPF) dengan draf pesan WhatsApp siap salin. |
| Buku kas & upah teknisi | Owner | Kas masuk otomatis saat booking `DONE`, kas keluar, ekspor Excel/PDF, dan snapshot upah penuh per teknisi (`Rp50.000` dasar + uang jalan `>10 km` tarif default `Rp7.000/km` + komisi default `5%` dari `service_price`). |
| Prakiraan & Tanya Asisten AI | Owner | Tab Keuangan, sub-tab **Prakiraan & Proyeksi**: proyeksi booking mingguan, ringkasan Gemini ber-guardrail, serta asisten RAG (`POST /api/ai/rag/ask`) dengan konteks kas multi-skala. |

## Ringkasan hasil Data Science & AI

| Indikator | Hasil | Rujukan |
|---|---|---|
| Audit data operasional GLAZ.ID | `902` blok event Google Calendar disaring menjadi `478` kunjungan bersih (`54` minggu penuh, `0` PII) | [data-science/01_analisis_data_glaz.ipynb](data-science/01_analisis_data_glaz.ipynb) |
| Data latih proxy & validasi | `2.004` baris mingguan dari `8` bengkel kecil Cincinnati (`2a8x-bxjm`) + `46` minggu validasi GLAZ.ID | [data-science/02_persiapan_data_forecast.ipynb](data-science/02_persiapan_data_forecast.ipynb) |
| Model terpilih (`hgb_3_fitur`) | WAPE `0,2610` / MAE `2,372` di GLAZ.ID (baseline `naive_roll4`: `0,2727` / `2,478`); WAPE `0,3682` / MAE `3,086` di toko baru (baseline: `0,4110` / `3,444`) | [ai/training_ML_LLM/README.md](ai/training_ML_LLM/README.md) |
| Serving, RAG, & pengujian | FastAPI `/v1/forecast` dan `/v1/rag/ask` (`53` chunk dokumen + konteks kas multi-skala), `62` tes pytest (`53` fungsi uji) | [ai/api_forecasting/README.md](ai/api_forecasting/README.md) |

Fitur hari libur AS dilepas dari model produksi karena arah efeknya berlawanan antara armada pemerintah AS (`0,874x`) dan pelanggan ritel GLAZ.ID (`1,084x`). Seluruh 12 artefak model (`model_hgb_3_fitur.joblib`, model pembanding, `model_sepi.joblib`, parameter, katalog peringatan, dan skema JSON) tersedia di [Google Drive](https://drive.google.com/drive/folders/1p_d77mbx15-5-nty5BgzslqqDmXqyToW?usp=drive_link) dengan akses Viewer untuk `capstone@student.devacademy.id`.

## Struktur repositori

```text
glaz.id_prototype/
  frontend/                  React 19, Vite 8, Tailwind CSS 4, Axios
    public/                  Favicon statis
    src/                     Pages, komponen UI/AI, logo, services/api.js
    vercel.json              Rewrite /api ke backend produksi
  backend/                   Spring Boot 4.0.0 (Java 21) + MySQL V2
    Skema database markdown/
      glazid_mysql_v2.sql    Skema resmi MySQL V2 (16 tabel + seed awal)
    .env.example             Template environment variable backend
    src/main/java/com/glazid/
  ai/
    training_ML_LLM/         Training_ML_LLM.ipynb + evaluasi & SQ1-SQ4
    api_forecasting/         FastAPI (/v1/forecast, /v1/rag/ask, Dockerfile, tests/)
  data-science/              Notebook EDA & proxy, DATA_DICTIONARY.md, output/
  scripts/                   Script bantu run-service.js lintas OS
  package.json               npm workspaces dan script dev/build/ai
```

## Teknologi utama

| Lapisan | Stack |
|---|---|
| Frontend | React `19` (`^19.3.1`), Vite `8` (`^8.3.5`), Tailwind CSS `4` (`^4.3.4`), React Router v7, Axios, Lucide React, jsPDF (`jspdf-autotable`), SheetJS (`xlsx`) |
| Backend | Spring Boot `4.0.0`, Java `21`, Spring Data JPA/Hibernate, Spring Security, JJWT `0.12.6`, MySQL 8 / MariaDB (`mysql-connector-j`) |
| AI / ML | Python `3.12+`, FastAPI `0.168.0`, Pydantic `2.14.4`, `scikit-learn 1.6.1`, `google-genai 3.9.0` (`gemini-3.5-flash-lite`, `gemini-embedding-001`), ChromaDB / FAISS / NumPy, `pytest 9.2.0` |
| Data Science | Python `3.13`, Jupyter Notebook, `pandas 2.2.3`, `numpy 2.4.6`, `matplotlib 3.10.9`, `seaborn 0.13.2`, `scikit-learn 1.6.1` |

## Menjalankan secara lokal

### Prasyarat

- Node.js 18+ dan npm
- JDK 21
- MySQL 8.0+ atau MariaDB 10.4+
- Python 3.12+

### 1. Clone repo dan impor skema MySQL V2

```bash
git clone https://github.com/Ridhwan077/glaz.id_prototype.git
cd glaz.id_prototype
mysql -u root -e "CREATE DATABASE IF NOT EXISTS glazid CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root glazid < "backend/Skema database markdown/glazid_mysql_v2.sql"
```

### 2. Siapkan environment variable

- **Backend (`backend/.env.example`):** Atur `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `AI_BASE_URL`, `AI_API_KEY`, dan `CORS_ALLOWED_ORIGINS`. Nilai default lokal sudah tersedia di `backend/src/main/resources/application.properties`. Aktifkan `APP_SEED_DEMO_BOOKINGS=true` bila ingin mengisi booking demo dari CSV (`APP_SEED_DEMO_WEEKS=8` bawaan; isi `0` untuk memuat seluruh 54 minggu).
- **AI FastAPI (`ai/api_forecasting/.env.example`):** Salin menjadi `ai/api_forecasting/.env`, lalu isi `API_KEYS` (samakan dengan `AI_API_KEY` di backend) dan opsional `GEMINI_API_KEY` (tanpa key, API otomatis memakai fallback template/retrieval).

### 3. Pasang dependensi layanan AI (FastAPI, port 8000)

```bash
cd ai/api_forecasting
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1 | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# Swagger lokal: http://localhost:8000/docs
```

### 4. Jalankan frontend, backend, dan AI dari root

```bash
npm install
npm run dev       # frontend (5173) + backend (8080)
# atau per layanan:
npm run frontend
npm run backend
npm run ai        # otomatis memakai .venv di ai/api_forecasting
```

## Akun demo (prototype)

Saat backend dijalankan pertama kali (`APP_SEED_ENABLED=true`), `DatabaseSeeder.java` membuat akun uji dummy (kata sandi disimpan dalam hash BCrypt):

| Peran | Username | Nama / Posisi |
|---|---|---|
| OWNER | `owner` | Jovanca (akses penuh) |
| OWNER | `deandre` | Deandre (akses penuh) |
| STAFF | `ahmad.rizky` | Lead Detailer (absensi, open pool, tugas) |
| STAFF | `bayu.pratama` | Detailer |
| STAFF | `dimas.mobile` | Detailer Mobile (Home Service) |
| STAFF | `dwi.santoso` | Detailer |

Kata sandi demo tidak ditulis di dokumen publik. Gunakan tombol isi otomatis akun demo pada halaman `/login` atau lihat konfigurasi seeder lokal (`DatabaseSeeder.java`). Jangan pernah menyimpan kredensial produksi, `GEMINI_API_KEY`, atau `JWT_SECRET` produksi di repositori.

<details>
<summary><strong>Lihat daftar lengkap endpoint REST API</strong></summary>

#### Autentikasi & publik
- `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/public/health` (status server dan database untuk indikator login)
- `GET /api/public/booking-links/{token}`, `POST /api/public/bookings`, `POST /api/public/booking-links/{token}/submit`

#### Booking, tautan publik, & antrean
- `GET/POST /api/bookings`, `GET/PUT/DELETE /api/bookings/{id}`, `PATCH /api/bookings/{id}/status`, `POST /api/bookings/{id}/reschedule`
- `GET /api/bookings/calendar`, `GET /api/bookings/open`, `POST /api/bookings/{id}/claim`
- `POST /api/booking-links`, `GET /api/booking-links/active`
- `GET /api/booking-requests`, `GET /api/booking-requests/{id}`, `POST /api/booking-requests/{id}/confirm`, `DELETE /api/booking-requests/{id}`

#### Master data, staf, absensi, reminder, & pengaturan
- `GET/POST/PUT/DELETE /api/customers`, `GET /api/customers/{id}`
- `GET/POST/PUT/DELETE /api/vehicles`, `GET /api/vehicles/{id}`, `GET /api/vehicles/customer/{customerId}`
- `GET /api/services/categories`, `GET/POST/PUT /api/services/packages`, `GET /api/services/packages/{id}`, `GET /api/services/packages/{id}/price/{vehicleSize}`
- `GET/POST/PUT/DELETE /api/staff`, `GET /api/staff/{id}`
- `GET /api/attendance`, `POST /api/attendance/check-in`, `POST /api/attendance/check-out`
- `GET /api/reminders`, `PATCH /api/reminders/{id}/status`
- `GET /api/settings`, `PUT /api/settings/{key}`

#### Keuangan, dashboard, & layanan AI
- `GET /api/finance/summary`, `GET /api/finance/transactions`, `POST /api/finance/expenses`, `GET /api/finance/report/{year}/{month}`
- `GET /api/dashboard/owner`, `GET /api/dashboard/staff`
- `POST /api/ai/forecast`, `POST /api/ai/forecast/auto`, `POST /api/ai/rag/ask`, `GET /api/ai/model-info`, `GET /api/ai/health`, `GET /api/ai/logs`
- FastAPI langsung (`ai/api_forecasting`): `GET /health`, `GET /v1/model-info`, `POST /v1/forecast`, `POST /v1/rag/ask`, `POST /v1/rag/reindex`

</details>

## Sumber data & kepatuhan privasi

1. **Data primer UMKM (anonim) - Google Calendar GLAZ.ID:** Digunakan atas izin pemilik untuk audit operasional (478 kunjungan bersih) dan validasi model (`data-science/output/genai/glaz_weekly_validation.csv`, 46 minggu). File `.ics` mentah dikecualikan lewat `.gitignore`; nama, nomor HP, dan tautan peta telah disamarkan.
2. **Dataset publik - City of Cincinnati Fleet Preventative Maintenance & Repair Work Orders (`2a8x-bxjm`):** https://data.cincinnati-oh.gov/resource/2a8x-bxjm (salinan di `data-science/data/raw/cincinnati_fleet_workorders.csv`). Dipakai sebagai proxy pelatihan model booking mingguan (`proxy_weekly_panel.csv`, 2.004 baris dari 8 bengkel kecil).
3. **Data simulasi aplikasi web (`DatabaseSeeder.java`):** Akun uji, pelanggan contoh, dan riwayat demo mingguan (`APP_SEED_DEMO_BOOKINGS=true`) memakai data dummy demi privasi.

## Dokumentasi teknis

- Eksperimen dan evaluasi model ML: [ai/training_ML_LLM/README.md](ai/training_ML_LLM/README.md)
- API serving, RAG, dan uji otomatis: [ai/api_forecasting/README.md](ai/api_forecasting/README.md) (OpenAPI: [ai/api_forecasting/docs/openapi.json](ai/api_forecasting/docs/openapi.json))
- Panduan Data Science: [data-science/README.md](data-science/README.md)
- Kamus data keluaran DS: [data-science/DATA_DICTIONARY.md](data-science/DATA_DICTIONARY.md)
- Aturan bisnis & query KPI V2: [business_rules.md](data-science/output/fullstack/business_rules.md) dan [kpi_definitions.md](data-science/output/fullstack/kpi_definitions.md)

Panduan penggunaan non-teknis tersedia sebagai dokumen terpisah (**Panduan Pengguna PDF**) pada paket deliverable capstone.

## Tim pengembang (A26-CS030)

Mitra UMKM: **GLAZ.ID Auto Care** (Jakarta Selatan & Home Service Jabodetabek).

| ID Peserta | Nama | Jalur Belajar |
|---|---|---|
| `FS128B6Y1560` | Ridhwan Hilmy | AI Full-Stack Developer |
| `FS128B6Y1478` | Raffi Indra Pratama | AI Full-Stack Developer |
| `DS128B6Y1549` | Reynard Radithya Aydin | Data Science Specialist |
| `DS128B6X1409` | Nur Nabila Amalia | Data Science Specialist |
| `AE128B6Y0708` | Hamza Deleon Wiradarma | Next-Gen AI Engineer |
| `AE128B6Y0558` | Fajar Fathurrachman | Next-Gen AI Engineer |
