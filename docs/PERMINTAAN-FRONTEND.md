# Permintaan Frontend — GLAZ.ID (dari sisi Backend)

Dokumen ini berisi penyesuaian yang dibutuhkan di sisi **frontend** agar fitur **Public Booking Link (Token Sekali Pakai)** dan **Antrean Booking Publik (*Booking Queue*)** yang sudah selesai di backend dapat berjalan penuh sesuai alur bisnis.

Status saat ini: **seluruh tabel database (`booking_links`, `booking_requests`) dan endpoint backend (`com.glazid.publiclink`) sudah siap dan terkompilasi.**

---

## 1. Kunci Form Publik Jika Token Sudah Dipakai / Kadaluwarsa (`PublicBooking.jsx`)

### Masalah Saat Ini
Pada `frontend/src/pages/PublicBooking.jsx`, halaman saat ini hanya mengecek apakah parameter `?token=` ada di URL (`if (!token)`), **belum memvalidasi token ke backend saat halaman dimuat**.

Akibatnya, jika customer membuka ulang tautan yang sudah pernah di-confirm (token sudah dihapus permanen dari DB) atau sudah kadaluwarsa (> 30 menit), **form tetap tampil di layar** dan baru menampilkan error setelah customer selesai mengisi dan menekan tombol Kirim.

### Endpoint Backend yang Sudah Siap (Publik, Tanpa Login)
```
GET /api/public/booking-links/{token}
```

- **Jika token masih valid (`200 OK`)**:
  ```json
  {
    "valid": true,
    "token": "abc123...",
    "expiresAt": "2026-12-16T15:30:00",
    "remainingSeconds": 1742,
    "categories": [ ... ],
    "packages": [ ... ]
  }
  ```
- **Jika token sudah dipakai / dihapus (`404 Not Found`) atau kadaluwarsa > 30 menit (`410 Gone`)**:
  ```json
  {
    "status": 404,
    "code": "LINK_NOT_FOUND",
    "error": "Not Found",
    "message": "Link booking tidak valid, sudah digunakan, atau sudah kadaluwarsa."
  }
  ```
  *(Kode error yang mungkin muncul: `TOKEN_REQUIRED` (400), `LINK_NOT_FOUND` (404), `LINK_EXPIRED` (410).)*

### Yang Diminta di `PublicBooking.jsx`
1. **Validasi Token Saat Halaman Dimuat**:
   - Tambahkan `useEffect` saat halaman dibuka untuk memanggil `GET /api/public/booking-links/{token}` (tampilkan indikator loading singkat selama validasi).
   - Jika backend mengembalikan error (`400`, `404`, atau `410`): **jangan merender form sama sekali** — langsung tampilkan tampilan/kartu error dengan pesan yang sopan (bisa langsung menampilkan `err.response?.data?.message` dari backend disertai arahan menghubungi admin GLAZ.ID via WhatsApp untuk meminta tautan baru).
   - *(Opsional)* Jika valid, sisa waktu `remainingSeconds` bisa ditampilkan sebagai informasi batas waktu pengisian form (30 menit).
2. **Tambahkan Input Pilihan Lokasi Layanan (`WORKSHOP` / `HOME_SERVICE`)**:
   - Saat ini `PublicBooking.jsx` belum memiliki pilihan lokasi pengerjaan, sehingga backend terpaksa menebak otomatis dari ada/tidaknya `address`.
   - Tambahkan input pilihan (radio button / select) untuk field **`location`** dengan nilai:
     - `"WORKSHOP"` — *Datang ke Workshop / Studio GLAZ.ID*
     - `"HOME_SERVICE"` — *Home Service (Teknisi datang ke lokasi pelanggan)*
   - Jika pelanggan memilih **`HOME_SERVICE`**, tampilkan (dan wajibkan) field **`homeServiceAddress`** (atau tetap gunakan `address`) serta opsional `serviceArea` (kota/kecamatan). Jika memilih **`WORKSHOP`**, alamat pengerjaan boleh disembunyikan/opsional.
   - Kirim field `location` (dan `homeServiceAddress` bila `HOME_SERVICE`) di body `POST /api/public/bookings?token={token}` — backend sudah langsung menerima dan menyimpannya ke `booking_requests`.

