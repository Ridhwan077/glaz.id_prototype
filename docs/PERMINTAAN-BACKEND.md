# Permintaan Backend — GLAZ.ID

> Dokumen ini **hanya berisi tugas yang BELUM dikerjakan backend**. Item yang sudah selesai
> (link booking publik, antrean `booking-requests`, open pool + klaim, pagination booking, hapus staff,
> absensi `from/to`, edit booking, pembatasan role, dll.) sudah dihapus agar daftar tetap jelas.
>
> Terakhir diperbarui: 17 Des 2026.

---

## 🔴 Prioritas Tinggi

### 1. BUG — Klaim tugas staff gagal (`POST /api/bookings/{id}/claim`)
Saat staff menekan "Ambil Tugas", backend melempar error JDBC/MySQL pada query penguncian:
```
JDBC exception ... You have an error in your SQL syntax ...
FROM bookings b1_0 WHERE b1_0.id=? FOR UPDATE
```
Asal: `bookingRepository.findByIdForUpdate` (`@Lock(PESSIMISTIC_WRITE)`) di `BookingService.claimBooking`.
- Catatan uji: di MariaDB 10.4 lokal, `... FOR UPDATE` (termasuk daftar kolom penuh + prepared statement
  dengan `?`) **berjalan normal** — jadi kemungkinan soal cara Hibernate/dialect men-generate lock.
- **Aksi:** cek stack trace + SQL hasil generate; cek dialect (mis. `MariaDBDialect`), lalu perbaiki
  query/locking agar klaim berhasil.

### 2. Normalisasi nomor telepon & pencocokan pelanggan (anti-duplikat)
Saat ini pelanggan dicocokkan hanya dengan `phone.trim()` → penulisan berbeda (spasi, `-`, `+62` vs `0`)
membuat **pelanggan duplikat**.
- **Aksi:**
  - Normalisasi nomor: buang **spasi & `-`**, samakan prefiks **`+62` / `0`**.
  - `confirmQueueItem` & `createCustomer`: cari berdasar nomor **sudah dinormalisasi**; jika ada → pakai
    yang itu (jangan buat baru).
  - **Nama boleh sama** (bukan kunci); kunci = nomor telepon.
  - **Alamat tetap per booking** (`home_service_address`), tidak menimpa alamat pelanggan.
  - (Opsional) skrip pembersihan data ganda lama.

### 3. Inventory & Stock Opname
Belum ada tabel/endpoint.
- **Aksi:** tabel `inventory_items` + `inventory_movements` (+ stok masuk/keluar, stock opname, histori),
  endpoint CRUD & pencatatan pemakaian per booking, khusus OWNER.
- Referensi kebutuhan: `docs/REQUIREMENT-GATHERING.md` §9.

### 4. Status Pembayaran Bertingkat (DP / Lunas / Refund)
Saat ini hanya boolean `isPaid` (turunan ada/tidaknya Cash In). Status pekerjaan sudah dipisah dari
status pembayaran, tapi pembayaran belum bertingkat.
- **Aksi:** tambah `payment_status` + `paid_amount` (DP, pelunasan, refund), dan dokumentasi alurnya.
- Referensi: RG §4B, §10.

---

## 🟡 Prioritas Sedang

### 5. Kolom `package_id` di skema `booking_requests`
Kode sudah menyimpan paket antrean (`BookingRequestQueue.servicePackage`, `BookingQueueItemDto.packageId`),
tetapi **fresh import DB** berpotensi error *"Unknown column 'package_id'"* bila kolom belum ada.
- **Aksi:** pastikan kolom **`package_id`** ada di skema `booking_requests` (dump/migration/DDL).
  *(Di DB lokal sudah ditambahkan manual.)*

### 6. Seed Paket Prestige
RG menyebut 3 tier coating (Essential, Plus, Prestige); yang ter-seed baru Essential & Plus.
- **Aksi:** seed baris **Prestige** di `service_packages` + `package_prices`
  (RG §7: S 4.500.000 / M 4.900.000 / L 5.400.000 / XL 6.000.000). Konfirmasi juga selisih contoh
  booking Rp4.000.000 vs pricelist Rp4.500.000.

### 7. Validasi bentrok jadwal di server
Frontend sudah memperingatkan bentrok (client-side), tapi belum ada validasi di backend.
- **Aksi:** tolak/peringatkan di `POST /api/bookings` bila staf bentrok (anti dilewati via API langsung).

### 8. FIFO penjadwalan + histori perubahan jadwal
- **FIFO:** saat ini urutan booking mengikuti tanggal, bukan *first-in* (sesuai RG §4C).
- **Histori perubahan jadwal:** saat ini reschedule hanya ditulis di `notes`, belum entitas riwayat.

### 9. Gaji bulanan dipisah dari komisi
- **Aksi:** entitas `payroll` / slip gaji bulanan terpisah dari komisi per pekerjaan (RG §8).

### 10. Harga vendor / harga jual
- **Aksi:** tabel harga modal (vendor) & harga jual per item/layanan (RG §7C).

---

## ⚪ Prioritas Rendah (lanjutan)

- **Google Calendar API** — OAuth + sinkronisasi event (RG §5).
- **Reminder / WhatsApp otomatis** — kirim otomatis (sekarang masih menyiapkan link manual) (RG §11).
- **AI Chatbot** — menjawab paket/harga (RG §12).
- **Complaint log** — tabel + endpoint keluhan pelanggan (RG §13 P2).
- **Pemisahan 2 akun Owner** (Mas Jovanca & Mas Deandre) — pembeda owner (RG §1, §3).
- **`invoice_number` + kirim otomatis invoice** — opsional; nomor resmi & pengiriman email/WhatsApp.

---

## Referensi
- Requirement Gathering: `docs/REQUIREMENT-GATHERING.md`
- Analisis RG vs implementasi: `docs/ANALISIS-RG-vs-IMPLEMENTASI.md`
