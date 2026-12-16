# Kamus Data (Data Dictionary)

Dokumen ini menjelaskan arti, tipe data, sumber, dan catatan keterbatasan untuk seluruh file keluaran Data Science di folder `output/`.

---

## 1. `output/glaz_kunjungan_bersih.csv`

Berisi 490 baris kunjungan pelanggan unik GLAZ.ID (tanpa pengingat berulang, catatan internal, pembatalan, jadwal masa depan, dan duplikat identik). Kolom `in_analysis_window` menandai 478 baris pada 54 minggu penuh periode analisis utama (`2025-11-03` sampai `2026-11-15`).

| Kolom | Tipe | Arti | Sumber | Catatan |
| :--- | :--- | :--- | :--- | :--- |
| `customer_id` | string | ID pelanggan anonim berurutan (`CUST-0001` dst.) | Turunan | Dibentuk dari nomor HP atau nama pertama di memori; tidak bisa dibalik ke data asli |
| `appointment_date` | date | Tanggal pengerjaan layanan (WIB) | Data asli | Format `YYYY-MM-DD`, seluruhnya <= tanggal ekspor `2026-11-19` |
| `week_start` | date | Hari Senin awal minggu untuk `appointment_date` | Turunan | Minggu berjalan Senin sampai Minggu |
| `year_month` | string | Bulan dan tahun (`YYYY-MM`) | Turunan | Untuk agregasi bulanan |
| `day_name` | string | Nama hari dalam bahasa Indonesia (`Senin`-`Minggu`) | Turunan | Dipakai untuk pola harian |
| `hour_of_day` | float | Jam mulai pengerjaan (0-23 WIB) | Data asli | Kosong (NaN) pada 4 baris (2 di antaranya dalam periode analisis) karena event seharian tanpa jam |
| `channel` | string | Kanal layanan: `Home Service` atau `Workshop Studio` | Turunan | Jika ada uang jalan > 0 otomatis masuk `Home Service` |
| `service_area` | string | Wilayah Jabodetabek kasar, `Workshop Studio`, atau tidak terbaca | Turunan | Alamat jalan dan tautan peta tidak disimpan |
| `address_precision` | string | Tingkat kejelasan penulisan alamat di kalender | Turunan | Misalnya `Readable Area Text`, `GPS Link Only (No District Text)`, `Workshop` |
| `service_category` | string | Kategori layanan utama GLAZ.ID (8 kategori bisnis + 1 label turunan) | Turunan | Dikelompokkan dari kata kunci teks layanan; `Other / Ambiguous` hanya label turunan CSV, bukan kategori master data |
| `car_model_group` | string | Kelompok model kendaraan (misalnya `Jaecoo J5 EV`, `BYD Atto 1`) | Turunan | `Other / Unspecified` bila model tidak cocok pola utama |
| `vehicle_size` | string | Ukuran kendaraan (`S`, `L`, `XL`, atau `Tidak diketahui`) | Turunan | 90,6% `Tidak diketahui` dari 490 baris; 91,0% dalam 478 baris periode analisis karena ukuran tidak tertulis di kalender |
| `staff_tags` | string | Inisial teknisi yang tercatat (`D`, `R`, `Z`, gabungannya, atau `Tidak tercatat`) | Data asli | Kosong pada 73,2% kunjungan di periode analisis |
| `staff_count` | int | Jumlah inisial teknisi yang tercatat (0-3) | Turunan | Bernilai 0 bila `staff_tags` adalah `Tidak tercatat` |
| `base_price_idr` | int | Harga dasar layanan dalam Rupiah | Data asli | 0 bila harga tidak tercatat atau gratis |
| `travel_fee_idr` | int | Nominal uang jalan Home Service dalam Rupiah | Data asli | Baru mulai tercatat di kalender sejak Januari 2026 |
| `total_price_idr` | int | Total nilai pesanan tercatat (`base_price_idr + travel_fee_idr` atau angka setelah `=`) | Data asli | Nilai < Rp 50.000 (2 baris) diubah ke 0 dan `missing_price` |
| `price_status` | string | Status pencatatan harga (`explicit_priced`, `missing_price`, `explicit_free_foc`, `free_service_paid_travel`) | Turunan | Gunakan `explicit_priced` saat menghitung rata-rata/median harga |
| `lead_time_days` | int | Selisih hari antara `appointment_date` dan tanggal pembuatan event (`CREATED`) | Turunan | Nilai negatif berarti jadwal baru dicatat setelah pengerjaan |
| `event_role` | string | Klasifikasi peran blok kalender (misalnya `verified_single_booking`) | Turunan | Hanya memuat peran kunjungan pelanggan unik |
| `in_analysis_window` | bool | `True` bila berada dalam 54 minggu penuh (`2025-11-03` s.d. `2026-11-15`) | Turunan | Filter `True` untuk menyamakan angka dengan notebook 01 |

