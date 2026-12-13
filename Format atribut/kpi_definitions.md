# Definisi KPI Dasbor dan Query SQL (Acuan Tim Full-Stack)

Dokumen ini berisi definisi, rumus, query SQL, dan angka acuan historis untuk seluruh indikator dasbor pemilik GLAZ.ID.

**Catatan skema tabel:** nama tabel dan kolom di bawah mengikuti skema V1 yang pernah dibagikan tim (`bookings(id, customer_id, booking_date, final_price, status, package_id, travel_fee, location_type)`, `service_packages(id, category_id)`, `service_categories(id, name)`, `booking_staff(booking_id, staff_id)`). Mohon cocokan kembali nama kolom dengan file `V1__initial_schema.sql` terbaru sebelum dipakai di backend.

**Catatan perbedaan MySQL dan SQLite untuk awal minggu (Senin):**
- MySQL: `DATE_SUB(DATE(b.booking_date), INTERVAL WEEKDAY(b.booking_date) DAY)`
- SQLite: `date(b.booking_date, '-6 days', 'weekday 1')`

Seluruh query di bawah ditulis dalam sintaks MySQL, disertai catatan penyesuaian bila database yang dipakai di lingkungan demo adalah SQLite.

---

## 1. Booking Selesai per Minggu

- **Arti:** Jumlah pesanan berstatus selesai dalam setiap minggu kalender (Senin sampai Minggu).
- **Rumus:** `COUNT(id)` dengan `status = 'DONE'`, dikelompokkan per hari Senin awal minggu.
- **Angka acuan data lama:** rata-rata 8,85 kunjungan per minggu (simpangan baku 2,86; rentang 3 sampai 17) pada periode 3 Nov 2025 sampai 15 Nov 2026.

```sql
SELECT
    DATE_SUB(DATE(b.booking_date), INTERVAL WEEKDAY(b.booking_date) DAY) AS week_start,
    COUNT(b.id) AS bookings
FROM bookings b
WHERE b.status = 'DONE'
GROUP BY week_start
ORDER BY week_start ASC;
```

*Catatan SQLite:* ganti `DATE_SUB(...)` dengan `date(b.booking_date, '-6 days', 'weekday 1')`.

---

## 2. Pendapatan per Minggu

- **Arti:** Total nilai pesanan yang sudah selesai per minggu dalam Rupiah.
- **Rumus:** `SUM(final_price)` untuk pesanan berstatus `DONE`.
- **Angka acuan data lama:** total tercatat Rp 589.435.000 dari 339 pesanan yang harganya tertulis di kalender (26,4% kunjungan lama tidak mencatat harga, sehingga angka di aplikasi baru seharusnya lebih lengkap).

```sql
SELECT
    DATE_SUB(DATE(b.booking_date), INTERVAL WEEKDAY(b.booking_date) DAY) AS week_start,
    SUM(b.final_price) AS weekly_revenue_idr
FROM bookings b
WHERE b.status = 'DONE'
GROUP BY week_start
ORDER BY week_start ASC;
```

*Catatan SQLite:* ganti ekspresi `week_start` seperti pada KPI 1.

---

## 3. Rata-rata Nilai Order

- **Arti:** Rata-rata nilai transaksi per pesanan selesai dalam periode terpilih.
- **Rumus:** `SUM(final_price) / COUNT(id)` untuk pesanan `DONE` dengan `final_price > 0`.
- **Angka acuan data lama:** rata-rata Rp 1.738.746 dan median Rp 1.800.000 (khusus 339 pesanan berharga).

```sql
SELECT
    ROUND(AVG(b.final_price), 0) AS avg_order_value_idr,
    COUNT(b.id) AS total_paid_orders
FROM bookings b
WHERE b.status = 'DONE'
  AND b.final_price > 0
  AND b.booking_date BETWEEN :start_date AND :end_date;
```

*Catatan SQLite:* sintaks sama persis.

---

## 4. Komposisi Layanan

