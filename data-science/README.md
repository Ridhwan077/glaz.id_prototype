# Data Science GLAZ.ID (Tim Capstone A26-CS030)

Folder ini berisi seluruh pekerjaan jalur Data Science untuk proyek capstone Sentralisasi Pengelolaan Data Operasional dan Keuangan GLAZ.ID. Fokus utamanya ada dua: mengaudit dan menganalisis riwayat booking asli GLAZ.ID dari Google Calendar untuk mendukung aplikasi tim Full-Stack, serta menyiapkan dataset mingguan bersih dari data publik bengkel kendaraan agar tim Gen AI bisa melatih dan membandingkan model peramalan booking.

Seluruh hasil analisis sudah dijalankan dan disimpan di dalam notebook maupun folder `output/`. Dokumen internal (catatan keputusan, pertanyaan terbuka, draf Project Brief, dan catatan AI) dipindahkan ke `../_private/excluded/data-science/`. Submission berupa ZIP **seluruh repository GitHub** melalui tombol **Code → Download ZIP**, bukan ZIP folder `data-science/` saja. Folder `_private/` dan file mentah di `data/raw/private/` tidak masuk repo karena di-`.gitignore`.

## Struktur Folder

```text
data-science/
  01_analisis_data_glaz.ipynb         # Audit & EDA data Google Calendar asli GLAZ.ID
  02_persiapan_data_forecast.ipynb    # Persiapan panel data publik, fitur, baseline, & uji GLAZ.ID
  glaz_utils.py                       # Fungsi bantu parsing kalender dan pembentukan fitur
  requirements.txt                    # Daftar pustaka Python yang dipakai
  README.md                           # Dokumen panduan ini
  DATA_DICTIONARY.md                  # Kamus data untuk seluruh file keluaran
  data/
    raw/
      cincinnati_fleet_workorders.csv # Salinan data publik Cincinnati (diunduh Des 2026)
      private/                        # Diabaikan .gitignore (file .ics asli tidak masuk repo)
  output/
    glaz_kunjungan_bersih.csv         # Kunjungan bersih GLAZ.ID tanpa data pribadi (490 baris)
    fullstack/
      business_rules.md               # Aturan bisnis & rumus pembayaran teknisi
      kpi_definitions.md              # Definisi KPI dasbor dan query SQL
      glaz_benchmarks.json            # Angka acuan historis untuk dasbor
      demo_riwayat_mingguan.csv       # Ringkasan mingguan (54 minggu) untuk data demo opsional
    genai/
      proxy_weekly_panel.csv          # Panel 8 bengkel kendaraan penumpang (2.004 baris)
      glaz_weekly_validation.csv      # Data validasi asli GLAZ.ID (46 baris)
      baseline_results.csv            # Skor baseline naive dan uji kelayakan linear
      feature_contract.json           # Format request/response API dan daftar fitur
```

## Cara Menjalankan

1. Gunakan Python 3.13 (diuji pada 3.13.2) dan virtual environment:
   ```bash
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   ```
2. Buka notebook dengan kernel `.venv` (VS Code/Jupyter). Jalankan `02_persiapan_data_forecast.ipynb` dari dalam folder `data-science/`; notebook ini memakai output yang sudah tersimpan dan bisa dijalankan tanpa file `.ics`.
3. `01_analisis_data_glaz.ipynb` hanya bisa dijalankan ulang oleh pemilik data karena membutuhkan `data/raw/private/glazdetailing@gmail.com.ics` yang tidak disertakan. Reviewer cukup membaca output tersimpan; notebook 02 tetap reproducible.
4. Catatan privasi: file mentah `.ics` berisi nama, nomor HP, dan alamat pelanggan. File itu tidak diunggah ke repository; penyamaran dilakukan saat pemrosesan di notebook 01, bukan sebelum ekspor. Output yang disimpan sudah melalui penyamaran, tetapi file mentah tetap harus dijaga.
5. Data publik Cincinnati sudah tersimpan di `data/raw/cincinnati_fleet_workorders.csv`; bila file tersebut dihapus, notebook 02 akan mengunduhnya kembali secara otomatis dari portal terbuka Kota Cincinnati.

## Checklist Sebelum Mengunduh ZIP Submission

1. Commit dan push seluruh perubahan ke branch yang benar, lalu unduh **seluruh repository** dari GitHub melalui **Code → Download ZIP**. Jangan membuat ZIP manual hanya dari folder `data-science/` atau `MAIN/`; Playbook meminta ZIP repository.
2. Buka ZIP hasil unduhan dan pastikan `data-science/data/raw/private/` serta folder `_private/` tidak ada. Jika terpaksa membuat ZIP manual, jangan sertakan kedua folder itu; file `.ics` mentah tetap disimpan di mesin pemilik data.
3. Pastikan `__pycache__/` dan `.ipynb_checkpoints/` tidak ikut ter-commit; hapus cache sebelum commit jika perlu.