---

## 2. `output/fullstack/glaz_benchmarks.json`

Berisi angka acuan historis periode 3 Nov 2025 sampai 15 Nov 2026 (478 kunjungan, 54 minggu) untuk tim Full-Stack.

| Key | Tipe | Arti | Sumber | Catatan |
| :--- | :--- | :--- | :--- | :--- |
| `periode` | object | Tanggal `mulai` dan `selesai` periode analisis | Turunan | `2025-11-03` sampai `2026-11-15` |
| `n_kunjungan` | int | Total kunjungan bersih dalam periode | Data asli | 478 |
| `n_minggu` | int | Jumlah minggu penuh | Turunan | 54 |
| `rata2_booking_per_minggu` | float | Rata-rata kunjungan per minggu | Turunan | 8,85 |
| `std_booking_per_minggu` | float | Simpangan baku kunjungan per minggu | Turunan | 2,86 |
| `porsi_hari` | object | Proporsi kunjungan Senin sampai Minggu (total = 1,0) | Turunan | Dipakai juga untuk memecah forecast mingguan ke harian |
| `jam_tersibuk` | object | 3 jam mulai terbanyak beserta jumlah kunjungan | Data asli | Dari `verified_single_booking` |
| `porsi_home_service` | float | Persentase kunjungan Home Service (%) | Turunan | 78,66% |
| `porsi_layanan` | object | Persentase jumlah kunjungan tiap kategori layanan (%) | Turunan | Total 100,03% karena pembulatan satu desimal; bukan 100% persis |
| `median_nilai_order_idr` | int | Median total harga pesanan berharga (Rp) | Data asli | Rp 1.800.000 (339 pesanan) |
| `rata2_nilai_order_idr` | int | Rata-rata total harga pesanan berharga (Rp) | Data asli | Rp 1.738.746 (339 pesanan) |
| `median_uang_jalan_idr` | int | Median uang jalan pada pesanan yang dikenai uang jalan (Rp) | Data asli | Rp 100.000 (89 pesanan) |
| `kelengkapan_pct` | object | Persentase kelengkapan tiap field utama di kalender (%) | Turunan | Menjadi acuan perbaikan kualitas data aplikasi |
| `estimasi_biaya_teknisi` | object | Ringkasan aturan bayar per teknisi (`aturan`, `komisi_default`), `median_per_teknisi_per_pekerjaan_idr`, `n_pekerjaan_teknisi_tercatat`, `rata2_teknisi_per_pekerjaan`, `median_total_per_pekerjaan_idr`, `median_porsi_order_pct`, dan `asumsi_uang_jalan_teknisi_sama_dengan_kalender` | Turunan | Rumus per teknisi: Rp 50.000 + Rp 7.000/km (>10 km) + komisi 5% nilai layanan (tidak dibagi antar teknisi) |
| `porsi_maintenance` | float | Proporsi kunjungan Maintenance Wash (0-1) | Turunan | 0,1904 (19,04%) |
| `catatan` | array | Catatan singkat batasan angka acuan | Turunan | Untuk konteks tampilan dasbor |

---

## 3. `output/fullstack/demo_riwayat_mingguan.csv`

Ringkasan 54 minggu penuh GLAZ.ID (`2025-11-03` sampai `2026-11-15`) tanpa data pribadi pelanggan. Bisa dipakai sebagai data pengisi awal demo aplikasi (dengan persetujuan owner) dan menjadi input validasi notebook 02.