- **Arti:** Jumlah pesanan dan total pendapatan untuk masing-masing kategori layanan.
- **Rumus:** `COUNT(b.id)` dan `SUM(b.final_price)` dikelompokkan berdasarkan `service_categories.name`.
- **Angka acuan data lama:** Coating & Full Packages 34,5% kunjungan (35,3% pendapatan tercatat), Promo Coating 24,9% (31,0%), Maintenance Wash 19,0% (5,1%), PPF 6,3% (12,9%), Wrapping 5,7% (8,6%).

```sql
SELECT
    sc.name AS service_category,
    COUNT(b.id) AS total_bookings,
    SUM(b.final_price) AS total_revenue_idr
FROM bookings b
JOIN service_packages sp ON sp.id = b.package_id
JOIN service_categories sc ON sc.id = sp.category_id
WHERE b.status = 'DONE'
  AND b.booking_date BETWEEN :start_date AND :end_date
GROUP BY sc.name
ORDER BY total_bookings DESC;
```

*Catatan SQLite:* sintaks sama persis. Pastikan nilai nama kategori di `service_categories.name` (misalnya `'Coating'`, `'Promo Coating'`, `'PPF'`, `'Maintenance'`) konsisten antara master data dan query dasbor.

---

## 5. Porsi Home Service vs Workshop

- **Arti:** Perbandingan jumlah pesanan Home Service terhadap Workshop Studio.
- **Rumus:** `COUNT(id)` per `location_type` dibagi total pesanan selesai.
- **Angka acuan data lama:** Home Service 78,7% dan Workshop Studio 21,3%.

```sql
SELECT
    b.location_type,
    COUNT(b.id) AS total_bookings,
    ROUND(COUNT(b.id) * 100.0 / SUM(COUNT(b.id)) OVER (), 1) AS share_pct
FROM bookings b
WHERE b.status = 'DONE'
  AND b.booking_date BETWEEN :start_date AND :end_date
GROUP BY b.location_type;
```

*Catatan SQLite:* SQLite 3.25+ mendukung window function `SUM(...) OVER ()` yang sama.

---

## 6. Total Uang Jalan per Bulan

- **Arti:** Jumlah biaya jarak (uang jalan) sisi pelanggan yang tercatat setiap bulan untuk pesanan Home Service. Catatan: angka ini mencatat tagihan uang jalan per pesanan; total uang jalan yang dibayarkan ke teknisi bisa lebih besar karena tiap teknisi yang turun menerimanya secara penuh (lihat KPI 7).
- **Rumus:** `SUM(travel_fee)` per bulan untuk pesanan selesai.
- **Angka acuan data lama:** median Rp 100.000 pada 89 pesanan yang dikenai uang jalan (tercatat mulai Januari 2026).

```sql
SELECT
    DATE_FORMAT(b.booking_date, '%Y-%m') AS year_month,
    COUNT(CASE WHEN b.travel_fee > 0 THEN 1 END) AS orders_with_travel_fee,
    SUM(COALESCE(b.travel_fee, 0)) AS total_travel_fee_idr
FROM bookings b
WHERE b.status = 'DONE'
GROUP BY year_month
ORDER BY year_month ASC;
```

*Catatan SQLite:* ganti `DATE_FORMAT(b.booking_date, '%Y-%m')` dengan `strftime('%Y-%m', b.booking_date)`.

---

## 7. Estimasi Pembayaran Teknisi per Bulan per Teknisi

- **Arti:** Rekap pembayaran penuh tiap teknisi dalam satu bulan yang terdiri dari upah dasar Rp 50.000, uang jalan (>10 km), dan komisi dari nilai layanan (tidak dibagi antar teknisi).
- **Rumus:** per teknisi menerima penuh `:base_pay + uang_jalan + :commission_rate * nilai_layanan` pada setiap pesanan selesai yang ia tangani, dengan `nilai_layanan = final_price - COALESCE(travel_fee, 0)` (di luar upah dasar dan uang jalan). Nilai `:base_pay` (default `50000`) dan `:commission_rate` (default `0.05`) diambil dari tabel pengaturan aplikasi yang bisa diubah owner.
- **Angka acuan data lama:** median bayaran per teknisi Rp 140.000 per pekerjaan; pada 116 pesanan berharga yang mencatat inisial teknisi (48,3% dikerjakan 2-3 teknisi), median total biaya tenaga kerja mencapai Rp 179.250 per pekerjaan atau 22,1% dari nilai pesanan.

