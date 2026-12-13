# GLAZ.ID — Sistem Sentralisasi Data Operasional & Finansial Autodetailing

[![React](https://img.shields.io/badge/Frontend-React%2019-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Bundler-Vite%208-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Spring Boot](https://img.shields.io/badge/Backend-Spring%20Boot%204-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Java](https://img.shields.io/badge/JDK-Java%2021-ED8B00?logo=openjdk&logoColor=white)](https://www.oracle.com/java/)
[![SQLite](https://img.shields.io/badge/Database-SQLite%203-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)

---

## 📌 Tentang Proyek

**GLAZ.ID** adalah platform sentralisasi data operasional dan keuangan yang dirancang khusus untuk memenuhi kebutuhan bisnis UMKM di industri **Auto Detailing, Paint Protection Film (PPF), Nano Ceramic Coating, dan Car Care**.

Dalam operasional bisnis detailing kendaraan, sering kali tim menghadapi tantangan seperti:
- Pencatatan jadwal booking yang tumpang tindih antara layanan *Workshop* (studio) dan *Home Service*.
- Perhitungan matriks harga yang kompleks berdasarkan ukuran kendaraan (S, M, L, XL).
- Alokasi teknisi/detailer pada setiap kendaraan dan perhitungan komisi yang masih manual.
- Arus kas masuk (*Cash In*) dan pengeluaran operasional studio (*Cash Out*) yang tidak tercatat secara *real-time*.

**GLAZ.ID** hadir sebagai solusi terpadu (ERP mini) yang menghubungkan pemilik bisnis (*Owner*) dan staf teknisi (*Detailer*) dalam satu ekosistem digital yang modern, responsif, dan mudah digunakan.

---

## 🚀 Fitur Utama

Sistem ini menerapkan **Role-Based Access Control (RBAC)** dengan dua peran utama: **OWNER** dan **STAFF**.

### 1. 📊 Dashboard & Monitoring Real-Time
* **Dashboard Owner**:
  * Ringkasan performa harian: jumlah mobil aktif di studio, booking terjadwal, estimasi omset harian.
  * *Quick Cash Out*: Tombol cepat pencatatan pengeluaran harian studio tanpa harus pindah halaman.
  * Kartu status pengerjaan langsung (*In Progress*, *Scheduled*, *Completed*).
* **Dashboard Staff (Teknisi/Detailer)**:
  * Tampilan personal tugas pengerjaan hari ini (*My Tasks Today*).
  * Informasi spesifik kendaraan: pelat nomor, tipe kendaraan, jenis paket, dan alamat untuk penugasan *Home Service*.
  * Aksi cepat perubahan status (*Start Working* / *Mark Done*).
  * Rekap perolehan komisi pengerjaan staf.

### 2. 📅 Manajemen Booking & Penjadwalan Cerdas
* **Formulir Booking Fleksibel**:
  * Pendaftaran pelanggan baru secara langsung atau memilih pelanggan lama yang tersimpan.
  * Penambahan mobil baru secara instan dengan klasifikasi ukuran (S, M, L, XL).
  * Pilihan lokasi pengerjaan: **Workshop Studio** atau **Home Service** (dengan input alamat lengkap).
  * Penugasan Multi-Teknisi (*Multi-Staff Assignment*) per booking.
  * Fitur *Custom Price* (penyesuaian harga khusus atau diskon) dengan dokumentasi alasan perubahan harga.
* **Kalender Booking Interaktif**:
  * Navigasi tampilan berdasarkan Hari (*Day*), Minggu (*Week*), dan Bulan (*Month*).
  * Indikator warna status pengerjaan (Kuning: Menunggu, Biru: Terjadwal, Ungu: Sedang Dikerjakan, Hijau: Selesai).
  * Fitur Reschedule cepat langsung dari modal kalender.

### 3. 🏷️ Katalog Layanan & Matriks Harga Dinamis (Pricing Matrix)
* Pengelompokan kategori layanan: **Coating**, **Detailing**, **PPF (Paint Protection Film)**, **Window Film**, dan **Maintenance**.
* Informasi detail spesifikasi produk (misal: *XPEL Ultimate Plus*, *Fireball Quartz 9H*, *Fireball Wizard*), masa garansi, estimasi durasi pengerjaan, dan interval perawatan berkala.
* **Tabel Matriks Harga Otomatis**: Penyesuaian tarif berdasarkan dimensi mobil:
  * **Size S**: City car / Small hatchback (cth: Brio, Yaris, Raize).
  * **Size M**: Compact Sedan / Crossover (cth: Civic, HR-V, Creta).
  * **Size L**: Mid-size SUV / Saloon (cth: CR-V, CX-5, Camry).
  * **Size XL**: Full-size SUV / Van / Luxury MPV (cth: Alphard, Land Cruiser, Pajero).

### 4. 👥 CRM Pelanggan & Garasi Kendaraan
* Direktori data pelanggan lengkap dengan nomor WhatsApp dan alamat domisili.
* Visualisasi pelat nomor khas Indonesia (*License Plate Badge*) yang realistis.
* Riwayat pengerjaan per kendaraan untuk memudahkan tindak lanjut garansi dan *maintenance reminder*.

### 5. 💰 Sentralisasi Finansial & Arus Kas (Cashflow Engine)
* **Otomatisasi Kas Masuk (Cash In)**:
  * Setiap booking yang diubah statusnya menjadi `DONE` secara otomatis membuat catatan transaksi kas masuk sejumlah nilai akhir booking.
* **Pencatatan Beban & Pengeluaran (Cash Out)**:
  * Kategori pengeluaran: Bahan & Kimia Detailing, Uang Jalan Home Service, Utilitas Studio, Konsumsi Staf, dan Lainnya.
* **Laporan Finansial Bulanan**:
  * Rekap Total Pendapatan Kotor (*Revenue*).
  * Total Pengeluaran (*Expenses*).
  * Estimasi Beban Komisi Teknisi.
  * Laba Bersih Operasional (*Net Profit*).

### 6. 🧑‍🔧 Manajemen Staf & Skema Komisi
* Manajemen akun dan profil teknisi detailing (*In-House* maupun *Mobile Detailer*).
* Konfigurasi persentase komisi (default 5.0% per pengerjaan).
* Pemantauan produktivitas staf per hari/bulan.

---

## 🛠️ Arsitektur & Teknologi

```
glaz.id_prototype/
├── backend/                # Spring Boot 4 Application (Java 21)
│   ├── src/main/java/com/glazid/
│   │   ├── config/         # Security, CORS, JPA Converters
│   │   ├── controller/     # REST API Controllers
│   │   ├── dto/            # Data Transfer Objects
│   │   ├── entity/         # Hibernate Entities
│   │   ├── repository/     # Spring Data Repositories
│   │   ├── security/       # JWT Filters & UserDetails
│   │   ├── seeder/         # Automatic Seed Data Generator
│   │   └── service/        # Business Logic Services
│   └── src/main/resources/
│       ├── db/migration/   # Flyway SQL Migrations (V1, V2)
│       └── application.properties
└── frontend/               # React 19 Frontend (Vite)
    ├── public/             # Static assets & icons
    ├── src/                # React Source Code
    │   ├── assets/         # Gambar & ikon
    │   ├── components/     # Reusable UI & Layout Components
    │   ├── contexts/       # AuthContext & State Management
    │   ├── pages/          # Halaman Aplikasi (Dashboard, Booking, Finance, dll)
    │   └── services/       # Axios HTTP Client & API Endpoints
    ├── index.html          # HTML Shell & Google Web Fonts (Space Grotesk & Hanken Grotesk)
    ├── package.json        # Dependensi & Script Frontend
    └── vite.config.js      # Konfigurasi Vite & Proxy API
├── node_modules/           # Dependensi terpusat di root (npm workspaces)
└── package.json            # Root scripts untuk menjalankan frontend & backend
```

### Rincian Stack Teknologi
- **Frontend**:
  - **Framework**: React 19 dengan Vite 8
  - **CSS Styling**: Tailwind CSS v4
  - **Routing**: React Router Dom v7
  - **Icons**: Lucide React
  - **HTTP Client**: Axios dengan JWT Interceptors
- **Backend**:
  - **Framework**: Spring Boot 4.0.0
  - **Runtime**: Java 21 LTS
  - **ORM & Data**: Spring Data JPA & Hibernate Community Dialects
  - **Keamanan**: Spring Security 6 & JJWT (JSON Web Token)
  - **Migrasi DB**: Flyway Migration
  - **Database**: SQLite 3 (Database berkas mandiri `glazid.db`, tanpa perlu setup database server eksternal)

---

## 💻 Panduan Instalasi & Menjalankan

### Prasyarat Sistem
Pastikan perangkat Anda telah terpasang:
1. **Node.js** (versi 18 ke atas) & **npm**
2. **Java Development Kit (JDK)** versi 21
3. **Git**

### Langkah 1: Clone Repository
```bash
git clone <repository-url>
cd glaz.id_prototype
```

### Langkah 2: Instalasi Dependensi & Menjalankan Aplikasi
Dari direktori root (`glaz.id_prototype`), instal dependensi (akan tersimpan di `node_modules/` root):
```bash
npm install
```

#### Cara A: Menjalankan Frontend & Backend Sekaligus (Direkomendasikan)
```bash
npm run dev
```

#### Cara B: Menjalankan Secara Terpisah
```bash
# Menjalankan Backend saja (Spring Boot di port 8080)
npm run backend

# Menjalankan Frontend saja (Vite di port 5173)
npm run frontend
```
> **Catatan**: Backend akan berjalan di `http://localhost:8080` dan aplikasi web frontend dapat diakses di browser pada **`http://localhost:5173`**.

---

## 🔑 Kredensial Akun Demo (Prototype)

Database telah dilengkapi akun bawaan untuk memudahkan pengujian:

| Role | Username | Password | Deskripsi / Posisi |
| :--- | :--- | :--- | :--- |
| **OWNER** | `owner` | `admin123` | Akses Penuh (Dashboard Studio, Finansial, Staf, Konfigurasi) |
| **STAFF** | `ahmad.rizky` | `staff123` | Lead Detailer (Dashboard Pekerjaan Staf) |
| **STAFF** | `bayu.pratama` | `staff123` | Detailer Specialist |
| **STAFF** | `dimas.mobile` | `staff123` | Detailer Khusus Layanan *Home Service* |
| **STAFF** | `dwi.santoso` | `staff123` | Junior Detailer |

---

## 📡 Ringkasan REST API Endpoint

Berikut adalah rute API utama yang disediakan oleh backend:

### Autentikasi
* `POST /api/auth/login` : Login user & penerbitan token JWT.
* `GET /api/auth/me` : Memvalidasi token & mendapatkan profil user aktif.

### Pelanggan & Kendaraan
* `GET /api/customers` : Daftar pelanggan (mendukung pencarian teks).
* `POST /api/customers` : Mendaftarkan data pelanggan baru.
* `GET /api/customers/{id}/vehicles` : Daftar kendaraan milik pelanggan tertentu.
* `POST /api/vehicles` : Menambahkan kendaraan baru.

### Layanan & Paket
* `GET /api/services/categories` : Daftar kategori layanan.
* `GET /api/services/packages` : Daftar paket layanan beserta matriks harga per ukuran.
* `PUT /api/services/packages/{id}` : Memperbarui rincian paket dan matriks tarif.

### Booking & Operasional
* `GET /api/bookings` : Daftar seluruh booking (filter tanggal, status).
* `GET /api/bookings/calendar` : Data booking rentang tanggal untuk kalender.
* `POST /api/bookings` : Membuat booking baru (Studio / Home Service).
* `PATCH /api/bookings/{id}/status` : Mengubah status pekerjaan (`PENDING` ➔ `SCHEDULED` ➔ `IN_PROGRESS` ➔ `DONE` / `CANCELLED`).
* `PUT /api/bookings/{id}/reschedule` : Menjadwalkan ulang waktu pengerjaan.

### Keuangan (Finance)
* `GET /api/finance/transactions` : Daftar mutasi kas masuk dan keluar.
* `POST /api/finance/expenses` : Mencatat pengeluaran (*Cash Out*).
* `GET /api/finance/report/{year}/{month}` : Laporan laba/rugi dan rekapitulasi bulanan.

### Dashboard
* `GET /api/dashboard/owner` : Ringkasan KPI operasional dan finansial untuk Owner.
* `GET /api/dashboard/staff` : Ringkasan tugas dan komisi untuk Detailer yang sedang login.

---

## 📋 Catatan Pengujian & Status Prototipe

Aplikasi ini merupakan prototipe fungsional (*working prototype*) yang dirancang untuk validasi alur operasional studio autodetailing GLAZ.ID. 

Beberapa skenario bisnis lanjutan yang tercatat di menu **Pengaturan > Pertanyaan Lanjutan**:
1. *Durasi Pengerjaan Dinamis*: Penyesuaian durasi pengerjaan otomatis jika mobil berukuran besar (L/XL).
2. *Skema Pembagian Komisi Multi-Staf*: Kebijakan pembagian komisi 5% (apakah dibagi rata atau masing-masing teknisi mendapatkan 5%).
3. *Perhitungan Uang Jalan Home Service*: Tarif flat vs per-kilometer berdasarkan jarak studio ke lokasi pelanggan.

---

## 📄 Lisensi & Hak Cipta

Dikembangkan untuk kebutuhan operasional **GLAZ.ID Studio Autodetailing**. Seluruh hak cipta dilindungi.