| Kolom | Tipe | Arti | Sumber | Catatan |
| :--- | :--- | :--- | :--- | :--- |
| `week_start` | date | Hari Senin awal minggu (`YYYY-MM-DD`) | Turunan | 54 minggu berurutan tanpa celah |
| `bookings` | int | Total kunjungan bersih di minggu tersebut | Data asli | Tidak ada minggu bernilai 0 |
| `maintenance_bookings` | int | Jumlah kunjungan berkategori `Maintenance Wash` | Data asli | Bagian dari `bookings` |
| `revenue_logged_idr` | int | Jumlah `total_price_idr` yang tercatat di kalender minggu itu | Data asli | Total 54 minggu Rp 589.485.000; Rp 589.435.000 bila hanya pesanan dengan layanan berbayar (339 pesanan). Selisih Rp 50.000 adalah uang jalan pada satu layanan gratis |
| `priced_bookings` | int | Banyaknya kunjungan di minggu tersebut yang harganya tercatat | Data asli | Untuk melihat kelengkapan pencatatan harga mingguan |

---

## 4. `output/genai/proxy_weekly_panel.csv` dan `output/genai/glaz_weekly_validation.csv`

Keduanya memiliki skema kolom yang identik (15 kolom) tanpa nilai kosong.
- `proxy_weekly_panel.csv`: 2.004 baris dari 8 bengkel kendaraan penumpang Kota Cincinnati (`train`: 1.540 baris, `test`: 406 baris, `test_toko_baru`: 58 baris).
- `glaz_weekly_validation.csv`: **46 baris** data asli GLAZ.ID (`split = glaz_validation`, target minggu `2025-12-29` sampai `2026-11-09`). Di `demo_riwayat_mingguan.csv` terdapat 54 minggu ekspor; 8 minggu pertama dipakai sebagai warm-up fitur sehingga yang dievaluasi berjumlah 46 minggu.

| Kolom | Tipe | Arti | Sumber | Catatan |
| :--- | :--- | :--- | :--- | :--- |
| `shop` | string | Nama bengkel (8 bengkel Cincinnati atau `GLAZ.ID`) | Data publik / Data asli | **Jangan dipakai sebagai fitur model** |
| `week_start` | date | Senin awal minggu referensi $t$ | Turunan | Seluruh informasi fitur berasal dari minggu $\le t$ |
| `target_week_start` | date | Senin awal minggu yang diprediksi ($t + 7$ hari) | Turunan | Menjadi dasar pemotongan waktu `train`/`test` |
| `split` | string | Partisi evaluasi (`train`, `test`, `test_toko_baru`, `glaz_validation`) | Turunan | Pembagian kronologis mulai `2022-05-16` |
| `bookings` | int | Jumlah pekerjaan/booking pada minggu $t$ | Data publik / Data asli | Boleh 0 pada bengkel kecil Cincinnati |
| `maintenance_bookings` | int | Jumlah pekerjaan `PM` (Cincinnati) atau `Maintenance Wash` (GLAZ.ID) pada minggu $t$ | Data publik / Data asli | Bagian dari `bookings` |
| `roll4_bookings` | float | Rata-rata `bookings` 4 minggu terakhir sampai minggu $t$ | Turunan | Dipakai untuk mengembalikan prediksi rasio ke jumlah booking |
| `roll8_bookings` | float | Rata-rata `bookings` 8 minggu terakhir sampai minggu $t$ | Turunan | Jangkar tren jangka menengah |
| `ratio_last_week` | float | `log1p(bookings) - log1p(roll4_bookings)` | Turunan | Fitur 1: posisi minggu terakhir dibanding rata-rata 4 minggu |
| `ratio_trend_4v8` | float | `log1p(roll4_bookings) - log1p(roll8_bookings)` | Turunan | Fitur 2: arah tren 4 minggu dibanding 8 minggu |
| `maintenance_share_4w` | float | `sum(maintenance 4w) / sum(bookings 4w)` (0 jika pembagi 0) | Turunan | Fitur 3: porsi servis berkala 4 minggu terakhir |
| `holiday_this_week` | int | 1 jika ada hari libur Senin-Jumat di minggu $t$, 0 jika tidak | Turunan | Fitur 4: libur federal AS (Cincinnati) / SKB 3 Menteri (GLAZ.ID) |
| `holiday_next_week` | int | 1 jika ada hari libur Senin-Jumat di minggu $t+1$, 0 jika tidak | Turunan | Fitur 5: diketahui di muka dari kalender resmi |
| `target_bookings` | int | Jumlah booking aktual pada minggu $t+1$ | Data publik / Data asli | Dipakai untuk menghitung MAE dan WAPE |
| `target_log_ratio` | float | `log1p(target_bookings) - log1p(roll4_bookings)` | Turunan | Target pelatihan agar bebas skala antar bengkel |

---