---

## 2. Halaman / Panel "Antrean Booking Publik" (*Booking Queue*) di Sisi Owner

### Perubahan Alur Bisnis
Hasil pengisian form publik (`POST /api/public/bookings?token={token}`) **tidak lagi langsung masuk ke tabel `bookings`** (dan tidak langsung membuat data di `customers`/`vehicles`).

Alur barunya:
1. Customer mengisi form publik → tekan Kirim → token di `booking_links` **langsung dihapus permanen** → data masuk ke antrean sementara **`booking_requests`**.
2. Owner membuka menu/panel **Antrean Booking Publik** → meninjau permintaan masuk → melengkapi paket resmi (`packageId`), penugasan teknisi (`staffIds`), jarak km / custom harga (jika ada) → tekan **Konfirmasi**.
3. Setelah Owner tekan **Konfirmasi**, backend otomatis membuat/mencocokkan data di `customers`, `vehicles`, dan `bookings`, lalu **menghapus record tersebut dari `booking_requests`** agar antrean tetap bersih.
4. Jika pesanan dibatalkan/spam, Owner cukup tekan **Tolak / Hapus** dan record langsung dibuang tanpa pernah menyentuh tabel `bookings`.

---

### Endpoint Backend yang Sudah Siap (Wajib Login JWT Owner)

#### A. Membuat & Memantau Link Booking Publik
| Method | Endpoint | Kegunaan |
| :--- | :--- | :--- |
| `POST` | `/api/booking-links` | Membuat link bertoken acak baru (berlaku 30 menit) |
| `GET` | `/api/booking-links/active` | Melihat daftar link yang saat ini masih aktif |

Contoh respons `POST /api/booking-links` (`201 Created`):
```json
{
  "id": 1,
  "token": "xYz987...",
  "publicPath": "/booking/publik?token=xYz987...",
  "publicUrl": "http://localhost:5173/booking/publik?token=xYz987...",
  "expiresInMinutes": 30,
  "expiresAt": "2026-12-16T15:45:00",
  "createdAt": "2026-12-16T15:15:00"
}
```

#### B. Mengelola Antrean Booking (`booking_requests`)
| Method | Endpoint | Kegunaan |
| :--- | :--- | :--- |
| `GET` | `/api/booking-requests` | Mengambil semua permintaan yang menunggu konfirmasi Owner |
| `GET` | `/api/booking-requests/{id}` | Mengambil detail 1 permintaan antrean |
| `POST` | `/api/booking-requests/{id}/confirm` | Mengonfirmasi antrean → menjadi booking resmi di `bookings` + otomatis hapus dari antrean |
| `DELETE` | `/api/booking-requests/{id}` | Menolak / menghapus permintaan dari antrean (`204 No Content`) |

Contoh item dari `GET /api/booking-requests`:
```json
[
  {
    "id": 1,
    "customerName": "Bpk. Bambang Wijaya",
    "customerPhone": "0812-1234-5678",
    "customerAddress": "Pondok Indah, Jakarta Selatan",
    "customerArea": null,
    "vehicleBrand": "Toyota",
    "vehicleModel": "Alphard",
    "vehicleSize": "XL",
    "vehiclePlateNumber": "B 1234 XYZ",
    "vehicleColor": "Putih Mutiara",
    "preferredDate": "2026-12-20",
    "preferredTime": "09:00:00",
    "location": "HOME_SERVICE",
    "homeServiceAddress": "Pondok Indah, Jakarta Selatan",
    "serviceArea": null,
    "serviceRequest": "Coating dan poles bodi",
    "notes": "Ada baret halus di pintu kiri",
    "createdAt": "2026-12-16T15:16:12"
  }
]
```

