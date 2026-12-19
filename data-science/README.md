# Data Science GLAZ.ID (Tim Capstone A26-CS030)

Folder ini berisi seluruh pekerjaan jalur Data Science untuk capstone Sentralisasi Pengelolaan Data Operasional dan Keuangan GLAZ.ID. Fokus utamanya ada dua: mengaudit dan menganalisis riwayat booking asli GLAZ.ID dari Google Calendar untuk mendukung aplikasi tim Full-Stack, serta menyiapkan dataset mingguan bersih dari data publik bengkel kendaraan agar tim Gen AI dapat melatih dan membandingkan model peramalan booking.

Seluruh hasil analisis sudah dijalankan dan tersimpan di dalam notebook maupun folder `output/`. Submission berupa ZIP seluruh repositori GitHub melalui tombol **Code** lalu **Download ZIP**, bukan ZIP folder `data-science/` saja. File mentah `.ics` di `data/raw/private/` dikecualikan lewat `.gitignore`.

## Struktur folder

```text
data-science/
  01_analisis_data_glaz.ipynb         Audit & EDA data Google Calendar asli GLAZ.ID
  02_persiapan_data_forecast.ipynb    Persiapan panel data publik, fitur, baseline, & uji GLAZ.ID
  glaz_utils.py                       Fungsi bantu parsing kalender dan pembentukan fitur
  requirements.txt                    Daftar pustaka Python yang dipakai
  README.md                           Dokumen panduan ini
  DATA_DICTIONARY.md                  Kamus data untuk seluruh file keluaran
  data/
    raw/
      cincinnati_fleet_workorders.csv Salinan data publik Cincinnati (diunduh Des 2026)
      private/                        Diabaikan .gitignore (file .ics asli tidak masuk repo)
  output/
    glaz_kunjungan_bersih.csv         Kunjungan bersih GLAZ.ID tanpa PII (490 baris)
    fullstack/
      business_rules.md               Aturan bisnis & rumus pembayaran teknisi
      kpi_definitions.md              Definisi KPI dasbor dan query SQL V2
      glaz_benchmarks.json            Angka acuan historis untuk dasbor
      demo_riwayat_mingguan.csv       Ringkasan mingguan (54 minggu) untuk data demo opsional
    genai/
      proxy_weekly_panel.csv          Panel 8 bengkel kendaraan penumpang (2.004 baris)
      glaz_weekly_validation.csv      Data validasi asli GLAZ.ID (46 baris)
      baseline_results.csv            Skor baseline naive dan uji kelayakan linear
      feature_contract.json           Format request/response API dan daftar fitur
```

## Cara menjalankan

1. Gunakan Python 3.13 (diuji pada 3.13.2) dan virtual environment:
   ```bash
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements.txt
   ```
2. Buka notebook dengan kernel `.venv` (VS Code atau Jupyter). Jalankan `02_persiapan_data_forecast.ipynb` dari dalam folder `data-science/`; notebook ini memakai output yang sudah tersimpan dan bisa dijalankan tanpa file `.ics`.
3. `01_analisis_data_glaz.ipynb` hanya bisa dijalankan ulang oleh pemilik data karena membutuhkan `data/raw/private/glazdetailing@gmail.com.ics` yang tidak disertakan di repositori. Reviewer tetap dapat membaca seluruh output tersimpan; notebook 02 sepenuhnya reproducible.
4. Catatan privasi: file mentah `.ics` berisi nama, nomor HP, dan alamat pelanggan. File itu tidak diunggah ke repositori; penyamaran dilakukan saat pemrosesan di notebook 01. Output yang tersimpan sudah bebas PII.
5. Data publik Cincinnati sudah tersimpan di `data/raw/cincinnati_fleet_workorders.csv`; bila file tersebut dihapus, notebook 02 akan mengunduhnya kembali dari portal terbuka Kota Cincinnati.

## Checklist sebelum mengunduh ZIP submission

1. Commit dan push seluruh perubahan ke branch `main`, lalu unduh seluruh repositori dari GitHub melalui tombol **Code** lalu **Download ZIP**.
2. Buka ZIP hasil unduhan dan pastikan `data-science/data/raw/private/` tidak ada.
3. Pastikan `__pycache__/` dan `.ipynb_checkpoints/` tidak ikut ter-commit.

