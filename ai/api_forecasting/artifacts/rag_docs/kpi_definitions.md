# Definisi KPI Dasbor dan Query SQL (Acuan Tim Full-Stack)

Dokumen ini berisi definisi, rumus, query SQL, dan angka acuan historis untuk indikator dasbor pemilik GLAZ.ID. Seluruh query ditulis untuk **MySQL 8 / MariaDB 10.6+**; sintaks dan nama kolomnya sudah diuji pada salinan skema V2 dengan data contoh, tetapi uji akhir tetap harus dijalankan pada database MySQL V2 yang sebenarnya.

## 0. Prasyarat Skema (Wajib Dibaca)

Query di bawah memakai **skema V2**, yaitu `backend/Skema database markdown/glazid_mysql_v2.sql`. Skema ini yang cocok dengan kode backend terbaru:

- `backend/src/main/java/com/glazid/entity/Booking.java` memetakan `service_price`, `travel_fee`, `total_price`, `service_area`, `distance_km`, dan `completed_at`.
- `backend/src/main/java/com/glazid/entity/BookingStaff.java` memetakan snapshot payout `base_pay`, `travel_allowance`, `commission_rate`, `commission_amount`, dan `total_pay`.
- `backend/src/main/java/com/glazid/seeder/DatabaseSeeder.java` memakai 8 kategori dan kolom payout tersebut.

**Jangan menjalankan query ini pada V1.** `backend/glazid_mysql.sql` dan `backend/src/main/resources/db/migration/V1__initial_schema.sql` masih memakai `final_price`, tidak punya `travel_fee`, `service_area`, `completed_at`, atau kolom payout di `booking_staff`. Kalau database yang dipakai masih V1, impor atau migrasikan V2 terlebih dahulu. Ini bukan perbedaan kosmetik: query KPI akan gagal karena kolomnya tidak ada.

Tabel dan kolom yang dipakai:

| Tabel | Kolom penting |
| :--- | :--- |
| `bookings` | `id`, `customer_id`, `vehicle_id`, `package_id`, `booking_date`, `start_time`, `location`, `service_area`, `distance_km`, `service_price`, `travel_fee`, `total_price`, `status`, `completed_at` |
| `booking_staff` | `booking_id`, `staff_id`, `base_pay`, `travel_allowance`, `commission_rate`, `commission_amount`, `total_pay` |
| `service_packages` | `id`, `category_id` |
| `service_categories` | `id`, `name`, `is_maintenance` |
| `customers` | `id`, `area` |
| `vehicles` | `id`, `size` |

Konvensi:

- `status = 'DONE'` untuk semua KPI operasional dan keuangan.
- `total_price` = nilai yang ditagihkan ke pelanggan (`service_price + travel_fee`). Ini angka kas.
- `service_price` = nilai layanan saja; dasar komisi teknisi.
- `travel_fee` = uang jalan sisi pelanggan; `booking_staff.travel_allowance` = uang jalan per teknisi.
- `:start_date` dan `:end_date` adalah parameter tanggal dashboard (`YYYY-MM-DD`).
- `:as_of_date` adalah tanggal potong analisis. Untuk mereproduksi angka notebook 01, isi `2026-11-15`; untuk dashboard berjalan, isi `CURDATE()`.
- Zona waktu server MySQL harus `Asia/Jakarta` agar `CURDATE()` dan `HOUR()` benar.

**Cara membaca angka acuan:** angka historis di bawah berasal dari `output/glaz_kunjungan_bersih.csv` (478 kunjungan dalam 54 minggu), **bukan** dari seeder demo `app.seed.demo-bookings=true`. Seeder demo memakai 8 pelanggan dan mendistribusikan ulang booking per minggu, sehingga campuran kategori, hari, jam, dan pelanggannya tidak identik dengan CSV. Untuk presentasi, pakai angka CSV; untuk uji teknis, pakai angka query pada database V2.

---

## 1. Booking Selesai per Minggu

- **Arti:** Jumlah pesanan berstatus selesai dalam setiap minggu kalender (Senin sampai Minggu).
- **Rumus:** `COUNT(id)` dengan `status = 'DONE'`, dikelompokkan per hari Senin awal minggu.
- **Angka acuan CSV:** rata-rata 8,85 kunjungan per minggu (simpangan baku 2,86; rentang 3 sampai 17) pada 3 Nov 2025 sampai 15 Nov 2026.