Contoh payload `POST /api/booking-requests/{id}/confirm`:
```json
{
  "packageId": 2,
  "bookingDate": "2026-12-20",
  "startTime": "09:00",
  "location": "HOME_SERVICE",
  "homeServiceAddress": "Pondok Indah, Jakarta Selatan",
  "serviceArea": "Jakarta Selatan",
  "distanceKm": 15,
  "travelFee": null,
  "customPrice": null,
  "customPriceReason": null,
  "status": "SCHEDULED",
  "notes": null,
  "staffIds": [1, 2]
}
```
> **Catatan**: Hanya `packageId` yang wajib. Field lain (`bookingDate`, `startTime`, `location`, `homeServiceAddress`, `notes`) bersifat opsional dan otomatis menggunakan isian customer jika tidak diubah. Jika `travelFee` dikosongkan (`null`), backend otomatis menghitung dari `distanceKm` dan `app_settings`. Respons sukses adalah `201 Created` berisi `BookingDto` resmi.

---

### Yang Diminta di UI Owner (Frontend)
1. **Tombol "Buat Link Booking Publik"** (di halaman Booking atau Dashboard Owner):
   - Memanggil `POST /api/booking-links`, menampilkan `publicUrl` beserta tombol **Salin Link** (dan opsional tombol kirim ke WhatsApp) + keterangan masa berlaku **30 menit**.
2. **Halaman / Tab / Placeholder "Antrean Booking Publik"**:
   - Menampilkan daftar data dari `GET /api/booking-requests` (dengan badge jumlah antrean bila ada item menunggu).
   - Setiap item menampilkan ringkasan data customer, mobil (`brand`, `model`, `size`, `plateNumber`), tanggal/jam diinginkan, lokasi/alamat, dan teks `serviceRequest` + `notes`.
   - Menyediakan 2 aksi:
     - **Konfirmasi / Proses**: membuka modal atau form *auto-fill* agar Owner tinggal memilih `packageId`, `staffIds`, `distanceKm`, atau `customPrice`, lalu memanggil `POST /api/booking-requests/{id}/confirm`.
     - **Tolak / Hapus**: memanggil `DELETE /api/booking-requests/{id}` (dengan konfirmasi singkat).

---

## 3. Saran Penambahan di `frontend/src/services/api.js`

```js
// Public booking form (tanpa login)
export const publicBookingAPI = {
  validate: (token) => api.get(`/public/booking-links/${encodeURIComponent(token)}`),
  submit: (token, data) =>
    api.post('/public/bookings', data, { params: token ? { token } : {} }),
};

// Owner: generate public links & manage public booking queue (wajib JWT)
export const bookingLinkAPI = {
  create: () => api.post('/booking-links'),
  getActive: () => api.get('/booking-links/active'),
};

export const bookingQueueAPI = {
  getAll: () => api.get('/booking-requests'),
  getById: (id) => api.get(`/booking-requests/${id}`),
  confirm: (id, data) => api.post(`/booking-requests/${id}/confirm`, data),
  reject: (id) => api.delete(`/booking-requests/${id}`),
};
```

---

## Ringkasan Aksi Frontend

| # | Prioritas | Aksi | Endpoint Backend |
| :---: | :---: | :--- | :--- |
| 1 | Tinggi | Validasi token saat `PublicBooking.jsx` dimuat; langsung tampilkan error sopan tanpa merender form jika token tidak valid/sudah dipakai/kadaluwarsa | `GET /api/public/booking-links/{token}` |
| 2 | Tinggi | Tambah pilihan input lokasi layanan (`WORKSHOP` / `HOME_SERVICE`) + alamat pengerjaan kondisional di `PublicBooking.jsx` | `POST /api/public/bookings?token={token}` |
| 3 | Tinggi | Tambah halaman / tab / placeholder **Antrean Booking Publik** di sisi Owner + aksi Konfirmasi (*auto-fill*) & Tolak | `GET /api/booking-requests`, `POST /api/booking-requests/{id}/confirm`, `DELETE /api/booking-requests/{id}` |
| 4 | Tinggi | Tambah tombol **Buat Link Booking Publik** (salin URL 30 menit) di sisi Owner | `POST /api/booking-links`, `GET /api/booking-links/active` |