## Sumber Data

1. **Data primer UMKM:** Ekspor Google Calendar operasional GLAZ.ID (902 blok event, Agustus 2025 sampai November 2026), digunakan dengan izin pemilik GLAZ.ID. Nama, nomor telepon, alamat rinci, dan tautan peta disamarkan saat diproses di notebook; file `.ics` mentah tidak diunggah ke repository.
2. **Data publik (proxy peramalan):** *City of Cincinnati Fleet Preventative Maintenance & Repair Work Orders*, City of Cincinnati Open Data Portal (`https://data.cincinnati-oh.gov/resource/2a8x-bxjm`), diunduh Desember 2026 (109.137 work order yang selesai sejak 2018-01-01).

## Panduan untuk Tim Full-Stack

- Baca `output/fullstack/business_rules.md` sebelum memfinalisasi modul booking dan buku kas, terutama skema pembayaran penuh per teknisi (upah dasar Rp 50.000, uang jalan >10 km, dan komisi dari nilai layanan dengan persentase yang bisa diubah owner) serta kewajiban mencatat teknisi di tiap booking.
- Gunakan `output/fullstack/kpi_definitions.md` sebagai acuan rumus dan query SQL dasbor. Query ditulis untuk skema V2 (`backend/Skema database markdown/glazid_mysql_v2.sql`) yang cocok dengan entity `Booking.java`/`BookingStaff.java`. File `backend/glazid_mysql.sql` dan migrasi SQLite V1 masih memakai `final_price`; jangan menjalankan KPI di V1.
- Ambil angka acuan historis (rata-rata 8,85 booking/minggu, porsi Home Service 78,7%, porsi hari dalam seminggu) dari `output/fullstack/glaz_benchmarks.json`.
- Jika owner menyetujui pemakaian riwayat agregat sebagai pengisi awal dasbor demo, `output/fullstack/demo_riwayat_mingguan.csv` menyediakan 54 minggu angka agregat tanpa data pribadi pelanggan.

## Panduan untuk Tim Gen AI

- Latih dan bandingkan model memakai `output/genai/proxy_weekly_panel.csv` dengan pembagian waktu yang sudah tersedia di kolom `split` (`train`: 1.540 baris, `test`: 406 baris, `test_toko_baru`: 58 baris). Jangan diacak dan jangan masukkan kolom `shop` sebagai fitur.
- Gunakan `output/genai/glaz_weekly_validation.csv` (berisi **46 baris** minggu yang dievaluasi; berasal dari 54 minggu di `demo_riwayat_mingguan.csv` setelah 8 minggu pertama dipakai sebagai warm-up fitur) sebagai uji lapangan tambahan.
- Jadikan `output/genai/baseline_results.csv` sebagai pembanding minimal (terutama `naive_rata2_4minggu`).
- Evaluasi dengan MAE dan WAPE, bukan MAPE, karena beberapa bengkel kecil memiliki minggu dengan 0 pekerjaan.
- Bandingkan minimal 2 arsitektur model (di `ai/training_ML_LLM/Training_ML_LLM.ipynb`, tim Gen AI membandingkan `Ridge` vs `HistGradientBoostingRegressor` pada `target_log_ratio`, lalu menguji dampak penghapusan fitur hari libur saat validasi ke `glaz_validation`).
- Kontrak dasar DS berada di `output/genai/feature_contract.json` (5 kandidat fitur dan rumus balik ke booking/pendapatan/harian). Pada layanan aktif FastAPI tim Gen AI (`ai/api_forecasting/`, `POST /v1/forecast`, kontrak `bookings-1.0-draft`), backend mengirim `target_week_start`, minimal 8 minggu `weekly_history` (termasuk field opsional `priced_bookings`), dan opsional `hari_libur`; model terpasang (`hgb_3_fitur`) memakai 3 fitur non-libur, mencatat `hari_libur` hanya di `catatan_libur` (`dipakai_mengubah_angka: false`), serta mengembalikan `rentang_booking`, `avg_order_value_idr`, `rentang_revenue`, `tingkat_keyakinan`, `peringatan`, dan `ringkasan`. Route backend Spring Boot adalah `POST /api/ai/forecast` dan `POST /api/ai/forecast/auto`.

## Bukti Pemenuhan Checklist Data Science (Main Quest)

