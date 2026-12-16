# Permintaan Backend — GLAZ.ID (dari sisi Frontend)

Dokumen ini berisi hal-hal yang **belum bisa diselesaikan penuh dari sisi frontend**, sehingga
butuh dukungan backend. Ditulis dengan bahasa awam agar mudah dibaca, dengan detail teknis di
masing-masing bagian.

Status saat ini: **semua yang bisa dikerjakan di frontend sudah jalan**; item di bawah ini adalah
penyempurnaan agar fitur menjadi lebih benar/cepat.

---

## 1. Hapus Staf (permanen)

### Kenapa
Owner ingin bisa **menambah, mengubah, dan menghapus** data staf (CRUD penuh).
Saat ini backend hanya menyediakan:
- `GET /api/staff`
- `POST /api/staff`
- `PUT /api/staff/{id}`

**Belum ada endpoint hapus.** Akibatnya, tombol hapus di frontend sementara dibuat sebagai
**"Nonaktifkan"** (mengubah `isActive = false` lewat `PUT /api/staff/{id}`), sehingga staf tidak
bisa login lagi tetapi datanya tetap ada. Ini disengaja agar riwayat pekerjaan & absensi tidak hilang.

### Yang diminta
Tambahkan endpoint:

```
DELETE /api/staff/{id}
```

**Perilaku yang disarankan:**
- **Hanya boleh diakses role OWNER** (lihat bagian 5).
- Karena staf berelasi ke riwayat booking (`booking_staff`) dan absensi (`staff_attendance`),
  sebaiknya **soft delete (nonaktifkan)**, bukan penghapusan permanen baris. Kalau memang harus
  hapus permanen, pastikan relasi ditangani (mis. set NULL / cascade terkontrol) supaya tidak
  merusak riwayat.
- Balasan sukses: `204 No Content` (seperti `DELETE /api/bookings/{id}` yang sudah ada).
- Balasan gagal: `404` bila staf tidak ditemukan; `400` bila tidak boleh dihapus (mis. masih punya
  tugas aktif).

### Setelah endpoint siap
`staffAPI.delete(id)` **sudah disiapkan** di `src/services/api.js`. Yang tinggal: mengubah tombol
"Nonaktifkan" menjadi "Hapus" yang memanggil endpoint ini (atau menambah tombol "Hapus" terpisah di
samping "Nonaktifkan"). **Tidak ada perubahan lain** yang dibutuhkan.

---

## 2. Pagination Daftar Booking

### Kenapa
`GET /api/bookings` mengembalikan **seluruh data sekaligus** (`List<BookingDto>`).
Ketika data booking sudah banyak, browser jadi lambat/berat ("buffer") dan halaman jadi scroll
sangat panjang.

### Yang diminta (opsional tapi disarankan)
Dukung parameter pagination pada `GET /api/bookings`, misalnya:

```
GET /api/bookings?page=0&size=10&search=...&status=...&date=...&staffId=...
```

**Bentuk balasan yang diusulkan** (mengikuti gaya Spring `Page`):

```json
{
  "content": [ { ...BookingDto... } ],
  "page": 0,
  "size": 10,
  "totalElements": 128,
  "totalPages": 13
}
```

**Catatan kompatibilitas:** mohon sediakan cara agar klien lama yang mengharapkan **array** tetap
berjalan (mis. endpoint/flat baru, atau parameter `?paginated=true`). Frontend saat ini masih
mengandalkan bentuk array.

### Status sekarang
Frontend sudah memakai **pagination (dipotong per halaman: 10/25/50 baris)** supaya tampilan tidak
kepanjangan. Namun **pengambilan data masih sekaligus**; pagination sejati di backend akan
mempercepat pemuatan saat data sudah besar.

### Setelah endpoint siap
`bookingAPI.getAll(params)` di frontend cukup menerima struktur `{ content, totalElements, ... }`;
komponen daftar booking tinggal membaca `totalElements` untuk jumlah halaman.

---

## 3. Rekap Absensi Lebih Efisien (pengembangan)

### Kenapa
Halaman **Absensi & Rekap** (menu Staf, owner) menampilkan rekap kehadiran per staf untuk
30 hari terakhir. Saat ini frontend memanggil `GET /api/attendance?staffId=...` **satu kali per
staf** (mis. 8 staf = 8 request).