## 5. `output/genai/baseline_results.csv`

Tabel 9 baris yang mencatat skor pembanding pada tiga set uji (`test`, `test_toko_baru`, `glaz_validation`).

| Kolom | Tipe | Arti | Sumber | Catatan |
| :--- | :--- | :--- | :--- | :--- |
| `dataset` | string | Nama set evaluasi (`test`, `test_toko_baru`, `glaz_validation`) | Turunan | Sesuai nilai `split` |
| `model` | string | Nama pembanding (`naive_minggu_lalu`, `naive_rata2_4minggu`, `uji_kelayakan_linear`) | Turunan | Regresi linear hanya uji kelayakan, bukan model akhir |
| `mae` | float | Mean Absolute Error dalam satuan jumlah booking | Turunan | Makin kecil makin baik |
| `wape` | float | Weighted Absolute Percentage Error (`sum(|err|) / sum(aktual)`), skala 0-1 | Turunan | 0,27 berarti 27%; aman saat ada minggu bernilai 0 |
| `n_rows` | int | Jumlah baris minggu yang dievaluasi | Turunan | 406 (`test`), 58 (`test_toko_baru`), 46 (`glaz_validation`) |

---

## 6. `output/genai/feature_contract.json`

File JSON berisi spesifikasi format data awal untuk endpoint prakiraan tim Gen AI. Layanan aktif FastAPI (`ai/api_forecasting/`, `POST /v1/forecast`, versi kontrak `bookings-1.0-draft`) dibangun di atas kontrak ini dengan model `hgb_3_fitur` (3 fitur non-libur), menerima field tambahan opsional (`priced_bookings`, `hari_libur`), serta menambahkan field respons (`rentang_booking`, `avg_order_value_idr`, `rentang_revenue`, `tingkat_keyakinan`, `peringatan`, `ringkasan`). Backend Spring Boot memanggil endpoint tersebut lewat `POST /api/ai/forecast` (manual) atau `POST /api/ai/forecast/auto` (otomatis).

| Key | Tipe | Arti | Sumber | Catatan |
| :--- | :--- | :--- | :--- | :--- |
| `description` | string | Ringkasan tujuan file | Turunan | Acuan integrasi REST API |
| `data_sources` | object | Sumber data proxy dan data validasi | Data publik / Data asli | Dicantumkan untuk sitasi README |
| `week_definition` | string | Definisi minggu (`Monday-Sunday`) | Turunan | Harus konsisten antara SQL backend dan FastAPI |
| `min_history_weeks` | int | Jumlah minimal minggu riwayat penuh yang dikirim backend | Turunan | 8 minggu |
| `features` | array | Daftar 5 kandidat fitur beserta arti dan rumusnya | Turunan | Dihitung dari `weekly_history`; model produksi `hgb_3_fitur` memakai 3 fitur non-libur |
| `target`, `inverse_formula` | string | Nama target dan rumus balik ke jumlah booking | Turunan | `max(0, expm1(log1p(roll4) + pred))` |
| `revenue_estimate` | string | Rumus perkiraan pendapatan mingguan (Rp) | Turunan | Prediksi booking x rata-rata nilai order 8 minggu terakhir |
| `daily_estimate` | object | Proporsi harian GLAZ.ID (Senin-Minggu) | Data asli | Untuk memecah forecast mingguan menjadi estimasi harian |
| `holiday_calendar_id`, `holiday_rule` | array / string | Daftar tanggal libur Indonesia 2025-2026 dan aturan Senin-Jumat | Data publik (SKB 3 Menteri) | Berlaku sampai 2026-12-31; perlu diperbarui tiap tahun kalender baru |
| `holiday_calendar_valid_through` | string | Batas akhir berlakunya daftar libur | Turunan | `2026-12-31`; forecast setelah tanggal itu tidak memakai libur baru sampai daftar diperbarui |
| `request_example`, `response_example` | object | Contoh payload permintaan dan balasan memakai 8 minggu asli GLAZ.ID | Data asli / Turunan | Sudah diverifikasi hitung ulang fiturnya di notebook 02; `estimated_revenue_idr` dibulatkan ke Rp 1.000 dan `daily_estimate` bisa berbeda ±0,02 karena pembulatan |
| `notes_for_genai` | array | Catatan evaluasi dan perbandingan model untuk tim Gen AI | Turunan | Termasuk catatan arah efek hari libur di GLAZ.ID |
