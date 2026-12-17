# GLAZ.ID — Sistem Sentralisasi Data Operasional & Finansial Autodetailing

[![React](https://img.shields.io/badge/Frontend-React%2019-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Bundler-Vite%208-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Spring Boot](https://img.shields.io/badge/Backend-Spring%20Boot%204-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Java](https://img.shields.io/badge/JDK-Java%2021-ED8B00?logo=openjdk&logoColor=white)](https://www.oracle.com/java/)
[![MySQL](https://img.shields.io/badge/Database-MySQL%208%20%2F%20MariaDB-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![FastAPI](https://img.shields.io/badge/AI%20Service-FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)

---

## 📌 Tentang Proyek

**GLAZ.ID** (Tim Capstone Asah 2026 **A26-CS030**) adalah platform sentralisasi data operasional, keuangan, dan prakiraan permintaan mingguan yang dirancang khusus untuk UMKM di industri **Auto Detailing, Paint Protection Film (PPF), Nano Ceramic Coating, dan Car Care**.

Dalam operasional harian sebelumnya, pemilik GLAZ.ID (**Mas Jovanca & Mas Deandre**) dan tim teknisi menghadapi beberapa tantangan:
- Pencatatan jadwal booking yang tersebar di WhatsApp, Google Calendar, dan catatan pribadi sehingga rawan bentrok jadwal antara layanan *Workshop* (studio) dan *Home Service*.
- Perhitungan matriks tarif berdasarkan ukuran kendaraan (S, M, L, XL) serta uang jalan *Home Service* di atas 10 km yang dilakukan manual.
- Alokasi teknisi, absensi harian, pengingat *maintenance* 6 bulan, dan rekap upah penuh per teknisi yang tidak terpusat.
- Ketiadaan proyeksi kapasitas booking dan arus kas mingguan berbasis data historis.

**GLAZ.ID** menyatukan aplikasi web **Full-Stack** (React + Spring Boot + MySQL V2), analitik & paket data **Data Science**, serta layanan **Gen AI** (FastAPI peramalan `hgb_3_fitur` + ringkasan naratif Gemini API + sistem RAG aturan operasional) dalam satu monorepo terintegrasi.

---

## 🚀 Fitur Utama

Sistem menerapkan **Role-Based Access Control (RBAC)** dengan lapisan keamanan **anti-BFLA** & **anti-BOLA** untuk dua peran: **OWNER** dan **STAFF**.

### 1. 📊 Dashboard & Monitoring Operasional
* **Dashboard Owner**:
  * Ringkasan harian: jumlah mobil aktif di studio, booking terjadwal, selesai hari ini, serta estimasi arus kas harian.
  * *Quick Cash Out* dan pintasan *Booking Baru*.
* **Dashboard Staff (Teknisi/Detailer)**:
  * **Absensi Harian** (*Check-In / Check-Out*) yang tersimpan di MySQL dan dapat direkap oleh Owner.
  * **Tugas Tersedia (*Open Pool*)**: mengambil pekerjaan belum tertugaskan (`POST /api/bookings/{id}/claim`) dengan penguncian transaksi & pengecekan bentrok jadwal.
  * **Tugas Saya (*My Tasks Today*)**: detail kendaraan, pelat nomor, lokasi *Home Service*, serta aksi *Start Working* / *Mark Done*.

### 2. 📅 Manajemen Booking, Tautan Publik, & Deteksi Bentrok
* **Formulir Booking & Validasi Bentrok**:
  * Pencatatan pelanggan (dengan normalisasi nomor WhatsApp anti-duplikat melalui `PhoneNormalizer`), kendaraan (S/M/L/XL), pilihan *Workshop* atau *Home Service*, serta hitung otomatis uang jalan (>10 km, default Rp7.000/km).
  * **Validasi Bentrok Jadwal** di frontend sekaligus di server backend (`HTTP 409 Conflict`).
  * Proteksi penghapusan pada booking berstatus `DONE` demi integritas buku kas.
* **Tautan Booking Publik Sekali Pakai & Antrean Konfirmasi**:
  * Owner membuat link sekali pakai (berlaku 30 menit) agar pelanggan mengisi data di `/booking/publik` tanpa login; pengajuan masuk ke antrean `booking_requests` untuk ditinjau & dikonfirmasi Owner.
* **Kalender Interaktif**: tampilan Hari, Minggu, dan Bulan beserta *reschedule* cepat.

### 3. 🏷️ Katalog Layanan & Matriks Harga (8 Kategori, termasuk Coating Prestige)
* 8 kategori operasional GLAZ.ID (`Coating & Full Packages`, `Promo Coating / Package`, `Maintenance Wash`, `PPF`, `Wrapping / Two-Tone`, `Window Film / Tint`, `Detailing & Polish`, `Warranty / Repair Visit`) beserta 3 tier Coating (**Essential**, **Plus**, **Prestige**) × 4 ukuran mobil (**S, M, L, XL**).

### 4. 👥 CRM Pelanggan, Garasi Kendaraan, & Pengingat Maintenance
* Direktori pelanggan, garasi multi-kendaraan, dan riwayat treatment per mobil.
* **Modul Reminder Maintenance**: otomatis membuat jadwal pengingat pasca-Coating/PPF (mis. 180 hari) ketika booking selesai (`DONE`), dilengkapi tombol persiapan pesan WhatsApp & pelacakan status (`PENDING`, `CONTACTED`, `BOOKED`, `DISMISSED`).

### 5. 💰 Buku Kas, Rekap Upah Penuh Teknisi, & Export Laporan
* **Otomatisasi Kas Masuk (`CASH_IN`)** saat booking berstatus `DONE` serta pencatatan **Kas Keluar (`CASH_OUT`)**.
* **Snapshot Upah Penuh per Teknisi** (`booking_staff`): setiap teknisi menerima `upah dasar (Rp50.000) + uang jalan (>10 km, Rp7.000/km) + komisi fleksibel (default 5% dari service_price)`, seluruh parameter dapat diubah Owner lewat **Pengaturan** (`app_settings`).
* **Export Excel & PDF** untuk Absensi & Rekap Staf, Ringkasan/Transaksi/Komisi Keuangan, Daftar Booking, Pelanggan, dan Reminder.

### 6. 🤖 Prakiraan Booking Mingguan (ML + Gemini API) & Asisten RAG
* Tab **Keuangan → Prakiraan** memanggil Spring Boot `POST /api/ai/forecast/auto` yang mengagregasi booking `DONE` mingguan ke microservice FastAPI (`POST /v1/forecast`, model `hgb_3_fitur` + ringkasan Gemini API ber-guardrail + fallback template) dan menyimpan log ke `forecast_logs`.
* Layanan FastAPI juga menyediakan endpoint **RAG** (`POST /v1/rag/ask` & `POST /v1/rag/reindex`) yang mengindeks aturan bisnis, definisi KPI, dokumentasi model, dan katalog peringatan dengan *guardrail* penolakan pertanyaan di luar konteks usaha.

---

## 🛠️ Arsitektur & Teknologi

```
glaz.id_prototype/
├── frontend/                     # React 19 + Vite 8 + Tailwind CSS v4 + Axios
│   ├── public/                   # Favicon statis
│   └── src/                      # Pages, UI components, charts, contexts, services/api.js
├── backend/                      # Spring Boot 4.0.0 (Java 21) + MySQL 8 / MariaDB
│   ├── Skema database markdown/
│   │   ├── glazid_mysql_v2.sql   # Skema resmi MySQL V2 (16 tabel + seed kategori & settings)
│   │   └── SKEMA_DATABASE_GLAZ.md
│   ├── .env.example              # Template environment variable backend
│   └── src/main/java/com/glazid/ # ai/, config/, controller/, dto/, entity/, publiclink/, repository/, security/, seeder/, service/, util/
├── ai/
│   ├── training_ML_LLM/          # Training_ML_LLM.ipynb + evaluasi model & Side Quest SQ1–SQ4
│   └── api_forecasting/          # FastAPI serving (/v1/forecast, /v1/rag/ask, /docs, Dockerfile, tests/)
├── data-science/                 # Notebook EDA & persiapan proxy, glaz_utils.py, DATA_DICTIONARY.md, output/
├── docs/                         # PANDUAN-PENGGUNA.md, REQUIREMENT-GATHERING.md, ANALISIS-RG-vs-IMPLEMENTASI.md
├── package.json                  # npm workspaces + script lintas-OS untuk frontend & backend
└── .gitignore
```

### Rincian Stack Teknologi
- **Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router v7, Axios (JWT Interceptor), Lucide React, jsPDF & SheetJS (`xlsx`).
- **Backend:** Spring Boot 4.0.0, Java 21 LTS, Spring Data JPA/Hibernate, Spring Security 6 + JJWT, MySQL 8 / MariaDB 10.4+ (`glazid_mysql_v2.sql`).
- **AI / Machine Learning:** Python 3.12+, FastAPI, Pydantic v2, scikit-learn `1.6.1` (`HistGradientBoostingRegressor`), Google GenAI SDK (`gemini-3.5-flash-lite` & `gemini-embedding-001`), ChromaDB / FAISS / NumPy RAG.
- **Data Science:** Jupyter Notebook, pandas, numpy, matplotlib/seaborn, SQLite V2 fixture verification.

---

## 🤖 Model Machine Learning & Tautan Unduhan (Google Drive)

Seluruh artefak model hasil pelatihan (`model_hgb_3_fitur.joblib`, model pembanding HGB 5 fitur & Ridge 3/5 fitur, skema kontrak JSON, katalog peringatan, dan parameter prakiraan) tersedia di Google Drive (dengan akses *Viewer* untuk `capstone@student.devacademy.id`):

- **Folder Model ML (Google Drive):** https://drive.google.com/drive/folders/1p_d77mbx15-5-nty5BgzslqqDmXqyToW?usp=drive_link
- **Dokumentasi Eksperimen & Perbandingan Model:** [ai/training_ML_LLM/README.md](ai/training_ML_LLM/README.md)
- **Dokumentasi API Serving & RAG:** [ai/api_forecasting/README.md](ai/api_forecasting/README.md) (OpenAPI: `ai/api_forecasting/docs/openapi.json`)

---

## 📊 Sumber Data & Kepatuhan Privasi

1. **Data Primer UMKM (Anonim) — Ekspor Google Calendar GLAZ.ID:** Digunakan atas izin pemilik GLAZ.ID untuk audit operasional (478 kunjungan bersih pada 54 minggu penuh) dan validasi model (`data-science/output/genai/glaz_weekly_validation.csv`, 46 minggu). File `.ics` mentah tidak diunggah ke repositori; seluruh nama, nomor HP, dan tautan peta telah disamarkan/dihapus. Detail di [data-science/README.md](data-science/README.md) dan [data-science/DATA_DICTIONARY.md](data-science/DATA_DICTIONARY.md).
2. **Dataset Publik — City of Cincinnati Fleet Preventative Maintenance & Repair Work Orders (`2a8x-bxjm`):** https://data.cincinnati-oh.gov/resource/2a8x-bxjm (salinan di `data-science/data/raw/cincinnati_fleet_workorders.csv`). Digunakan sebagai dataset proxy pelatihan model peramalan booking mingguan (`proxy_weekly_panel.csv`, 2.004 baris dari 8 bengkel kendaraan penumpang).
3. **Data Master & Simulasi Aplikasi Web (`DatabaseSeeder.java`):** Akun uji, profil pelanggan contoh, dan opsi seed historis mingguan (`APP_SEED_DEMO_BOOKINGS=true`) memakai identitas dummy demi keamanan privasi.

---

## 💻 Panduan Instalasi & Menjalankan

### Prasyarat Sistem
1. **Node.js** (v18+) & **npm**
2. **Java Development Kit (JDK)** versi **21**
3. **MySQL 8.0+** atau **MariaDB 10.4+** (mis. XAMPP / Docker MySQL)
4. **Python 3.12+** (untuk menjalankan microservice FastAPI AI)

### Langkah 1: Clone Repository & Impor Database MySQL V2
```bash
git clone https://github.com/Ridhwan077/glaz.id_prototype.git
cd glaz.id_prototype
```
Buat database bernama `glazid` di MySQL/MariaDB, lalu impor skema resmi V2 (16 tabel):
```bash
mysql -u root -e "CREATE DATABASE IF NOT EXISTS glazid CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root glazid < "backend/Skema database markdown/glazid_mysql_v2.sql"
```

### Langkah 2: Konfigurasi Environment Variable
1. **Backend (`backend/.env.example`):** Salin nilai variabel dari `backend/.env.example` ke environment sistem/server (untuk lokal default `DB_URL`, `DB_USERNAME=root`, `DB_PASSWORD=`, `JWT_SECRET`, `AI_BASE_URL=http://localhost:8000` sudah memiliki nilai bawaan aman di `application.properties`). Untuk mengisi ~480+ booking demo historis saat tabel `bookings` kosong, set `APP_SEED_DEMO_BOOKINGS=true`.
2. **FastAPI AI (`ai/api_forecasting/.env.example`):**
```bash
cd ai/api_forecasting
cp .env.example .env   # Windows PowerShell: Copy-Item .env.example .env
# Isi API_KEYS (samakan dengan AI_API_KEY di backend) dan opsional GEMINI_API_KEY
```

### Langkah 3: Jalankan Layanan AI (FastAPI, Port 8000)
```bash
cd ai/api_forecasting
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# Dokumentasi interaktif: http://localhost:8000/docs
```
Atau langsung dari direktori root (`glaz.id_prototype`) setelah `.venv` terpasang:
```bash
npm run ai
```

### Langkah 4: Jalankan Frontend & Backend Web
Dari direktori root (`glaz.id_prototype`):
```bash
npm install
npm run dev
```
Atau jalankan secara terpisah:
```bash
npm run backend   # Spring Boot di http://localhost:8080
npm run frontend  # React Vite di http://localhost:5173
npm run ai        # FastAPI + RAG di http://localhost:8000
```

---

## 🔑 Kredensial Akun Demo (Prototype)

Saat backend dijalankan pertama kali (`APP_SEED_ENABLED=true`), `DatabaseSeeder.java` membuat akun uji bawaan berikut (dengan hash BCrypt):

| Role | Username | Password | Deskripsi / Posisi |
| :--- | :--- | :--- | :--- |
| **OWNER** | `owner` | `admin123` | Pemilik GLAZ.ID (Mas Jovanca & Mas Deandre — Akses Penuh) |
| **STAFF** | `ahmad.rizky` | `staff123` | Lead Detailer (Dashboard Staf, Absensi, Open Pool) |
| **STAFF** | `bayu.pratama` | `staff123` | Detailer |
| **STAFF** | `dimas.mobile` | `staff123` | Detailer Mobile (*Home Service*) |
| **STAFF** | `dwi.santoso` | `staff123` | Detailer |

> **Keamanan:** Jangan pernah menyimpan kata sandi produksi, `GEMINI_API_KEY`, atau `JWT_SECRET` produksi di repositori maupun dokumen publik.

---

## 📡 Ringkasan REST API Endpoint

### Autentikasi & Publik
* `POST /api/auth/login`, `GET /api/auth/me`
* `GET /api/public/booking-links/{token}`, `POST /api/public/bookings`, `POST /api/public/booking-links/{token}/submit`

### Booking, Tautan Publik, & Antrean Konfirmasi
* `GET/POST /api/bookings`, `GET/PUT/DELETE /api/bookings/{id}`, `PATCH /api/bookings/{id}/status`, `POST /api/bookings/{id}/reschedule`
* `GET /api/bookings/calendar`, `GET /api/bookings/open`, `POST /api/bookings/{id}/claim`
* `POST /api/booking-links`, `GET /api/booking-links/active`
* `GET /api/booking-requests`, `POST /api/booking-requests/{id}/confirm`, `DELETE /api/booking-requests/{id}`

### Pelanggan, Kendaraan, Layanan, Staf, Absensi, & Pengaturan
* `GET/POST/PUT/DELETE /api/customers`, `/api/vehicles`, `/api/staff`
* `GET /api/services/categories`, `GET/POST/PUT /api/services/packages`, `GET /api/services/packages/{id}/price/{vehicleSize}`
* `GET /api/attendance`, `POST /api/attendance/check-in`, `POST /api/attendance/check-out`
* `GET /api/reminders`, `PATCH /api/reminders/{id}/status`
* `GET /api/settings`, `PUT /api/settings/{key}`

### Keuangan, Dashboard, & Jembatan AI
* `GET /api/finance/summary`, `GET /api/finance/transactions`, `POST /api/finance/expenses`, `GET /api/finance/report/{year}/{month}`
* `GET /api/dashboard/owner`, `GET /api/dashboard/staff`
* `POST /api/ai/forecast/auto`, `POST /api/ai/forecast`, `GET /api/ai/health`, `GET /api/ai/model-info`, `GET /api/ai/logs`
* FastAPI langsung (`ai/api_forecasting`): `GET /health`, `GET /v1/model-info`, `POST /v1/forecast`, `POST /v1/rag/ask`, `POST /v1/rag/reindex`

---

## 📄 Panduan & Dokumentasi Pendukung

- **Panduan Pengguna (Non-Teknis):** [docs/PANDUAN-PENGGUNA.md](docs/PANDUAN-PENGGUNA.md)
- **Requirement Gathering & Evaluasi Implementasi:** [docs/REQUIREMENT-GATHERING.md](docs/REQUIREMENT-GATHERING.md), [docs/ANALISIS-RG-vs-IMPLEMENTASI.md](docs/ANALISIS-RG-vs-IMPLEMENTASI.md)
- **Data Science & Kamus Data:** [data-science/README.md](data-science/README.md), [data-science/DATA_DICTIONARY.md](data-science/DATA_DICTIONARY.md)

Dikembangkan oleh **Tim A26-CS030 (Asah 2026 led by Dicoding supported by GoTo)** untuk kebutuhan operasional **GLAZ.ID Auto Care**.