Endpoint yang sudah ada:
- `GET /api/attendance?date=...` → absensi 1 hari (semua staf)
- `GET /api/attendance?staffId=...` → seluruh riwayat 1 staf

### Yang diminta (opsional)
Tambah rentang tanggal + opsi semua staf dalam satu request:

```
GET /api/attendance?from=2026-11-16&to=2026-12-15
```

sehingga frontend bisa mengambil semua data sekaligus.

---

## 4. (Catatan) Filter Absensi Default
`GET /api/attendance` tanpa parameter mengembalikan **hari ini**. Frontend sudah memakai parameter
`date`, jadi tidak ada permintaan khusus di sini — hanya dicatat agar tidak berubah perilaku.

---

## 5. Hak Akses Role (penting)

Saat ini `SecurityConfig` mengizinkan **semua user yang login** (`/api/**` → `authenticated()`,
tanpa pembatasan role). Artinya **staf pun bisa memanggil endpoint owner** (mis. `PUT /api/settings`,
`DELETE` manajemen staf, dsb.).

**Saran:** batasi endpoint administratif hanya untuk role `OWNER`, misalnya:

```java
.requestMatchers(HttpMethod.DELETE, "/api/staff/**").hasRole("OWNER")
.requestMatchers("/api/settings/**").hasRole("OWNER")
// dst.
```

Ini penting terutama sebelum endpoint hapus staff (poin 1) ditambahkan, agar tidak bisa dipakai staf.

---

## 6. Fitur yang Belum Ada di Backend Sama Sekali

Hasil cek backend & skema DB: tabel yang ada hanya `users, staff, customers, vehicles,
service_categories, service_packages, package_prices, bookings, booking_staff, cash_transactions,
app_settings, maintenance_reminders, staff_attendance, forecast_logs`.

Artinya fitur di bawah **belum punya tabel maupun endpoint** — perlu entitas baru dulu sebelum
frontend bisa dibangun. Ini yang perlu dikerjakan backend developer.

| Fitur | Kondisi backend | Yang dibutuhkan |
|---|---|---|
| **Inventory & Stock Opname** | ❌ tidak ada | tabel `inventory_items` + `inventory_movements` + endpoint CRUD & pemakaian per booking |
| **Status pembayaran (DP / Lunas / Refund)** | 🟡 hanya boolean `isPaid` | field `payment_status` + `paid_amount` (DP, refund) |
| **Gaji bulanan (di luar komisi)** | ❌ tidak ada | tabel `payroll` / slip gaji bulanan |
| **Deteksi bentrok jadwal** | ❌ tidak ada | validasi pada `POST /api/bookings` (frontend sudah client-side) |
| **Paket Prestige** | 🟡 tergantung data | pastikan baris Prestige di-seed di `service_packages` + `package_prices` |
| **2 akun Owner (Mas Jovanca & Mas Deandre)** | ❌ tidak ada | pembeda owner (mis. `owner_id`) |
| **Complaint log** | ❌ tidak ada | tabel + endpoint keluhan pelanggan |
| **Harga vendor / harga jual** | ❌ tidak ada | tabel harga modal & harga jual |
| **Google Calendar API** | ❌ tidak ada | OAuth + sinkronisasi event |
| **WhatsApp otomatis** | 🟡 manual (link) | integrasi penyedia pesan/API |
| **AI chatbot + form booking publik** | ❌ tidak ada | endpoint booking tanpa login + endpoint chatbot |

Catatan: untuk **deteksi bentrok jadwal**, frontend sudah menolak secara visual (memperingatkan
owner). Validasi di backend tetap disarankan supaya tidak bisa dilewati lewat API langsung.

---

## 7. Penambahan Baru (Des 2026)

Tiga permintaan baru dari klien. Diringkas: **apa yang bisa langsung dikerjakan frontend** vs
**apa yang wajib dari backend**.

### 7.1 Invoice PDF per Booking (setelah booking selesai)

| Aspek | Status | Catatan |
|---|---|---|
| Membuat & mengunduh invoice PDF dari data booking | ✅ **Bisa di frontend sekarang** | memakai `jspdf` yang sudah terpasang; data sudah lengkap di `BookingDto` |
| Tombol "Unduh Invoice" + tautan kirim ke pelanggan (WhatsApp) | ✅ **Bisa di frontend** | pakai `wa.me`/Web Share untuk mengirim file/tautan |
| **Nomor invoice resmi & berurutan** (mis. `INV/2026/0001`) | ❌ butuh backend | tambahkan field/sequence di `bookings` (mis. `invoice_number`) |
| **Kirim otomatis** ke email/WhatsApp pelanggan | ❌ butuh backend | integrasi penyedia email/pesan |

