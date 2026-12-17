# Analisis: Requirement Gathering (RG) vs Implementasi GLAZ.ID

Dokumen ini memetakan **setiap butir RG** (`docs/REQUIREMENT-GATHERING.md`) ke kondisi aplikasi
saat ini (frontend + backend + AI), per **17 Des 2026 (pasca PR #24)**.

**Legenda status**

| Simbol | Arti |
| :--: | :--- |
| ✅ | **Sesuai** — sudah ada dan sesuai RG |
| 🟡 | **Sebagian / perlu konfirmasi owner** — sudah ada tapi belum penuh |
| ❌ | **Belum dikerjakan** |
| ➕ | **Penambahan** — fitur di luar RG yang ikut dibangun (nilai tambah) |

Bukti ditulis dalam bentuk endpoint / halaman / file.

---

## Ringkasan Eksekutif

- **Prioritas 0 (operasional inti)**: seluruhnya ✅ (termasuk **Paket Coating Prestige**, validasi bentrok jadwal server-side `HTTP 409`, normalisasi nomor HP `PhoneNormalizer`, dan proteksi hapus booking `DONE`).
- **Prioritas 1**: hampir seluruhnya ✅ — kecuali **Inventory & Stock Opname** (❌, di luar cakupan MVP Use Case & Project Plan).
- **Prioritas 2 (otomatisasi)**: formulir booking publik sekali pakai + antrean konfirmasi ✅, microservice RAG (`POST /v1/rag/ask`) 🟡 (aktif di FastAPI, belum dihubungkan ke UI web), sementara Google Calendar API, reminder WA otomatis, dan complaint log masih ❌ di backlog lanjutan.

---

## 3. Aktor dan Hak Akses

| Butir RG | Status | Bukti |
| :--- | :--: | :--- |
| Owner kelola pelanggan & kendaraan | ✅ | Halaman Pelanggan & Kendaraan; `GET/POST/PUT/DELETE /api/customers`, `/api/vehicles` |
| Owner buat/ubah/kelola booking | ✅ | Halaman Booking; `POST/PUT/DELETE /api/bookings` |
| Owner atur jadwal & penugasan staff | ✅ | Booking Baru (pilih staf), Reschedule |
| Owner kelola paket & pricelist | ✅ | Halaman Layanan & Harga; `POST/PUT /api/services/packages` |
| Owner pantau progres pekerjaan | ✅ | Dashboard Owner, Daftar Booking (status) |
| Owner kelola **inventory & stock opname** | ❌ | belum ada entitas/menu/endpoint (lihat §9) |
| Owner kelola cash in/out & rekap komisi | ✅ | Halaman Keuangan (Kas, Komisi bulanan & mingguan) |
| Owner pantau laporan keuangan | ✅ | Keuangan → Ringkasan |
| Owner kelola reminder maintenance | ✅ | Halaman Reminder |
| Staff login | ✅ | Halaman Login (`POST /api/auth/login`) |
| Staff absensi | ✅ | Dashboard staf (Absen Masuk/Pulang); `GET/POST /api/attendance` |
| Staff lihat jadwal & tugas | ✅ | Jadwal Saya, Tugas Saya |
| Staff lihat detail kendaraan/paket/jadwal/alamat | ✅ | Detail tugas/booking |
| Staff lihat perubahan jadwal & progres | ✅ | Badge "Berubah" + status |
| Perubahan jadwal & data operasional hanya owner | ✅ | Menu & route khusus owner |

## 4. Modul Booking dan Penjadwalan

### A. Alur booking

| Langkah RG | Status | Bukti |
| :--- | :--: | :--- |
| 1–3. Pelanggan menghubungi, owner beri info paket/harga | ➖ | proses di luar aplikasi (WA/medsos) |
| 4. **Pelanggan mengisi formulir booking** | ✅ | Tautan publik sekali pakai (`/booking/publik`, `PublicBooking.jsx`, `BookingLinkController`, antrean `BookingQueueController`) |
| 5. Data booking masuk database | ✅ | `POST /api/bookings` |
| 6. Owner konfirmasi, tentukan jadwal/lokasi/staff | ✅ | Booking Baru |
| 7. Jadwal tersimpan di aplikasi (+ kirim ke Google Calendar) | 🟡 | tersimpan ✅; kirim ke GCal ❌ (§5) |
| 8. Staff lihat jadwal & detail | ✅ | Portal staf |

### B. Data booking yang wajib disimpan

| Field | Status | Bukti |
| :--- | :--: | :--- |
| ID booking | ✅ | `Booking.id` |
| Nama pelanggan | ✅ | `customerName` |
| Nomor WhatsApp | ✅ | `customerPhone` |
| Alamat lengkap | ✅ | `Customer.address` + `homeServiceAddress` |
| Pin / tautan Google Maps | 🟡 | dibuat otomatis dari alamat (util `getGoogleMapsUrl`), tidak disimpan sebagai field khusus |
| Jenis & ukuran kendaraan | ✅ | `vehicleBrand/Model/Size` |
| Paket / treatment | ✅ | `packageName` |
| Tanggal & jam mulai | ✅ | `bookingDate`, `startTime` |
| Estimasi durasi | ✅ | `estimatedDurationHours` |
| Total harga | ✅ | `finalPrice` |
| Jenis layanan (HS/Workshop) | ✅ | `location` |
| Staff ditugaskan | ✅ | `assignedStaff[]` |
| Status booking | ✅ | `status` |
| Status pekerjaan | ✅ | `status` (alur PENDING→…→DONE) |
| **Status pembayaran** | 🟡 | hanya boolean `isPaid` (turunan Cash In); belum ada DP/lunas/refund |
| Catatan khusus | ✅ | `notes` |
| **Histori perubahan jadwal** | 🟡 | reschedule dicatat di `notes` (bukan entitas riwayat terpisah) |
| 1 pelanggan > 1 kendaraan (entitas terpisah) | ✅ | `Customer` ⟷ `Vehicle` (one-to-many) |

### C. Aturan penjadwalan

| Butir RG | Status | Bukti |
| :--- | :--: | :--- |
| Prinsip **FIFO** | ❌ | urutan booking mengikuti `bookingDate DESC, startTime ASC`; belum FIFO first-in |
| Pertimbangkan ketersediaan staff/durasi/lokasi | ✅ | Deteksi bentrok aktif di frontend **dan** backend (`BookingService.validateStaffScheduleConflict`, HTTP 409) |
| Hanya owner ubah jadwal | ✅ | RBAC menu/route + anti-BFLA/BOLA (`SecurityConfig.java`) |
| Perubahan jadwal tersampaikan ke staff | ✅ | Badge perubahan di portal staf |
| **Deteksi potensi bentrok jadwal** | ✅ (➕) | Diterapkan di **frontend** Booking Baru dan **backend** (`validateStaffScheduleConflict` HTTP 409) |

## 5. Integrasi Google Calendar

| Butir RG | Status | Bukti |
| :--- | :--: | :--- |
| Sinkron jadwal ke Google Calendar staff | ❌ | belum ada |
| Reminder 30 menit | ❌ | belum ada |
| Perubahan jadwal tercermin di kalender staff | ❌ | belum ada |
| **Kalender internal** (fallback yang disyaratkan RG) | ✅ | Halaman Kalender (owner) + Jadwal Saya (staf) |

## 6. Database Pelanggan dan Histori Treatment

| Butir RG | Status | Bukti |
| :--- | :--: | :--- |
| Nama / WA / alamat | ✅ | `Customer` |
| Data kendaraan dimiliki | ✅ | `Vehicle` |
| Histori treatment per kendaraan | ✅ | Riwayat booking per kendaraan |
| Tanggal treatment | ✅ | `bookingDate` |
| Jenis treatment & paket | ✅ | `packageName`, `categoryName` |
| Harga treatment | ✅ | `finalPrice` |
| Informasi garansi | ✅ | `warrantyDuration`, `warrantyDescription` |
| Jadwal maintenance berikutnya | ✅ | `MaintenanceReminder.dueDate` |
| Catatan / complaint | 🟡 | catatan booking ✅; **complaint log khusus** ❌ |
| Garansi & interval maintenance berbeda per treatment | ✅ | field per paket |
| Aturan reminder **6 bulanan** | 🟡 | memakai interval per paket (mis. 180 hari); aturan 6 bulan masih perlu konfirmasi |

## 7. Pricelist dan Data Vendor

### Harga coating (hasil cek `DatabaseSeeder.java`)

| Paket | RG (S/M/L/XL) | Ter-seed | Status |
| :--- | :--- | :--- | :--: |
| Coating **Essential** | 2.000 / 2.300 / 2.600 / 3.000 rb | 2.000 / 2.300 / 2.600 / 3.000 rb | ✅ |
| Coating **Plus** | 3.000 / 3.300 / 3.600 / 4.000 rb | 3.000 / 3.300 / 3.600 / 4.000 rb | ✅ |
| Coating **Prestige** | 4.500 / 4.900 / 5.400 / 6.000 rb | 4.500 / 4.900 / 5.400 / 6.000 rb (`DatabaseSeeder.java`) | ✅ |

### Modul pricelist

| Butir RG | Status | Bukti |
| :--- | :--: | :--- |
| Tambah paket | ✅ | `POST /api/services/packages` |
| Ubah paket | ✅ | `PUT /api/services/packages/{id}` |
| **Nonaktifkan paket** | ❌ | belum ada (tidak ada toggle aktif/nonaktif paket) |
| Atur harga per tier & ukuran | ✅ | `PUT /api/services/packages/{id}/prices` |
| Ubah deskripsi & detail treatment | ✅ | `PUT` paket |
| **Simpan harga vendor & harga jual** | ❌ | belum ada entitas harga modal/vendor |
| Simpan garansi & maintenance | ✅ | field paket |
| Update data tanpa ubah kode | ✅ | semua lewat API/halaman |
| Validasi harga Prestige (Rp4.0 jt vs 4.5 jt) | 🟡 | tercatat sebagai pertanyaan owner (ASK FURTHER #2) |

## 8. Staff, Komisi, dan Uang Jalan

| Butir RG | Status | Bukti |
| :--- | :--: | :--- |
| Komisi detailing & coating 5% | ✅ | `commission_rate` (default 0.05), bisa diubah owner |
| **Skema komisi cuci mobil / PPF / kaca film** | ❌ | belum ada skema per jenis layanan |
| Uang jalan 10 km gratis + Rp7.000/km | ✅ | `free_km`, `travel_rate_per_km` |
| **Staff menerima gaji bulanan** | ❌ | hanya payout per pekerjaan (upah dasar), belum entitas gaji |
| Rekap komisi **mingguan** | ✅ (➕) | Tab Komisi → mode Mingguan |
| Cash flow bulanan | ✅ | Laporan Keuangan bulanan |
| Memisahkan komisi / gaji / operasional | 🟡 | komisi & operasional ✅; gaji bulanan terpisah ❌ |

## 9. Inventory dan Stock Opname

| Butir RG | Status |
| :--- | :--: |
| Data item & kategori | ❌ |
| Satuan & jumlah stok | ❌ |
| Stok masuk/keluar | ❌ |
| Pencatatan stock opname | ❌ |
| Histori perubahan stok | ❌ |
| Pengelolaan oleh owner | ❌ |

> Belum ada tabel/endpoint/menu sama sekali. Detail kebutuhan ada di `docs/PERMINTAAN-BACKEND.md` §6.

## 10. Cash In/Out dan Laporan Keuangan

| Butir RG | Status | Bukti |
| :--- | :--: | :--- |
| Pencatatan cash in & cash out | ✅ | `cash_transactions`, `GET /api/finance/transactions`, `POST /api/finance/expenses` |
| Transaksi terkait booking | ✅ | Cash In otomatis saat status `DONE` |
| Rekap pemasukan & pengeluaran | ✅ | Ringkasan Keuangan |
| Rekap komisi mingguan | ✅ (➕) | Tab Komisi (Mingguan) |
| Laporan cash flow bulanan | ✅ | `GET /api/finance/report/{year}/{month}` |
| Pencatatan pengeluaran **vendor** & operasional | 🟡 | cash out ada; kategori "vendor" belum eksplisit |
| Langkah: owner tinjau & konfirmasi transaksi | 🟡 | pencatatan Cash In masih otomatis, belum ada langkah konfirmasi owner |
| **Status pekerjaan ≠ status pembayaran** | 🟡 | dipisah secara konsep, tapi status pembayaran masih boolean `isPaid` |
| DP / pelunasan / refund | ❌ | belum dimodelkan |

## 11. Reminder Maintenance Pelanggan

| Butir RG | Status | Bukti |
| :--- | :--: | :--- |
| Simpan tanggal treatment & jadwal maintenance | ✅ | `maintenance_reminders` |
| Tentukan jadwal reminder per jenis treatment | ✅ | interval per paket |
| Tampilkan pelanggan mendekati maintenance | ✅ | Halaman Reminder |
| Siapkan pesan reminder | ✅ | tombol "Siapkan WhatsApp" |
| Opsi review owner sebelum dikirim | ✅ | status PENDING → CONTACTED/BOOKED/DISMISSED |
| **Kirim otomatis** | ❌ | belum (perlu kanal/API) |
| Validasi kanal WhatsApp | ❌ | masih manual (link) |

## 12. AI Chatbot dan Formulir Booking

| Butir RG | Status | Bukti |
| :--- | :--: | :--- |
| AI asisten / RAG menjawab aturan operasional, KPI, & peringatan | 🟡 | Aktif di FastAPI (`POST /v1/rag/ask`, `app/rag.py`, 12/12 uji penolakan out-of-context); belum terhubung ke UI chat web |
| Formulir booking publik (diisi pelanggan) | ✅ | `/booking/publik` (`PublicBooking.jsx`, token sekali pakai `BookingLinkController`) |
| Owner review hasil formulir publik | ✅ | Antrean konfirmasi (`BookingQueueController`, `POST /api/booking-requests/{id}/confirm`) |

## 13. Prioritas Implementasi (status saat ini)

**Prioritas 0 — Operasional inti**

| Item | Status |
| :--- | :--: |
| Login & hak akses | ✅ |
| Database pelanggan & kendaraan | ✅ |
| Booking & penjadwalan | ✅ |
| Pricelist & detail treatment | ✅ (Essential, Plus, Prestige ter-seed) |
| Penugasan staff | ✅ |
| Kalender internal | ✅ |

**Prioritas 1 — Pengelolaan operasional**

| Item | Status |
| :--- | :--: |
| Absensi & progres staff | ✅ |
| Histori treatment | ✅ |
| Reminder maintenance | ✅ |
| Cash in/out & rekap komisi | ✅ |
| **Inventory & stock opname** | ❌ |
| Laporan bulanan | ✅ |

**Prioritas 2 — Otomatisasi tambahan**

| Item | Status |
| :--- | :--: |
| Integrasi Google Calendar API | ❌ |
| Reminder pelanggan otomatis | ❌ |
| AI chatbot & formulir booking otomatis | 🟡 (form publik ✅; RAG baru di FastAPI) |
| Complaint log | ❌ |

## 14 & 15. Daftar Pertanyaan

✅ Seluruh pertanyaan (owner & tim) sudah ditampilkan di aplikasi: **Pengaturan → Konfirmasi
Requirement (ASK FURTHER)**, 9 butir sesuai daftar RG.

---

## ➕ Penambahan di Luar RG (nilai tambah yang dibangun)

| Fitur | Keterangan |
| :--- | :--- |
| Modul **Prakiraan & Proyeksi Keuangan** | AI forecast (endpoint `POST /api/ai/forecast/auto`), regresi linear internal, pipeline maintenance 30/60/90 hari, log akurasi. Di luar RG. |
| **Export PDF & Excel** | Absensi & rekap staf, Ringkasan/Transaksi/Komisi keuangan, Daftar Booking, Pelanggan, Reminder. Di luar RG. |
| **Pagination** daftar booking | Memotong tabel per halaman (10/25/50) agar tidak berat. Permintaan client. |
| **Konfigurasi Sistem** | Owner ubah upah dasar, komisi %, tarif uang jalan, radius gratis tanpa ubah kode (mendukung RG §7C/§8). |
| **Komisi per staf (custom)** | Selain default global, bisa dikustom per staf. |
| **Responsif** HP/tablet/laptop/desktop | Sidebar drawer di HP, tabel scroll, kalender min-width. |
| **Lihat/sembunyikan password** | Di Login & form staf. |
| **Badge Lunas / Belum Lunas** | Memanfaatkan `isPaid` (fondasi status pembayaran). |
| **Deteksi bentrok jadwal (frontend & backend)** | Memenuhi RG §4C di klien dan server (`BookingService.validateStaffScheduleConflict` HTTP 409). |
| **Tautan Booking Publik & Antrean Konfirmasi** | Link sekali pakai 30 menit (`BookingLinkController`, `BookingQueueController`, `PublicBooking.jsx`). |
| **Open Pool Klaim Tugas Staf** | Staf dapat mengambil pekerjaan belum tertugaskan (`GET /api/bookings/open`, `POST /api/bookings/{id}/claim`). |
| **Normalisasi Nomor HP & Proteksi Hapus DONE** | Anti-duplikat pelanggan (`PhoneNormalizer.java`) serta larangan hapus booking selesai (`PR #24`). |

---

## Daftar "Belum Dikerjakan" (ringkas, untuk backlog)

1. **Inventory & Stock Opname** (§9) — di luar cakupan MVP Use Case & Project Plan.
2. **Harga vendor / harga jual** (§7C).
3. **Nonaktifkan paket** (§7C).
4. **Skema komisi per jenis layanan** (cuci mobil/PPF/kaca film) (§8).
5. **Gaji bulanan** terpisah dari komisi (§8).
6. **Status pembayaran** DP/lunas/refund (§4B, §10).
7. **FIFO** penjadwalan nyata (§4C).
8. **Histori perubahan jadwal** sebagai entitas (§4B).
9. **Google Calendar API** (§5).
10. **Reminder/WhatsApp otomatis** (§11).
11. **Koneksi UI chat RAG ke web** (§12 — endpoint `POST /v1/rag/ask` sudah aktif di FastAPI).
12. **Complaint log** (§13 P2).
13. **Pemisahan 2 akun owner** (Mas Jovanca & Mas Deandre) (§1, §3).

Detail teknis backend untuk item di atas ada di `docs/PERMINTAAN-BACKEND.md`.