```sql
SELECT
    DATE_SUB(DATE(b.booking_date), INTERVAL WEEKDAY(b.booking_date) DAY) AS week_start,
    COUNT(b.id) AS bookings
FROM bookings b
WHERE b.status = 'DONE'
GROUP BY week_start
ORDER BY week_start ASC;
```

Catatan: query ini menampilkan minggu berjalan apa adanya. Untuk grafik historis yang hanya memuat minggu penuh, tambahkan `AND DATE(b.booking_date) < DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)`.

---

## 2. Pendapatan per Minggu

- **Arti:** Total nilai pesanan selesai per minggu dalam Rupiah (kas, termasuk uang jalan).
- **Rumus:** `SUM(total_price)` untuk pesanan `DONE`.
- **Angka acuan CSV:** Rp 589.435.000 dari 339 pesanan yang nilai layanannya tercatat; Rp 589.485.000 jika seluruh `total_price` dijumlahkan. Selisih Rp 50.000 berasal dari satu pesanan layanan gratis yang tetap dikenai uang jalan.

```sql
SELECT
    DATE_SUB(DATE(b.booking_date), INTERVAL WEEKDAY(b.booking_date) DAY) AS week_start,
    SUM(b.total_price) AS weekly_revenue_idr
FROM bookings b
WHERE b.status = 'DONE'
GROUP BY week_start
ORDER BY week_start ASC;
```

Catatan: `SUM(b.total_price)` adalah kas bruto. Kalau dashboard ingin pendapatan layanan saja (tanpa uang jalan), gunakan `SUM(b.service_price)`. Jangan memakai `service_price` untuk kas dan jangan memakai `total_price` untuk dasar komisi.

---

## 3. Rata-rata Nilai Order

- **Arti:** Rata-rata nilai transaksi per pesanan selesai yang benar-benar berbayar dalam periode terpilih.
- **Rumus:** `AVG(total_price)` untuk pesanan `DONE` dengan `service_price > 0`.
- **Angka acuan CSV:** rata-rata Rp 1.738.746 dan median Rp 1.800.000 dari 339 pesanan berharga.

```sql
SELECT
    ROUND(AVG(b.total_price), 0) AS avg_order_value_idr,
    COUNT(b.id) AS total_paid_orders
FROM bookings b
WHERE b.status = 'DONE'
  AND b.service_price > 0
  AND b.booking_date BETWEEN :start_date AND :end_date;
```

Catatan: filter `service_price > 0` sengaja dipakai agar layanan gratis/FOC dan pesanan yang hanya berisi uang jalan tidak menurunkan rata-rata. Kalau yang ingin diukur adalah nilai kas per pesanan, ganti filter menjadi `total_price > 0` dan sebutkan definisinya di dashboard.

---

## 4. Komposisi Layanan

- **Arti:** Jumlah pesanan dan total pendapatan untuk masing-masing kategori layanan.
- **Rumus:** `COUNT(b.id)` dan `SUM(b.total_price)` dikelompokkan berdasarkan `service_categories.name`.
- **Angka acuan CSV (export saat ini):** Coating & Full Packages 165 kunjungan (34,5%; 35,3% pendapatan), Promo Coating / Package 119 (24,9%; 31,0%), Maintenance Wash 91 (19,0%; 5,1%), PPF (Paint Protection Film) 30 (6,3%; 12,9%), Wrapping / Two-Tone 27 (5,6%; 8,6%). Empat kategori lain totalnya 46 kunjungan (9,6%).

```sql
SELECT
    sc.name AS service_category,
    COUNT(b.id) AS total_bookings,
    SUM(b.total_price) AS total_revenue_idr
FROM bookings b
JOIN service_packages sp ON sp.id = b.package_id
JOIN service_categories sc ON sc.id = sp.category_id
WHERE b.status = 'DONE'
  AND b.booking_date BETWEEN :start_date AND :end_date
GROUP BY sc.name
ORDER BY total_bookings DESC;
```

**Penting — kategori Promo vs Coating:** export CSV saat ini masih memakai classifier lama yang memeriksa `Coating` sebelum `Promo`, sehingga 24 baris Promo Coating masuk ke Coating. Setelah classifier diperbaiki (lihat `glaz_utils.py`), angka menjadi Coating 141 (29,5%; 33,6% pendapatan) dan Promo 143 (29,9%; 32,8%), dengan total keduanya tetap 66,4% pendapatan. Query di atas tidak perlu diubah; query mengikuti nama kategori di database. Yang perlu diperbarui setelah perbaikan kode adalah `glaz_benchmarks.json`, narasi notebook 01, dan tabel acuan ini.