| Item Checklist Data Science (Playbook hlm. 13-14) | Bukti Implementasi |
| :--- | :--- |
| Identifikasi masalah UMKM dan peran data dalam solusi | `01_analisis_data_glaz.ipynb` bagian Latar Belakang |
| Perumusan pertanyaan bisnis yang dijawab dengan data | 3 pertanyaan bisnis di `01_analisis_data_glaz.ipynb` (Menentukan Pertanyaan Bisnis) dan 3 pertanyaan teknis di `02_persiapan_data_forecast.ipynb` |
| Data wrangling lengkap (Gathering, Assessing, Cleaning) terdokumentasi | `01_analisis_data_glaz.ipynb` (Gathering, Assessing 10 poin + ringkasan, Cleaning 6 tahap + tabel funnel) dan `02_persiapan_data_forecast.ipynb` (Gathering, Assessing, Cleaning + funnel) |
| Analisis menjawab pertanyaan bisnis beserta penjelasan | `01_analisis_data_glaz.ipynb` bagian EDA, Visualization & Explanatory Analysis (Pertanyaan 1-3), dan Analisis Lanjutan |
| Temuan dan rekomendasi yang mudah dipahami | `01_analisis_data_glaz.ipynb` bagian Conclusion dan Rekomendasi (untuk owner, aplikasi, dan penjadwalan) |
| Data dan hasil analisis dapat dipakai tim lain beserta panduan | Folder `output/fullstack/`, `output/genai/`, `DATA_DICTIONARY.md`, dan panduan di README ini; jalankan uji KPI pada database V2 sebelum deploy |
| Pemeriksaan ketepatan data sebelum dipakai | Uji parser 7 kasus di NB01, cek ulang jam mulai dan nilai kosong pasca-cleaning, verifikasi hitung ulang fitur payload di NB02, serta uji langsung ke data asli GLAZ.ID |
| Kepatuhan terhadap larangan (sumber jelas, label data publik, tidak overclaim, tanpa data pribadi) | Sumber data dikutip, data publik dilabeli, keterbatasan ditulis di kedua notebook, ID pelanggan anonim berurutan, dan file `.ics` dikecualikan lewat `.gitignore` |

## Perubahan dari Project Plan

| Rencana di Project Plan | Yang Dikerjakan Sekarang | Alasan Perubahan |
| :--- | :--- | :--- |
| Scaling data kalender ke 5.000-10.000 baris sintetis | Memakai data publik 8 bengkel kendaraan penumpang Kota Cincinnati (2.004 baris mingguan) | Arahan advisor teknikal agar tidak bergantung pada banyak asumsi data sintetis dan lebih mudah dipertanggungjawabkan |
| Fitur sintetis `chemical_usage_ml` dan `vehicle_size_multiplier` | Tidak dibuat | Data inventaris bahan kimia tidak pernah dicatat UMKM, dan 91,0% kunjungan dalam periode analisis tidak mencantumkan ukuran kendaraan |
| Fitur `travel_fee_km` dan `lead_time` | Aturan uang jalan didokumentasikan untuk Full-Stack; `lead_time_days` dihitung di data bersih | Jarak km tidak tercatat di kalender, sedangkan nominal uang jalan baru dicatat sejak Januari 2026 |
| Dasbor Streamlit mandiri | Tidak dikerjakan | Merupakan fitur tambahan (opsional); prioritas difokuskan ke kelengkapan data untuk aplikasi web utama Full-Stack |
| Perbandingan model dilakukan dan diekspor `.pkl` oleh DS | DS menyiapkan data, fitur, baseline, dan uji kelayakan linear; perbandingan model akhir oleh tim Gen AI | Menghindari tumpang tindih dengan tugas wajib tim Gen AI di Playbook (membangun dan membandingkan minimal 2 model) |
| Target peramalan pendapatan mingguan (Rupiah) | Target diubah ke jumlah booking mingguan; pendapatan diestimasi dari booking x rata-rata order 8 minggu terakhir | Harga GLAZ.ID bersifat fix rate dan data publik Cincinnati adalah biaya internal USD, bukan pendapatan ritel |
| Pembayaran teknisi hanya komisi 5% + uang jalan | Setiap teknisi menerima penuh: upah dasar Rp 50.000 + uang jalan >10 km + komisi dari nilai layanan (default 5%, bisa diubah owner) | Konfirmasi owner (10 Des 2026) setelah Project Plan dikumpulkan |

## Keterbatasan Singkat

- Data kalender GLAZ.ID hanya mencakup 54 minggu utuh (3 Nov 2025 - 15 Nov 2026) dengan 26,4% kunjungan tanpa harga dan 73,2% tanpa inisial teknisi.
- Data publik Cincinnati berasal dari armada pemerintah kota AS; arah efek hari libur kerjanya berbeda dari jasa konsumen GLAZ.ID, sehingga tim Gen AI perlu menguji variasi fitur saat validasi di data GLAZ.ID.
- Daftar hal yang masih menunggu konfirmasi owner dan tim disimpan sebagai dokumen internal di luar folder submission.