**Minimal dari backend (opsional):** field `invoice_number` bila ingin nomor resmi. Tanpa itu,
frontend tetap bisa menerbitkan invoice dengan nomor turunan (mis. `INV-<idBooking>-<tanggal>`).

### 7.2 Staff Mengambil Pekerjaan Sendiri (open pool / siapa cepat)

Saat owner **tidak** menugaskan staff, pekerjaan harus muncul di semua akun staff dan siapa pun
bisa **mengambilnya lebih dulu**.

| Aspek | Status | Catatan |
|---|---|---|
| Daftar pekerjaan **belum ditugaskan** untuk staff | ❌ butuh backend | sekarang staff hanya melihat tugas yang sudah ditugaskan |
| Endpoint **ambil pekerjaan** oleh staff | ❌ butuh backend | mis. `POST /api/bookings/{id}/claim` (role STAFF) |
| Pencegahan **dobel-ambil** (dua staff klik bersamaan) | ❌ butuh backend | harus atomik/locking; yang berhasil lebih dulu menang |
| UI "Pekerjaan Tersedia" + tombol "Ambil" | 🟡 menunggu endpoint | bisa disiapkan frontend setelah endpoint ada |

**Yang diminta dari backend:**
- `POST /api/bookings/{id}/claim` → menugaskan staff yang login ke booking tersebut (hanya bila
  belum ada staff), atomik, balas sukses/gagal bila sudah diambil orang lain.
- Endpoint untuk staff melihat **open pool**, mis. `GET /api/bookings/open` **atau** tambah filter
  `unassigned=true` pada `GET /api/bookings` (khusus staff).
- (Opsional) catat siapa & kapan mengambil (timestamp).

### 7.3 Form Booking Publik (link dikirim ke pelanggan)

Pelanggan membuka **link** lalu mengisi form booking sendiri; hasilnya muncul di dashboard owner
untuk dilengkapi (jarak & penugasan staff). **Token & session diurus backend.**

| Aspek | Status | Catatan |
|---|---|---|
| **Halaman/UI form publik** | ✅ **Bisa di frontend sekarang** | route di luar login (mis. `/booking/publik?token=...`), UI meniru form booking versi pelanggan |
| Tampil di dashboard owner sebagai booking **PENDING** | ✅ sebagian sudah ada | booking PENDING sudah tampil; tinggal diberi penanda "dari form publik" |
| **Endpoint publik (tanpa login)** untuk menerima form | ❌ butuh backend | mis. `POST /api/public/bookings` |
| **Pembuatan link bertoken** per pelanggan | ❌ butuh backend | mis. `POST /api/bookings/invite` yang menghasilkan token |
| Validasi token (kedaluwarsa / sekali pakai) | ❌ butuh backend | |
| Keamanan endpoint publik (rate limit, cegah spam) | ❌ butuh backend | |

**Yang diminta dari backend:**
- `POST /api/public/bookings` (tanpa autentikasi) untuk menerima pengisian pelanggan.
- `POST /api/bookings/invite` (owner) untuk membuat **link + token** yang dikirim ke pelanggan.
- Validasi token; simpan sebagai booking **PENDING** agar muncul di dashboard owner.
- Pembatasan laju (rate limiting) & validasi input untuk endpoint publik.

---

## Ringkasan Aksi Backend