Kategori master data V2 ada 8: `Coating & Full Packages`, `Promo Coating / Package`, `Maintenance Wash`, `PPF (Paint Protection Film)`, `Wrapping / Two-Tone`, `Window Film / Tint`, `Detailing & Polish`, dan `Warranty / Repair Visit`. `Other / Ambiguous` bukan kategori master data; itu label turunan di CSV analisis untuk teks layanan yang tidak terbaca.

---

## 5. Porsi Home Service vs Workshop

- **Arti:** Perbandingan jumlah pesanan Home Service terhadap Workshop Studio.
- **Rumus:** `COUNT(id)` per `location` dibagi total pesanan selesai.
- **Angka acuan CSV:** Home Service 78,7% dan Workshop Studio 21,3%.

```sql
SELECT
    CASE b.location
        WHEN 'HOME_SERVICE' THEN 'Home Service'
        ELSE 'Workshop Studio'
    END AS location_label,
    COUNT(b.id) AS total_bookings,
    ROUND(COUNT(b.id) * 100.0 / SUM(COUNT(b.id)) OVER (), 1) AS share_pct
FROM bookings b
WHERE b.status = 'DONE'
  AND b.booking_date BETWEEN :start_date AND :end_date
GROUP BY b.location
ORDER BY total_bookings DESC;
```

Catatan: kolomnya bernama `location`, bukan `location_type`. Nilainya `HOME_SERVICE` dan `WORKSHOP`.

---

## 6. Total Uang Jalan per Bulan

- **Arti:** Uang jalan yang ditagihkan ke pelanggan dan uang jalan yang dibayarkan ke teknisi setiap bulan. Keduanya bisa berbeda: pelanggan dapat ditagih sekali per booking, sedangkan setiap teknisi menerima uang jalan penuh.
- **Rumus:** `SUM(bookings.travel_fee)` untuk sisi pelanggan; `SUM(booking_staff.travel_allowance)` untuk sisi teknisi.
- **Angka acuan CSV:** median Rp 100.000 pada 89 pesanan yang dikenai uang jalan (tercatat mulai Januari 2026).

```sql
WITH customer_fee AS (
    SELECT
        DATE_FORMAT(b.booking_date, '%Y-%m') AS year_month,
        SUM(CASE WHEN b.travel_fee > 0 THEN 1 ELSE 0 END) AS orders_with_travel_fee,
        SUM(b.travel_fee) AS customer_travel_fee_idr
    FROM bookings b
    WHERE b.status = 'DONE'
    GROUP BY year_month
),
staff_fee AS (
    SELECT
        DATE_FORMAT(b.booking_date, '%Y-%m') AS year_month,
        SUM(bs.travel_allowance) AS staff_travel_allowance_idr
    FROM bookings b
    JOIN booking_staff bs ON bs.booking_id = b.id
    WHERE b.status = 'DONE'
    GROUP BY year_month
)
SELECT
    cf.year_month,
    cf.orders_with_travel_fee,
    cf.customer_travel_fee_idr,
    COALESCE(sf.staff_travel_allowance_idr, 0) AS staff_travel_allowance_idr
FROM customer_fee cf
LEFT JOIN staff_fee sf ON sf.year_month = cf.year_month
ORDER BY cf.year_month ASC;
```

Catatan: `staff_travel_allowance_idr` bisa lebih besar dari `customer_travel_fee_idr` bila satu booking dikerjakan 2-3 teknisi. Selisihnya adalah subsidi studio dan perlu terlihat di laporan keuangan.

---

## 7. Estimasi Pembayaran Teknisi per Bulan per Teknisi

- **Arti:** Rekap pembayaran penuh tiap teknisi dalam satu bulan yang terdiri dari upah dasar, uang jalan, dan komisi dari nilai layanan.
- **Rumus:** jumlahkan snapshot `booking_staff.base_pay`, `travel_allowance`, `commission_amount`, dan `total_pay` untuk booking `DONE`. Snapshot diisi saat status berubah menjadi `DONE`, sehingga perubahan harga setelahnya tidak mengubah payout historis.
- **Angka acuan CSV:** median bayaran per teknisi Rp 140.000 per pekerjaan; pada 116 pekerjaan yang mencatat inisial teknisi, median total biaya tenaga kerja Rp 179.250 per pekerjaan (22,1% dari nilai pesanan).