```sql
-- :base_pay = 50000 dan :commission_rate = 0.05 diambil dari tabel pengaturan aplikasi
SELECT
    DATE_FORMAT(b.booking_date, '%Y-%m') AS year_month,
    bs.staff_id,
    COUNT(b.id) AS jobs_handled,
    SUM(:base_pay) AS total_upah_dasar_idr,
    SUM(COALESCE(b.travel_fee, 0)) AS total_uang_jalan_idr,
    ROUND(SUM(:commission_rate * (b.final_price - COALESCE(b.travel_fee, 0))), 0) AS total_komisi_idr,
    ROUND(SUM(:base_pay + COALESCE(b.travel_fee, 0)
        + :commission_rate * (b.final_price - COALESCE(b.travel_fee, 0))), 0) AS est_payout_idr
FROM bookings b
JOIN booking_staff bs ON bs.booking_id = b.id
WHERE b.status = 'DONE'
GROUP BY year_month, bs.staff_id
ORDER BY year_month ASC, bs.staff_id ASC;
```

*Catatan SQLite:* ganti `DATE_FORMAT(b.booking_date, '%Y-%m')` dengan `strftime('%Y-%m', b.booking_date)`. Jika skema tabel menyimpan kolom `distance_km`, ganti komponen uang jalan `COALESCE(b.travel_fee, 0)` dengan `:travel_rate * GREATEST(b.distance_km - :free_km, 0)` (di SQLite gunakan `MAX(b.distance_km - :free_km, 0)`). Jika sudah ada kolom `service_price` terpisah, gunakan `b.service_price` langsung menggantikan `b.final_price - COALESCE(b.travel_fee, 0)`.

---

## 8. Hari dan Jam Tersibuk

- **Arti:** Distribusi jumlah pesanan menurut hari dalam seminggu dan jam mulai pengerjaan.
- **Rumus:** `COUNT(id)` dikelompokkan berdasarkan hari (`WEEKDAY`) dan jam (`HOUR`).
- **Angka acuan data lama:** Sabtu (20,3%) dan Minggu (18,6%) menyumbang 38,9% kunjungan; jam paling ramai pukul 09.00 (146 kunjungan), 10.00 (113), dan 14.00 WIB (44).

```sql
-- Per hari (0=Senin .. 6=Minggu di MySQL)
SELECT
    WEEKDAY(b.booking_date) AS weekday_idx,
    COUNT(b.id) AS total_bookings
FROM bookings b
WHERE b.status = 'DONE'
GROUP BY weekday_idx
ORDER BY weekday_idx ASC;

-- Per jam mulai
SELECT
    HOUR(b.booking_date) AS start_hour,
    COUNT(b.id) AS total_bookings
FROM bookings b
WHERE b.status = 'DONE'
GROUP BY start_hour
ORDER BY start_hour ASC;
```

*Catatan SQLite:* pakai `CAST(strftime('%w', b.booking_date) AS INTEGER)` untuk hari (0=Minggu .. 6=Sabtu) dan `CAST(strftime('%H', b.booking_date) AS INTEGER)` untuk jam. Jika jam mulai disimpan di kolom terpisah (misalnya `start_time`), ganti `HOUR(b.booking_date)` dengan kolom tersebut.

---

## 9. Kelengkapan Data Booking

- **Arti:** Persentase pesanan yang sudah mengisi harga, teknisi, dan alamat/wilayah secara lengkap untuk memantau kualitas pencatatan.
- **Rumus:** rasio pesanan dengan kolom terisi dibanding total pesanan selesai.
- **Angka acuan data lama:** di Google Calendar, harga tercatat 73,6%, wilayah terbaca 67,6%, inisial teknisi 26,8%, ukuran kendaraan 9,0%. Di aplikasi baru targetnya mendekati 100%.

