# Aturan Bisnis GLAZ.ID (Acuan Implementasi Full-Stack)

Dokumen ini merangkum aturan operasional dan perhitungan keuangan GLAZ.ID berdasarkan hasil wawancara, dokumen Use Case, konfirmasi owner, serta temuan dari data Google Calendar di `01_analisis_data_glaz.ipynb`.

Setiap aturan disertai sumber dan statusnya agar jelas mana yang sudah pasti dan mana yang masih berupa asumsi sementara.

## Ringkasan Aturan Operasional dan Keuangan

| Aturan | Rumus / Nilai | Sumber | Status |
| :--- | :--- | :--- | :--- |
| Kategori layanan | Coating & Full Packages, Promo Coating / Package, Maintenance Wash, PPF (Paint Protection Film), Wrapping / Two-Tone, Window Film / Tint, Detailing & Polish, Warranty / Repair Visit. Delapan kategori ini yang ada di `service_categories` V2; `Other / Ambiguous` hanya label turunan CSV analisis. | Use Case dan data kalender | Dikonfirmasi |
| Harga paket layanan | Harga tetap (fix rate, tidak bisa nego) mengikuti dokumen pricelist owner untuk 3 tier coating (Essential, Plus, Prestige) x 4 ukuran kendaraan (S, M, L, XL). Nilai yang teramati di kalender (bukan pricelist resmi): Coating/Promo sekitar Rp 1,8-2,0 juta, Maintenance Wash Rp 250.000, PPF Rp 2,75 juta, Wrapping Rp 1,9 juta. Angka kategori mengikuti export saat ini; classifier Promo/Coating masih diperbaiki. | Dokumen pricelist owner, Use Case, notebook 01 | Dikonfirmasi (pricelist owner); angka median adalah observasi kalender |
| Uang jalan Home Service (sisi pelanggan) | Jika jarak > 10 km: `Rp 7.000 x (jarak_km - 10)`. Jika jarak <= 10 km: Rp 0 bagi pelanggan (dihitung per pesanan; apakah dikali jumlah teknisi masih dikonfirmasi). Catatan: di kalender sering muncul nominal bulat seperti Rp 100.000 dan Rp 50.000, jadi sebaiknya kolom uang jalan tetap bisa diubah manual oleh owner. | Use Case, konfirmasi owner, notebook 01 | Dikonfirmasi (tarif bulat dan penagihan multi-teknisi masih dikonfirmasi) |
| Pembayaran per teknisi per pekerjaan | `Rp 50.000 + Rp 7.000 x (jarak_km - 10) jika > 10 km + komisi% x nilai layanan`. Jika jarak <= 10 km, komponen jarak Rp 0 sehingga teknisi menerima `Rp 50.000 + komisi% x nilai layanan`. | Konfirmasi owner (10 Des 2026) | Dikonfirmasi |
| Pekerjaan 2-3 teknisi | Setiap teknisi menerima rumus di atas secara penuh (tidak dibagi); total biaya tenaga kerja = `jumlah teknisi x pembayaran per teknisi`. | Konfirmasi owner (10 Des 2026) | Dikonfirmasi |
| Dasar dan besaran komisi | Default 5% dari nilai layanan saja (di luar upah dasar Rp 50.000 maupun uang jalan Rp 7.000/km); persentase komisi harus bisa diubah owner melalui pengaturan aplikasi. | Konfirmasi owner (10 Des 2026) | Dikonfirmasi (permintaan owner) |
| Pencatatan uang jalan di buku kas | Uang jalan teknisi dicatat sebagai biaya operasional per teknisi, bukan laba bersih studio. | Konfirmasi owner | Dikonfirmasi |
| Pengingat maintenance 6 bulan | Jadwal pengingat 6 bulan setelah Coating/PPF disimpan di modul atau tabel pengingat terpisah, tidak menyalin baris transaksi agar pendapatan tidak terhitung ganda. Di data kalender, median jeda pelanggan yang kembali Maintenance Wash adalah 186 hari. | Use Case dan notebook 01 | Dikonfirmasi |
| Status pesanan | Di catatan kalender ditemukan label `DONE DP`, `PAID`, `CANCEL`, dan `RESCHEDULE`. Status baku di `Booking.java` adalah `PENDING`, `SCHEDULED`, `IN_PROGRESS`, `DONE`, dan `CANCELLED`. Perhitungan kas masuk dan komisi teknisi hanya berjalan saat status menjadi `DONE`. | Data kalender dan Use Case | Dikonfirmasi di kode backend |
| Jam operasional dan puncak jadwal | Booking tunggal banyak dimulai pukul 09.00 (146 kunjungan) dan 10.00 WIB (113 kunjungan), dengan sesi siang pukul 14.00 WIB (44 kunjungan). | Notebook 01 | Data teramati |
| Antrean penjadwalan | Sistem antrean FIFO (yang memesan lebih dulu didahulukan) disertai waiting list, dengan validasi bentrok untuk 3 teknisi. | Use Case | Dikonfirmasi |

### Contoh Perhitungan Pembayaran Teknisi

Misal satu pesanan Coating dengan nilai layanan Rp 2.000.000, jarak Home Service 15 km, dikerjakan oleh 2 teknisi, dan persentase komisi bawaan 5%:
- Upah dasar per teknisi: Rp 50.000
- Uang jalan per teknisi: `Rp 7.000 x (15 - 10)` = Rp 35.000 (jika jarak <= 10 km, komponen ini Rp 0)
- Komisi per teknisi: `5% x Rp 2.000.000` = Rp 100.000 (dihitung dari nilai layanan saja, tidak termasuk upah dasar dan uang jalan)
- Pembayaran per teknisi: `Rp 50.000 + Rp 35.000 + Rp 100.000` = **Rp 185.000**
- Total biaya teknisi untuk pesanan ini (2 teknisi): `2 x Rp 185.000` = **Rp 370.000**

## Perubahan dari Project Plan

Pada dokumen Project Plan sebelumnya, rumus pembayaran teknisi hanya mencantumkan komisi 5% dan uang jalan Rp 7.000/km untuk jarak di atas 10 km. Setelah konfirmasi final dengan owner (10 Des 2026), seluruh komponen pembayaran berlaku penuh untuk setiap teknisi yang turun pada satu pekerjaan (tidak dibagi): upah dasar Rp 50.000, ditambah uang jalan Rp 7.000/km untuk jarak di atas 10 km, ditambah komisi dari nilai layanan saja (di luar upah dasar dan uang jalan), dengan persentase komisi yang bisa diubah owner di aplikasi.

Implikasi untuk tim Full-Stack:
- Simpan angka `50000`, `7000`, `10` (km), dan `0.05` (persentase komisi) sebagai parameter konfigurasi yang bisa diubah owner di pengaturan aplikasi, terutama persentase komisi sesuai permintaan langsung owner.
- Jadikan penugasan teknisi (`booking_staff`) sebagai input wajib pada setiap booking agar total biaya tenaga kerja per pekerjaan dan rekap bulanan tidak tercatat terlalu rendah.
- Simpan snapshot payout di `booking_staff` (`base_pay`, `travel_allowance`, `commission_rate`, `commission_amount`, `total_pay`) saat status menjadi `DONE`. Jangan menghitung ulang payout historis dari harga yang bisa berubah.
- Skema V2 sudah memisahkan `service_price` (nilai layanan), `travel_fee` (uang jalan pelanggan), dan `total_price` (kas). Pertahankan pemisahan ini; jangan memakai `final_price` dari V1.
- Tandai kategori maintenance dengan `service_categories.is_maintenance = 1`, jangan mengandalkan nama kategori yang bisa berubah.