```sql
SELECT
    DATE_FORMAT(b.booking_date, '%Y-%m') AS year_month,
    bs.staff_id,
    COUNT(DISTINCT b.id) AS jobs_handled,
    SUM(bs.base_pay) AS total_base_pay_idr,
    SUM(bs.travel_allowance) AS total_travel_allowance_idr,
    SUM(bs.commission_amount) AS total_commission_idr,
    SUM(bs.total_pay) AS est_payout_idr
FROM bookings b
JOIN booking_staff bs ON bs.booking_id = b.id
WHERE b.status = 'DONE'
GROUP BY year_month, bs.staff_id
ORDER BY year_month ASC, bs.staff_id ASC;
```

Catatan: kalau ada baris lama yang snapshot-nya masih 0, jangan diam-diam menghitung ulang di query ini. Perbaiki proses payout-nya, lalu isi `base_pay`, `travel_allowance`, `commission_amount`, dan `total_pay`. Rumus fallback hanya untuk audit: `50000 + travel_allowance + (commission_rate * service_price)`.

---

## 8. Hari dan Jam Tersibuk

- **Arti:** Distribusi jumlah pesanan menurut hari dalam seminggu dan jam mulai pengerjaan.
- **Rumus:** `COUNT(id)` dikelompokkan berdasarkan `WEEKDAY(booking_date)` dan `HOUR(start_time)`.
- **Angka acuan CSV:** Sabtu (20,3%) dan Minggu (18,6%) menyumbang 38,9% kunjungan; jam paling ramai 09.00 (152 kunjungan), 10.00 (124), dan 14.00 WIB (45) dari 478 kunjungan (2 baris tanpa jam). Benchmark `jam_tersibuk` di `glaz_benchmarks.json` memakai 442 kunjungan single terverifikasi sehingga angkanya 146/113/44.

```sql
-- Per hari (0=Senin .. 6=Minggu di MySQL)
SELECT
    WEEKDAY(b.booking_date) AS weekday_idx,
    COUNT(b.id) AS total_bookings
FROM bookings b
WHERE b.status = 'DONE'
GROUP BY weekday_idx
ORDER BY weekday_idx ASC;
```

```sql
-- Per jam mulai: gunakan start_time, bukan booking_date
SELECT
    HOUR(b.start_time) AS start_hour,
    COUNT(b.id) AS total_bookings
FROM bookings b
WHERE b.status = 'DONE'
GROUP BY start_hour
ORDER BY start_hour ASC;
```

Catatan: `booking_date` bertipe `DATE` dan tidak menyimpan jam. Query lama yang memakai `HOUR(booking_date)` akan selalu menghasilkan 0.

---

## 9. Kelengkapan Data Booking

- **Arti:** Persentase pesanan selesai yang sudah memiliki teknisi, wilayah, harga, dan ukuran kendaraan.
- **Rumus:** rasio pesanan dengan kolom terisi dibanding total pesanan selesai. Layanan gratis/FOC dihitung sebagai harga yang sah, bukan data hilang.
- **Angka acuan CSV (historis, bukan database aplikasi):** harga tercatat 73,6%, wilayah spesifik/workshop terbaca 67,6%, inisial teknisi 26,8%, ukuran kendaraan 9,0%. Nomor HP tidak diukur di KPI ini karena kolom `customers.phone` wajib diisi di V2; benchmark kalender mencatat 78,0% hanya sebagai konteks historis.

```sql
SELECT
    COUNT(b.id) AS total_bookings,
    ROUND(SUM(CASE WHEN EXISTS (
        SELECT 1 FROM booking_staff bs WHERE bs.booking_id = b.id
    ) THEN 1 ELSE 0 END) * 100.0 / COUNT(b.id), 1) AS has_staff_pct,
    ROUND(SUM(CASE WHEN b.location = 'WORKSHOP'
                        OR (NULLIF(TRIM(b.service_area), '') IS NOT NULL
                            AND TRIM(b.service_area) NOT IN (
                                'Tidak terbaca',
                                'Jabodetabek (GPS Link Only)',
                                'Jabodetabek (Unspecified)'
                            ))
                        OR NULLIF(TRIM(c.area), '') IS NOT NULL
                   THEN 1 ELSE 0 END) * 100.0 / COUNT(b.id), 1) AS has_area_pct,
    ROUND(SUM(CASE WHEN b.total_price > 0 OR b.service_price = 0
                   THEN 1 ELSE 0 END) * 100.0 / COUNT(b.id), 1) AS priced_pct,
    ROUND(SUM(CASE WHEN v.size IS NOT NULL
                   THEN 1 ELSE 0 END) * 100.0 / COUNT(b.id), 1) AS has_vehicle_size_pct
FROM bookings b
JOIN customers c ON c.id = b.customer_id
JOIN vehicles v ON v.id = b.vehicle_id
WHERE b.status = 'DONE';
```

