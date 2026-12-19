# Aturan Bisnis GLAZ.ID (Acuan Implementasi Full-Stack)

Dokumen ini merangkum aturan operasional dan perhitungan keuangan GLAZ.ID berdasarkan wawancara, dokumen Use Case, konfirmasi owner, serta temuan data Google Calendar di `01_analisis_data_glaz.ipynb`.

Setiap aturan disertai sumber dan status agar jelas mana yang sudah pasti dan mana yang masih berupa asumsi sementara.

## Ringkasan aturan operasional dan keuangan

| Aturan | Rumus / Nilai | Sumber | Status |
|---|---|---|---|
| Kategori layanan | Coating & Full Packages, Promo Coating / Package, Maintenance Wash, PPF (Paint Protection Film), Wrapping / Two-Tone, Window Film / Tint, Detailing & Polish, Warranty / Repair Visit. Delapan kategori ini ada di `service_categories` V2; `Other / Ambiguous` hanya label turunan CSV analisis. | Use Case dan data kalender | Dikonfirmasi |
| Harga paket layanan | Harga tetap (fix rate, tidak bisa nego) mengikuti dokumen pricelist owner untuk 3 tier coating (Essential, Plus, Prestige) x 4 ukuran kendaraan (S, M, L, XL). Nilai yang teramati di kalender (bukan pricelist resmi): Coating/Promo sekitar Rp1,8-2,0 juta, Maintenance Wash Rp250.000, PPF Rp2,75 juta, Wrapping Rp1,9 juta. Angka kategori mengikuti export saat ini; classifier `glaz_utils.py` masih memeriksa kata kunci `coating` sebelum `promo`. | Dokumen pricelist owner, Use Case, notebook 01 | Dikonfirmasi (pricelist owner); angka median adalah observasi kalender |
| Uang jalan Home Service (sisi pelanggan) | Jika jarak > 10 km: `Rp7.000 x (jarak_km - 10)`. Jika jarak <= 10 km: Rp0 bagi pelanggan (dihitung per pesanan; penagihan multi-teknisi masih dapat disesuaikan manual). Di kalender sering muncul nominal bulat seperti Rp100.000 dan Rp50.000, sehingga kolom `travel_fee` dapat diubah manual oleh owner. | Use Case, konfirmasi owner, notebook 01 | Dikonfirmasi |
| Pembayaran per teknisi per pekerjaan | `Rp50.000 + Rp7.000 x (jarak_km - 10) jika > 10 km + komisi% x nilai layanan`. Jika jarak <= 10 km, komponen jarak Rp0 sehingga teknisi menerima `Rp50.000 + komisi% x nilai layanan`. | Konfirmasi owner (10 Des 2026) | Dikonfirmasi |
| Pekerjaan 2-3 teknisi | Setiap teknisi menerima rumus di atas secara penuh (tidak dibagi); total biaya tenaga kerja = `jumlah teknisi x pembayaran per teknisi`. | Konfirmasi owner (10 Des 2026) | Dikonfirmasi |
| Dasar dan besaran komisi | Default 5% dari nilai layanan saja (di luar upah dasar Rp50.000 maupun uang jalan Rp7.000/km); persentase komisi dapat diubah owner melalui pengaturan aplikasi (`app_settings`). | Konfirmasi owner (10 Des 2026) | Dikonfirmasi (permintaan owner) |
| Pencatatan uang jalan di buku kas | Uang jalan teknisi dicatat sebagai biaya operasional per teknisi, bukan laba bersih studio. | Konfirmasi owner | Dikonfirmasi |
| Pengingat maintenance 6 bulan | Jadwal pengingat 6 bulan setelah Coating/PPF disimpan di tabel `maintenance_reminders` terpisah, tidak menyalin baris transaksi agar pendapatan tidak terhitung ganda. Di data kalender, median jeda pelanggan kembali Maintenance Wash adalah 186 hari. | Use Case dan notebook 01 | Dikonfirmasi |
| Status pesanan | Di catatan kalender ditemukan label `DONE DP`, `PAID`, `CANCEL`, dan `RESCHEDULE`. Status baku di `Booking.java` adalah `PENDING`, `SCHEDULED`, `IN_PROGRESS`, `DONE`, dan `CANCELLED`. Kas masuk dan komisi teknisi hanya berjalan saat status menjadi `DONE`. | Data kalender dan Use Case | Dikonfirmasi di kode backend |
| Jam operasional dan puncak jadwal | Booking tunggal banyak dimulai pukul 09.00 (146 kunjungan) dan 10.00 WIB (113 kunjungan), dengan sesi siang pukul 14.00 WIB (44 kunjungan). | Notebook 01 | Data teramati |
| Antrean penjadwalan | Use Case awal mencatat antrean FIFO disertai validasi bentrok 3 teknisi. Pada implementasi web, daftar booking diurutkan tanggal terbaru (`bookingDate DESC, startTime ASC`) agar mudah dipantau harian; validasi bentrok tetap aktif di frontend dan backend (`HTTP 409`). | Use Case & implementasi `BookingService` | Dikonfirmasi (dengan penyesuaian urutan daftar UI) |

### Contoh perhitungan pembayaran teknisi

Misal satu pesanan Coating dengan nilai layanan Rp2.000.000, jarak Home Service 15 km, dikerjakan oleh 2 teknisi, dan persentase komisi bawaan 5%:

- Upah dasar per teknisi: Rp50.000
- Uang jalan per teknisi: `Rp7.000 x (15 - 10)` = Rp35.000 (jika jarak <= 10 km, komponen ini Rp0)
- Komisi per teknisi: `5% x Rp2.000.000` = Rp100.000 (dihitung dari nilai layanan saja, tidak termasuk upah dasar dan uang jalan)
- Pembayaran per teknisi: `Rp50.000 + Rp35.000 + Rp100.000` = **Rp185.000**
- Total biaya teknisi untuk pesanan ini (2 teknisi): `2 x Rp185.000` = **Rp370.000**

## Perubahan dari Project Plan

Pada Project Plan sebelumnya, rumus pembayaran teknisi hanya mencantumkan komisi 5% dan uang jalan Rp7.000/km untuk jarak di atas 10 km. Setelah konfirmasi final dengan owner (10 Des 2026), seluruh komponen pembayaran berlaku penuh untuk setiap teknisi yang turun pada satu pekerjaan (tidak dibagi): upah dasar Rp50.000, ditambah uang jalan Rp7.000/km untuk jarak di atas 10 km, ditambah komisi dari nilai layanan saja, dengan persentase komisi yang bisa diubah owner di aplikasi.

Implikasi implementasi backend:

- Angka `50000`, `7000`, `10` (km), dan `0.05` (persentase komisi) disimpan di tabel konfigurasi `app_settings`.
- Penugasan teknisi (`booking_staff`) dicatat pada setiap booking agar biaya tenaga kerja per pekerjaan dan rekap bulanan akurat.
- Snapshot payout (`base_pay`, `travel_allowance`, `commission_rate`, `commission_amount`, `total_pay`) dibekukan di `booking_staff` saat status menjadi `DONE` agar perubahan tarif tidak mengubah riwayat lama.
- Skema MySQL V2 memisahkan `service_price` (nilai layanan), `travel_fee` (uang jalan pelanggan), dan `total_price` (kas).
- Kategori maintenance ditandai dengan `service_categories.is_maintenance = 1`, tidak mengandalkan pencocokan teks nama kategori.