| # | Prioritas | Aksi | Dampak di Frontend |
|---|---|---|---|
| 1 | Tinggi | `DELETE /api/staff/{id}` (+ role OWNER) | Tombol "Hapus" bisa permanen |
| 2 | Sedang | Pagination `GET /api/bookings` | Pemuatan data booking lebih ringan |
| 3 | Rendah | `GET /api/attendance?from&to` (semua staf) | Rekap absensi cukup 1 request |
| 4 | Tinggi | Batasi endpoint admin ke role OWNER | Keamanan |
| 5 | Tinggi | Inventory + stock opname (entitas baru) | Menu Inventory bisa dibangun |
| 6 | Sedang | Status pembayaran bertingkat (DP/lunas/refund) | Badge & filter pembayaran |
| 7 | Sedang | Validasi bentrok jadwal di `POST /api/bookings` | Anti dobel-booking staf |
| 8 | Sedang | Seed Paket Prestige | Pricelist lengkap |
| 9 | Rendah | Complaint log, harga vendor, GCal, WhatsApp, chatbot | Fitur lanjutan |
| 10 | Tinggi | `POST /api/bookings/{id}/claim` + listing open pool (staff) | Staff bisa ambil pekerjaan sendiri |
| 11 | Tinggi | `POST /api/public/bookings` + `POST /api/bookings/invite` (token) | Form booking publik untuk pelanggan |
| 12 | Rendah | `invoice_number` (opsional) & kirim otomatis invoice | Nomor invoice resmi + kirim otomatis |
| 13 | Tinggi | Simpan `package_id` pada antrean + ekspos di `BookingQueueItemDto` | Paket pilihan customer tampil & otomatis terisi |

Poin **10** (open pool + claim) dan **11** (link + submit publik) **sudah selesai** di backend.
Yang paling menahan saat ini: **poin 13** (paket antrean) dan **poin 5** (inventory).

---

## 8. Status Terkini (Des 2026)

**Sudah disediakan backend** (tidak perlu dikerjakan lagi):
- `DELETE /api/staff/{id}` (hapus staff permanen).
- Pagination booking: `GET /api/bookings?paginated=true&page=&size=`.
- Link booking publik: `POST /api/booking-links`, `GET /api/booking-links/active`.
- Katalog & validasi link publik: `GET /api/public/booking-links/{token}` (mengembalikan
  `categories` + `packages` + status `valid`/`expiresAt`).
- Submit form publik: `POST /api/public/bookings?token=` (masuk ke **antrean**, bukan langsung booking).
- Antrean owner (**khusus OWNER**): `GET /api/booking-requests`, `GET /api/booking-requests/{id}`,
  `POST /api/booking-requests/{id}/confirm`, `DELETE /api/booking-requests/{id}`.
- **Staff ambil pekerjaan sendiri (open pool)**: `GET /api/bookings/open` +
  `POST /api/bookings/{id}/claim` (role STAFF, atomik / anti dobel-ambil). ✅
- Edit booking: `PUT /api/bookings/{id}`.
- Sapaan dashboard sudah tanpa "Mas" (`Halo, Jovanca & Deandre`).
- Hak akses: `/api/public/**` = bebas login; `/api/booking-requests/**` = OWNER; claim = STAFF.

**Masih perlu backend (prioritas):**
- **BUG: klaim tugas staff gagal** — `POST /api/bookings/{id}/claim` mengembalikan error JDBC/MySQL:
  `JDBC exception ... You have an error in your SQL syntax ... FROM bookings b1_0 WHERE b1_0.id=? FOR UPDATE`
  (pessimistic lock `findByIdForUpdate`). Frontend sudah benar (mengirim id yang valid). Kami sudah uji
  di MariaDB 10.4 lokal: `... FOR UPDATE` (termasuk daftar kolom penuh + prepared statement dengan `?`)
  **berjalan normal** — jadi kemungkinan soal cara Hibernate/dialect men-generate lock, atau bagian lain
  pada alur `claimBooking`. Mohon cek **stack trace lengkap + SQL hasil generate** dari log backend.
- **Simpan paket pilihan customer pada antrean** — *bug: paket tidak muncul di panel "Antrean
  Customer" dan tidak otomatis terisi di modal konfirmasi.*
  - Tambah kolom **`package_id`** di tabel `booking_requests` (+ field pada entity `BookingRequestQueue`).
  - Simpan `request.getPackageId()` di `submitPublicBooking`.
  - Ekspos **`packageId`** (dan opsional `packageName`) di `BookingQueueItemDto` + `toQueueDto`.
  - Frontend sudah siap menampilkan & meng-autofill — begitu backend menyimpan, UI langsung jalan.
- (Lihat Ringkasan untuk item lain: inventory, status pembayaran bertingkat, dsb.)

**Nits:**
- Sapaan dashboard masih `"Halo, Mas Jovanca & Mas Deandre"` (hardcoded di `DashboardService`).
  Klien minta tanpa "Mas": cukup ubah 1 baris → `"Halo, Jovanca & Deandre"`.