Catatan: di V2, `total_price`, `service_price`, `customers.phone`, dan `vehicles.size` wajib diisi, jadi angka aplikasi untuk harga, nomor HP, dan ukuran kendaraan seharusnya 100%. Yang masih perlu dipantau adalah penugasan teknisi dan wilayah Home Service. Angka historis 9,0% ukuran kendaraan tidak boleh dipakai sebagai target aplikasi karena formulir V2 mewajibkan ukuran.

---

## 10. Pelanggan Kembali untuk Maintenance

- **Arti:** Persentase pelanggan yang kunjungan pertamanya Coating/Promo/PPF lalu kembali memesan Maintenance Wash di tanggal berikutnya.
- **Rumus:** kunjungan pertama tiap pelanggan (bukan kunjungan major pertama) harus Coating/Promo/PPF; lalu cari Maintenance Wash setelah tanggal itu. Filter 180 hari dihitung dari `:as_of_date`.
- **Angka acuan CSV:** 64 dari 261 pelanggan awal (24,5%); khusus 182 pelanggan yang kunjungan pertamanya sudah lewat minimal 180 hari, 62 kembali (34,1%); median jeda 186 hari.

```sql
WITH first_visit AS (
    SELECT
        b.customer_id,
        b.booking_date,
        b.id,
        sc.name AS category_name,
        ROW_NUMBER() OVER (
            PARTITION BY b.customer_id
            ORDER BY b.booking_date ASC, b.id ASC
        ) AS rn
    FROM bookings b
    JOIN service_packages sp ON sp.id = b.package_id
    JOIN service_categories sc ON sc.id = sp.category_id
    WHERE b.status = 'DONE'
      AND b.booking_date <= :as_of_date
),
major_customers AS (
    SELECT customer_id, booking_date AS first_major_date
    FROM first_visit
    WHERE rn = 1
      AND category_name IN (
          'Coating & Full Packages',
          'Promo Coating / Package',
          'PPF (Paint Protection Film)'
      )
),
first_maintenance AS (
    SELECT
        fm.customer_id,
        MIN(mw.booking_date) AS first_maintenance_date
    FROM major_customers fm
    JOIN bookings mw ON mw.customer_id = fm.customer_id
    JOIN service_packages sp ON sp.id = mw.package_id
    JOIN service_categories sc ON sc.id = sp.category_id
    WHERE mw.status = 'DONE'
      AND sc.is_maintenance = 1
      AND mw.booking_date > fm.first_major_date
      AND mw.booking_date <= :as_of_date
    GROUP BY fm.customer_id
)
SELECT
    COUNT(DISTINCT mc.customer_id) AS total_major_customers,
    COUNT(DISTINCT CASE WHEN fm.first_maintenance_date IS NOT NULL
                        THEN mc.customer_id END) AS returned_for_maintenance,
    COUNT(DISTINCT CASE WHEN mc.first_major_date <= DATE_SUB(:as_of_date, INTERVAL 180 DAY)
                        THEN mc.customer_id END) AS eligible_180d,
    COUNT(DISTINCT CASE WHEN mc.first_major_date <= DATE_SUB(:as_of_date, INTERVAL 180 DAY)
                              AND fm.first_maintenance_date IS NOT NULL
                        THEN mc.customer_id END) AS returned_eligible_180d
FROM major_customers mc
LEFT JOIN first_maintenance fm ON fm.customer_id = mc.customer_id;
```

Catatan: `:as_of_date` harus diisi tanggal akhir data (`2026-11-15`) untuk mereproduksi 261/64 dan 182/62. Kalau diisi `CURDATE()`, angkanya akan berubah karena jendela pengamatan ikut maju. `is_maintenance = 1` dipakai supaya nama kategori tidak harus persis `Maintenance Wash`. Query memecah seri dengan `b.id ASC`; kalau dua kunjungan pelanggan jatuh di tanggal yang sama, satu pelanggan bisa bergeser dari angka notebook yang memakai urutan baris CSV. Selisih satu pelanggan pada 261/64 atau 182/62 masih wajar; untuk audit, cek pelanggan dengan tanggal kunjungan pertama kembar.