```sql
SELECT
    COUNT(b.id) AS total_bookings,
    ROUND(AVG(CASE WHEN b.final_price IS NOT NULL AND b.final_price > 0 THEN 100.0 ELSE 0.0 END), 1) AS priced_pct,
    ROUND(AVG(CASE WHEN EXISTS (SELECT 1 FROM booking_staff bs WHERE bs.booking_id = b.id) THEN 100.0 ELSE 0.0 END), 1) AS has_staff_pct
FROM bookings b
WHERE b.status = 'DONE';
```

*Catatan SQLite:* sintaks sama persis.

---

## 10. Pelanggan Kembali untuk Maintenance

- **Arti:** Persentase pelanggan yang melakukan Coating/PPF lalu kembali memesan Maintenance Wash di tanggal berikutnya.
- **Rumus:** jumlah `customer_id` yang memiliki pesanan Maintenance setelah pesanan awal Coating/PPF dibagi total pelanggan awal Coating/PPF.
- **Angka acuan data lama:** 24,5% dari seluruh pelanggan awal (64 dari 261), dan 34,1% khusus pelanggan yang kunjungan awalnya sudah lewat minimal 180 hari (62 dari 182), dengan median jeda 186 hari.

```sql
WITH first_major AS (
    SELECT b.customer_id, MIN(DATE(b.booking_date)) AS first_date
    FROM bookings b
    JOIN service_packages sp ON sp.id = b.package_id
    JOIN service_categories sc ON sc.id = sp.category_id
    WHERE b.status = 'DONE'
      AND sc.name IN ('Coating', 'Promo Coating', 'PPF')
    GROUP BY b.customer_id
)
SELECT
    COUNT(DISTINCT fm.customer_id) AS total_major_customers,
    COUNT(DISTINCT mw.customer_id) AS returned_for_maintenance
FROM first_major fm
LEFT JOIN (
    SELECT b.customer_id, DATE(b.booking_date) AS mw_date
    FROM bookings b
    JOIN service_packages sp ON sp.id = b.package_id
    JOIN service_categories sc ON sc.id = sp.category_id
    WHERE b.status = 'DONE' AND sc.name = 'Maintenance'
) mw ON mw.customer_id = fm.customer_id AND mw.mw_date > fm.first_date;
```

*Catatan SQLite:* sintaks sama persis; pastikan nilai `sc.name` (`'Coating'`, `'Promo Coating'`, `'PPF'`, `'Maintenance'`) cocok dengan isi asli tabel `service_categories.name`.

---

## 11. Query Riwayat Mingguan untuk Endpoint `POST /predict-forecast`

Query ini menyiapkan array `weekly_history` (minimal 8 minggu penuh terakhir) yang dikirim backend ke layanan FastAPI milik tim Gen AI. Minggu berjalan yang belum selesai harus dikecualikan agar jumlah booking tidak terpotong di tengah minggu.

```sql
SELECT
    DATE_SUB(DATE(b.booking_date), INTERVAL WEEKDAY(b.booking_date) DAY) AS week_start,
    COUNT(b.id) AS bookings,
    SUM(CASE WHEN sc.name = 'Maintenance' THEN 1 ELSE 0 END) AS maintenance_bookings,
    SUM(b.final_price) AS revenue_idr
FROM bookings b
JOIN service_packages sp ON sp.id = b.package_id
JOIN service_categories sc ON sc.id = sp.category_id
WHERE b.status = 'DONE'
  AND DATE(b.booking_date) < DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)
GROUP BY week_start
ORDER BY week_start ASC;
```

*Catatan SQLite:* ganti `DATE_SUB(DATE(b.booking_date), INTERVAL WEEKDAY(b.booking_date) DAY)` dengan `date(b.booking_date, '-6 days', 'weekday 1')`, dan ganti batas minggu berjalan dengan `date(b.booking_date) < date('now', '-6 days', 'weekday 1')`.

Catatan penting bagi backend: pastikan nilai `'Maintenance'` pada `sc.name` cocok dengan isi aktual tabel `service_categories.name`. Selain itu, jika ada minggu yang benar-benar tidak punya pesanan selesai, isi baris minggu tersebut dengan `bookings = 0`, `maintenance_bookings = 0`, dan `revenue_idr = 0` sebelum mengirim 8 minggu terakhir ke endpoint forecast, supaya jarak antar minggu tetap 7 hari.