## Sumber data

1. **Data primer UMKM:** Ekspor Google Calendar operasional GLAZ.ID (902 blok event, Agustus 2025 sampai November 2026), digunakan atas izin pemilik GLAZ.ID. Nama, nomor telepon, alamat rinci, dan tautan peta disamarkan saat diproses di notebook; file `.ics` mentah tidak diunggah.
2. **Data publik (proxy peramalan):** City of Cincinnati Fleet Preventative Maintenance & Repair Work Orders (`https://data.cincinnati-oh.gov/resource/2a8x-bxjm`), diunduh Desember 2026 (109.137 work order yang selesai sejak 2018-01-01).

## Panduan untuk tim Full-Stack

- Baca [output/fullstack/business_rules.md](output/fullstack/business_rules.md) untuk acuan skema pembayaran penuh per teknisi (`Rp50.000` upah dasar, uang jalan `>10 km`, dan komisi default `5%` dari nilai layanan yang bisa diubah owner) serta kewajiban mencatat teknisi pada tiap booking.
- Gunakan [output/fullstack/kpi_definitions.md](output/fullstack/kpi_definitions.md) sebagai acuan rumus dan 12 query SQL dasbor untuk skema produksi **MySQL V2** (`backend/Skema database markdown/glazid_mysql_v2.sql`, 16 tabel).
- Ambil angka acuan historis (rata-rata 8,85 booking/minggu, porsi Home Service 78,7%, porsi hari dalam seminggu) dari `output/fullstack/glaz_benchmarks.json`.
- `output/fullstack/demo_riwayat_mingguan.csv` menyediakan 54 minggu angka agregat bebas PII untuk pengisi awal dasbor demo (`APP_SEED_DEMO_BOOKINGS=true`; bawaan produksi `APP_SEED_DEMO_WEEKS=8`, isi `0` untuk memuat seluruh 54 minggu).

## Panduan untuk tim Gen AI

- Latih dan bandingkan model memakai `output/genai/proxy_weekly_panel.csv` dengan partisi waktu di kolom `split` (`train`: 1.540 baris, `test`: 406 baris, `test_toko_baru`: 58 baris). Jangan diacak dan jangan masukkan kolom `shop` sebagai fitur.
- Gunakan `output/genai/glaz_weekly_validation.csv` (46 baris minggu evaluasi dari 54 minggu ekspor setelah 8 minggu pertama dipakai sebagai warm-up fitur) sebagai uji lapangan tambahan.
- Jadikan `output/genai/baseline_results.csv` sebagai pembanding minimal (terutama `naive_rata2_4minggu`).
- Evaluasi dengan MAE dan WAPE, bukan MAPE, karena beberapa bengkel kecil memiliki minggu dengan 0 pekerjaan.
- Bandingkan minimal 2 arsitektur model (`ai/training_ML_LLM/Training_ML_LLM.ipynb` membandingkan `Ridge` vs `HistGradientBoostingRegressor` pada `target_log_ratio`, lalu menguji pelepasan fitur hari libur saat validasi ke `glaz_validation`).
- Kontrak dasar DS berada di `output/genai/feature_contract.json`. Pada layanan aktif FastAPI (`ai/api_forecasting/`, `POST /v1/forecast`, kontrak `bookings-1.0-draft`), backend mengirim `target_week_start`, minimal 8 minggu `weekly_history` (termasuk field opsional `priced_bookings`), dan opsional `hari_libur`. Model `hgb_3_fitur` memakai 3 fitur non-libur dan hanya mencatat `hari_libur` di `catatan_libur` (`dipakai_mengubah_angka: false`). Route backend Spring Boot adalah `POST /api/ai/forecast`, `POST /api/ai/forecast/auto`, dan `POST /api/ai/rag/ask`.

## Bukti pemenuhan checklist Data Science (Main Quest)