---

## 11. Query Riwayat Mingguan untuk Endpoint `POST /v1/forecast`

Query ini menyiapkan array `weekly_history` (minimal 8 minggu penuh terakhir; `WeeklyForecastDataService.java` secara default menyiapkan 10 minggu terakhir sebelum `target_week_start`) yang dikirim backend ke layanan FastAPI tim Gen AI. Minggu berjalan yang belum selesai dikecualikan agar jumlah booking tidak terpotong di tengah minggu.

- **Endpoint FastAPI:** `POST /v1/forecast` (`ai/api_forecasting/app/main.py`, kontrak `bookings-1.0-draft`, model terpasang `hgb_3_fitur` yang memakai 3 fitur non-libur).
- **Route backend Spring Boot:** `POST /api/ai/forecast` dan `POST /api/ai/forecast/auto` (`AiForecastController.java`). Backend memanggil FastAPI `/v1/forecast`.

```sql
SELECT
    DATE_SUB(DATE(b.booking_date), INTERVAL WEEKDAY(b.booking_date) DAY) AS week_start,
    COUNT(b.id) AS bookings,
    SUM(CASE WHEN sc.is_maintenance = 1 THEN 1 ELSE 0 END) AS maintenance_bookings,
    SUM(b.total_price) AS revenue_idr,
    SUM(CASE WHEN b.total_price > 0 THEN 1 ELSE 0 END) AS priced_bookings
FROM bookings b
JOIN service_packages sp ON sp.id = b.package_id
JOIN service_categories sc ON sc.id = sp.category_id
WHERE b.status = 'DONE'
  AND DATE(b.booking_date) < DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)
GROUP BY week_start
ORDER BY week_start ASC;
```

Catatan penting untuk backend:

- Isi minggu yang tidak punya pesanan dengan `bookings = 0`, `maintenance_bookings = 0`, `revenue_idr = 0`, dan `priced_bookings = 0` sebelum mengirim `N` minggu terakhir (minimal 8 minggu), supaya jarak antar minggu tetap 7 hari (`WeeklyForecastDataService.java` sudah melakukan pengisian nol ini dan mengirim `pricedBookings`).
- `revenue_idr` di sini memakai `total_price` (kas, termasuk uang jalan), dan `priced_bookings` di backend menghitung `total_price > 0` (selaras dengan `WeeklyForecastDataService.java`). Jika tim ingin membatasi rata-rata nilai pesanan hanya pada layanan berbayar non-FOC di masa depan, sesuaikan di Java dan `schema`.
- Pastikan zona waktu MySQL `Asia/Jakarta`; kalau server UTC, `CURDATE()` bisa berbeda satu hari dari WIB.
- Opsional `hari_libur` tetap bisa dikirim dari backend ke `/v1/forecast`; layanan aktif mencatatnya di `catatan_libur` dengan `dipakai_mengubah_angka: false` karena `hgb_3_fitur` tidak memakai fitur hari libur.

---

## 12. Checklist Uji Sebelum Deploy

1. Impor skema V2 ke database bersih, lalu jalankan `app.seed.demo-bookings=true` sekali.
2. Cek KPI 1: total booking seeder harus 478; KPI 2: total `total_price` harus Rp 589.485.000 (angka seeder; CSV eksplisit Rp 589.435.000).
3. Cek KPI 3: rata-rata seeder sekitar Rp 1.738.894; angka CSV Rp 1.738.746. Selisih Rp 148 berasal dari satu uang jalan Rp 50.000 pada layanan gratis yang ikut di `total_price`.
4. Jangan memakai KPI 4, 5, 8, dan 10 dari seeder demo untuk presentasi. Seeder tidak mempertahankan campuran kategori, hari, jam, dan pelanggan CSV. Pakai angka CSV di atas; query hanya untuk memastikan SQL berjalan.
5. Jalankan KPI 9 pada database aplikasi; angka historis 73,6%/67,6%/26,8%/9,0% adalah angka CSV, bukan target database V2.
6. Jalankan KPI 10 dengan `:as_of_date = '2026-11-15'`; bila database berisi booking-level CSV (bukan seeder), hasilnya mendekati 64/261 dan 62/182. Selisih satu pelanggan dapat muncul dari tie-breaker `id` pada tanggal kunjungan yang kembar.
7. Jalankan KPI 11 pada minggu yang sedang berjalan; pastikan minggu berjalan tidak muncul dan tidak ada celah minggu.
