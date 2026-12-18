# Permintaan Backend — GLAZ.ID

> Dokumen ini **hanya berisi tugas atau backlog yang BELUM dikerjakan backend** per **17 Des 2026 (pasca PR #24)**.
> Item yang sudah selesai di `main` (link booking publik + kolom `package_id`, antrean `booking-requests`, open pool + perbaikan lock `FOR UPDATE` di `BookingRepository.findByIdForUpdate`, normalisasi nomor telepon `PhoneNormalizer`, proteksi hapus booking `DONE`, seed paket **Coating Prestige**, validasi bentrok jadwal sisi server `HTTP 409`, pagination booking, soft-delete staff, absensi `from/to`, dan RBAC anti-BOLA/BFLA) telah dihapus dari daftar belum dikerjakan.

---

## 🔴 Prioritas Tinggi (Bug Kecil Tersisa)

<<<<<<< HEAD
### 1. ~~Fallback `travelAllowance` untuk input `travelFee` manual tanpa `distanceKm`~~ ✅ Selesai
=======
### 1. ~~Fallback travelAllowance untuk input travelFee manual tanpa distanceKm~~ ✅ Selesai
>>>>>>> 521066e130a0eab1c9fd4e5e3410d5bb93d4bccb
- **Lokasi:** `backend/src/main/java/com/glazid/service/BookingService.java` (`freezeTechnicianPayouts`)
- **Masalah:** Sebelumnya `travelAllowance` teknisi selalu dihitung ulang hanya dari `appSettingService.calculateTravelFee(booking.getDistanceKm())`. Jika Owner mengisi nominal `travelFee` secara manual tanpa mengisi `distanceKm`, pelanggan tetap ditagih dan preview frontend menampilkan uang jalan tersebut, tetapi snapshot `booking_staff.travel_allowance` tersimpan `Rp0`.
- **Perbaikan:** Untuk booking `HOME_SERVICE`, `freezeTechnicianPayouts` kini memprioritaskan `booking.getTravelFee()` bila `> 0`, lalu jatuh ke `appSettingService.calculateTravelFee(booking.getDistanceKm())` sebagai *fallback*.

---

## 🟡 Backlog Opsional (Di Luar MVP / Project Plan Inti)

### 2. Inventory & Stock Opname (Opsional — di luar MVP Use Case & Project Plan)
Belum ada tabel/endpoint.
- **Aksi (bila dilanjutkan pasca-capstone):** tabel `inventory_items` + `inventory_movements`, endpoint CRUD & pencatatan pemakaian per booking, khusus OWNER (referensi RG §9).

### 3. Status Pembayaran Bertingkat (DP / Lunas / Refund)
Saat ini memakai boolean `isPaid` (turunan ada/tidaknya `CASH_IN`).
- **Aksi:** tambah `payment_status` + `paid_amount` (DP, pelunasan, refund) sesuai RG §4B & §10.

### 4. FIFO penjadwalan ketat & histori perubahan jadwal terpisah
- **FIFO:** urutan daftar booking saat ini memakai tanggal terbaru (`bookingDate DESC, startTime ASC`), belum antrean *first-in* ketat (RG §4C).
- **Histori perubahan jadwal:** reschedule masih dicatat di kolom `notes`, belum tabel riwayat terpisah.

### 5. Gaji bulanan terpisah dari komisi & harga vendor / harga modal
- **Aksi:** entitas `payroll` / slip gaji bulanan terpisah dari komisi per pekerjaan (RG §8) dan kolom harga modal/vendor per paket (RG §7C).

---

## ⚪ Prioritas Rendah (Pengembangan Lanjutan)

- **Jembatan Backend-to-AI untuk endpoint RAG** (`POST /api/ai/rag/ask` → FastAPI `POST /v1/rag/ask`, saat ini RAG baru aktif di microservice FastAPI).
- **Google Calendar API** — OAuth + sinkronisasi event (RG §5).
- **Reminder / WhatsApp otomatis** — kirim otomatis via WhatsApp Cloud API (sekarang menyiapkan link pesan manual) (RG §11).
- **Complaint log** — tabel + endpoint keluhan pelanggan (RG §13 P2).
- **Pemisahan 2 akun Owner** (Mas Jovanca & Mas Deandre) — pembeda audit per owner (RG §1, §3).
- **`invoice_number` + kirim otomatis invoice** — opsional; nomor resmi & pengiriman email/WhatsApp.
- **Endpoint health publik** (opsional) — mis. `GET /api/public/health` yang mengecek koneksi DB, untuk
  indikator **Sistem Aktif** di halaman Login. Saat ini frontend memakai *probe* ke endpoint publik yang ada.

---

## Referensi
- Requirement Gathering: `docs/REQUIREMENT-GATHERING.md`
- Analisis RG vs implementasi: `docs/ANALISIS-RG-vs-IMPLEMENTASI.md`