| Item Checklist Data Science (Playbook hlm. 13-14) | Bukti Implementasi |
|---|---|
| Identifikasi masalah UMKM dan peran data dalam solusi | `01_analisis_data_glaz.ipynb` bagian Latar Belakang |
| Perumusan pertanyaan bisnis yang dijawab dengan data | 3 pertanyaan bisnis di `01_analisis_data_glaz.ipynb` dan 3 pertanyaan teknis di `02_persiapan_data_forecast.ipynb` |
| Data wrangling lengkap (Gathering, Assessing, Cleaning) terdokumentasi | `01_analisis_data_glaz.ipynb` (Assessing 10 poin, Cleaning 6 tahap + funnel) dan `02_persiapan_data_forecast.ipynb` (funnel penyaringan) |
| Analisis menjawab pertanyaan bisnis beserta penjelasan | `01_analisis_data_glaz.ipynb` bagian EDA, Visualization & Explanatory Analysis (Pertanyaan 1-3), dan Analisis Lanjutan |
| Temuan dan rekomendasi yang mudah dipahami | `01_analisis_data_glaz.ipynb` bagian Conclusion dan Rekomendasi |
| Data dan hasil analisis dapat dipakai tim lain beserta panduan | Folder `output/fullstack/`, `output/genai/`, `DATA_DICTIONARY.md`, dan panduan di README ini |
| Pemeriksaan ketepatan data sebelum dipakai | Uji parser 7 kasus di NB01, cek ulang jam mulai dan nilai kosong pasca-cleaning, verifikasi hitung ulang fitur payload di NB02, serta uji langsung ke data asli GLAZ.ID |
| Kepatuhan terhadap larangan (sumber jelas, label data publik, tidak overclaim, tanpa PII) | Sumber dikutip, data publik dilabeli, keterbatasan dicatat di kedua notebook, ID pelanggan anonim berurutan, dan file `.ics` dikecualikan lewat `.gitignore` |

## Perubahan dari Project Plan

| Rencana di Project Plan | Yang Dikerjakan Sekarang | Alasan Perubahan |
|---|---|---|
| Scaling data kalender ke 5.000-10.000 baris sintetis | Memakai data publik 8 bengkel kendaraan penumpang Kota Cincinnati (2.004 baris mingguan) | Arahan advisor teknikal (30 Nov 2026) agar tidak bergantung pada asumsi data sintetis |
| Fitur sintetis `chemical_usage_ml` dan `vehicle_size_multiplier` | Tidak dibuat | Data inventaris bahan tidak pernah dicatat UMKM, dan 91,0% kunjungan historis tidak mencantumkan ukuran kendaraan |
| Fitur `travel_fee_km` dan `lead_time` | Aturan uang jalan didokumentasikan untuk Full-Stack; `lead_time_days` dihitung di data bersih | Jarak km tidak tercatat di kalender; nominal uang jalan baru tercatat sejak Januari 2026 |
| Dasbor Streamlit mandiri | Tidak dikerjakan | Fitur tambahan opsional; prioritas difokuskan ke kelengkapan data aplikasi web utama Full-Stack |
| Perbandingan model dan ekspor `.pkl` oleh DS | DS menyiapkan data, fitur, baseline, dan uji kelayakan linear; perbandingan model akhir oleh tim Gen AI | Menghindari tumpang tindih dengan tugas wajib tim Gen AI di Playbook |
| Target peramalan pendapatan mingguan (Rupiah) | Target diubah ke jumlah booking mingguan; pendapatan diestimasi dari booking x rata-rata order 8 minggu terakhir | Harga GLAZ.ID bertipe fix rate sedangkan data publik Cincinnati mencatat biaya internal USD |
| Pembayaran teknisi hanya komisi 5% + uang jalan | Setiap teknisi menerima penuh: upah dasar Rp50.000 + uang jalan >10 km + komisi default 5% nilai layanan (bisa diubah owner) | Konfirmasi owner (10 Des 2026) setelah Project Plan dikumpulkan |

## Keterbatasan singkat

- Data kalender GLAZ.ID mencakup 54 minggu penuh (3 Nov 2025 sampai 15 Nov 2026) dengan 26,4% kunjungan tanpa harga (seluruh catatan 2025 belum memuat nominal) dan 73,2% tanpa inisial teknisi.
- Data publik Cincinnati berasal dari armada pemerintah kota AS; arah efek hari liburnya berbeda dari pelanggan ritel GLAZ.ID sehingga fitur hari libur dilepas dari angka prediksi produksi.
