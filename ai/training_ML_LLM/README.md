# Prakiraan Booking Mingguan Bengkel

Memprediksi jumlah booking minggu depan untuk bengkel auto detailing **GLAZ.ID Auto Care** (studio dan home service). Model dilatih pada data proxy 8 bengkel kecil Cincinnati (split `train`, 1.540 baris) dan divalidasi pada data riil GLAZ.ID (`glaz_weekly_validation.csv`, 46 baris). Notebook eksperimen: `Training_ML_LLM.ipynb`.

## Permasalahan, pengguna sasaran, & penanganan sebelumnya

- **Permasalahan:** Permintaan booking mingguan GLAZ.ID berfluktuasi (rata-rata 8,85 booking/minggu, simpangan baku 2,86), didominasi home service (78,7%) dan akhir pekan (38,9%) dengan kapasitas terbatas 3 teknisi. Tanpa proyeksi permintaan mingguan, penjadwalan tenaga kerja dan perkiraan arus kas sulit disiapkan sejak awal minggu.
- **Pengguna sasaran:** Pemilik GLAZ.ID (**Mas Jovanca & Mas Deandre**) yang membaca prakiraan jumlah booking, rentang 80%, dan estimasi pendapatan pada tab **Keuangan, sub-tab Prakiraan & Proyeksi** di aplikasi web.
- **Penanganan sebelumnya:** Pemilik memperkirakan ramai-sepinya minggu mendatang secara manual dari tumpukan chat WhatsApp, blok Google Calendar, dan ingatan pribadi, tanpa agregasi mingguan terstruktur maupun estimasi rentang risiko.

## Sumber data, pustaka, & kepatuhan

### Dataset

| Sumber Data | Jenis | Fungsi |
|---|---|---|
| City of Cincinnati Open Data - Fleet Preventative Maintenance & Repair Work Orders (`2a8x-bxjm`, https://data.cincinnati-oh.gov/Thriving-Neighborhoods/Fleet-Preventative-Maintenance-Repair-Work-Orders/2a8x-bxjm/about_data) | Data publik | Panel proxy pelatihan dan uji silang model peramalan booking mingguan (8 bengkel kecil, 2.004 baris). |
| Ekspor Google Calendar operasional GLAZ.ID | Data primer UMKM (anonim) | Validasi lapangan model (46 minggu) dan analisis pola layanan. File `.ics` mentah tidak diunggah ke repositori. |

### Pustaka & API utama

- Pemodelan dan data: `scikit-learn==1.6.1`, `numpy==2.2.6`, `pandas==2.2.3`, `scipy==1.17.1`, `joblib==1.6.0`, `pydantic==2.14.4`.
- Ringkasan naratif & RAG (layanan serving `ai/api_forecasting`): `google-genai==3.9.0` (`gemini-3.5-flash-lite` dan `gemini-embedding-001`), `fastapi==0.168.0`, `chromadb>=0.6.0`, `faiss-cpu>=1.9.0`, `sentence-transformers>=3.3.0`.

### Kepatuhan data

- Dataset publik digunakan sesuai ketentuan akses terbuka sumber aslinya.
- Data internal GLAZ.ID digunakan atas izin pemilik dengan anonimisasi PII (tanpa nama, nomor HP, atau alamat rinci di repositori).
- Model utama dilatih sendiri dengan `scikit-learn` (tanpa AutoML, tanpa TensorFlow Hub, dan LLM tidak menggantikan prediksi angka).

## Artefak model (Google Drive)

Artefak hasil pelatihan (`model_hgb_3_fitur.joblib`, model pembanding HGB 5 fitur dan Ridge 3/5 fitur, `model_sepi.joblib`, skema kontrak JSON, katalog peringatan, dan parameter prakiraan) tersedia di Google Drive (akses Viewer untuk `capstone@student.devacademy.id`):

- Folder Google Drive Model ML: https://drive.google.com/drive/folders/1p_d77mbx15-5-nty5BgzslqqDmXqyToW?usp=drive_link

## Tahapan preprocessing data

1. **Agregasi & pembersihan riwayat mingguan:** Seluruh transaksi berstatus `DONE` dikelompokkan per minggu kalender **Senin-Minggu** (`week_start` wajib hari Senin) dan minggu tanpa order diisi `0` agar tidak ada celah waktu.
2. **Pembentukan fitur bebas skala (`log1p`):** Dari jendela 8 minggu terakhir, dihitung rata-rata 4 minggu (`roll4`) dan 8 minggu (`roll8`), lalu dibentuk 3 fitur produksi (`ratio_last_week = log1p(last_week) - log1p(roll4)`, `ratio_trend_4v8 = log1p(roll4) - log1p(roll8)`, dan `maintenance_share_4w = sum(maintenance 4w) / sum(bookings 4w)`). Target pelatihan adalah `target_log_ratio = log1p(target_bookings) - log1p(roll4)` agar model yang dilatih pada bengkel proxy dapat ditransfer ke skala GLAZ.ID.
3. **Pelepasan fitur hari libur AS:** Fitur `holiday_this_week` dan `holiday_next_week` dilepas dari model produksi karena hari libur menurunkan volume bengkel armada pemerintah AS (`0,874x`), tetapi sedikit menaikkan volume ritel GLAZ.ID (`1,084x`). Pada FastAPI, hari libur tetap dicatat di `catatan_libur` tanpa mengubah angka prediksi.
4. **Standardisasi fitur:** Khusus kandidat linear (`ridge_3_fitur`, `ridge_5_fitur`), diterapkan `StandardScaler` di dalam `sklearn.pipeline.Pipeline` sebelum `Ridge(alpha=30)` agar penalti L2 setara antar fitur.

## Konfigurasi yang dibandingkan

| Konfigurasi | Algoritma | Jumlah fitur |
|---|---|---|
| `ridge_3_fitur` | Ridge (`alpha=30`, dengan standardisasi) | 3 |
| `ridge_5_fitur` | Ridge (`alpha=30`, dengan standardisasi) | 5 |
| `hgb_3_fitur` | HistGradientBoosting | 3 |
| `hgb_5_fitur` | HistGradientBoosting | 5 |
| `naive_roll4` (baseline) | Rata-rata booking 4 minggu, tanpa pelatihan | - |

- **3 fitur:** `ratio_last_week`, `ratio_trend_4v8`, `maintenance_share_4w`
- **5 fitur:** 3 fitur di atas ditambah `holiday_this_week` dan `holiday_next_week`
- **Parameter HGB:** `max_depth=3`, `learning_rate=0.05`, `max_iter=150`, `min_samples_leaf=40`, `l2_regularization=1.0`, `random_state=0`

## Metrik

- **WAPE** (metrik utama) = `sum(|aktual - prediksi|) / sum(aktual)`
- **MAE** = rata-rata selisih absolut dalam satuan booking

Untuk keduanya, **makin kecil makin baik**.

## Hasil

### Validasi berurutan (time-series CV, 5 lipatan)

Dihitung dari data latih. Skor diukur pada bengkel kecil (tanpa `LIGHT CAR SHOP`).

| Model | L1 | L2 | L3 | L4 | L5 | Rata-rata WAPE |
|---|---|---|---|---|---|---|
| `ridge_5_fitur` | 0,3328 | 0,3713 | 0,3285 | 0,3658 | 0,3322 | **0,3461** |
| `ridge_3_fitur` | 0,3431 | 0,3831 | 0,3404 | 0,3759 | 0,3412 | 0,3567 |
| `hgb_5_fitur` | 0,3461 | 0,3878 | 0,3411 | 0,3720 | 0,3462 | 0,3586 |
| `naive_roll4` | 0,3450 | 0,3825 | 0,3420 | 0,3750 | 0,3640 | 0,3617 |
| `hgb_3_fitur` | 0,3461 | 0,3985 | 0,3472 | 0,3896 | 0,3543 | 0,3671 |

### Data uji (WAPE / MAE)

| Model | Police District 1-4 (232 baris) | Toko baru (58 baris) | GLAZ.ID (46 baris) |
|---|---|---|---|
| `ridge_3_fitur` | 0,3222 / 3,571 | 0,3877 / 3,248 | 0,2648 / 2,406 |
| `ridge_5_fitur` | 0,3240 / 3,591 | 0,3869 / 3,242 | 0,2701 / 2,454 |
| `hgb_3_fitur` | 0,3272 / 3,626 | **0,3682 / 3,086** | **0,2610 / 2,372** |
| `hgb_5_fitur` | 0,3266 / 3,620 | 0,3743 / 3,136 | 0,2763 / 2,511 |
| `naive_roll4` | **0,3197 / 3,543** | 0,4110 / 3,444 | 0,2727 / 2,478 |

## Model terpilih: `hgb_3_fitur`

Model dipilih bersama tim DS dengan prioritas **kinerja pada data di luar data latih**, terutama di luar dataset proxy:

1. **Terbaik pada GLAZ.ID** (di luar data latih): WAPE `0,2610` dan MAE `2,372`, dibandingkan baseline `0,2727` dan `2,478`.
2. **Terbaik pada toko baru:** WAPE `0,3682` dan MAE `3,086`, dibandingkan baseline `0,4110` dan `3,444`.
3. **Memenuhi aturan fitur produksi**, karena tidak memakai fitur hari libur.

## Keterbatasan

- Pada time-series CV, `hgb_3_fitur` paling lemah (`0,3671`), termasuk di bawah baseline (`0,3617`).
- Pada Police District 1-4, model ini juga sedikit di bawah baseline (`0,3272` vs `0,3197`).
- Di GLAZ.ID, selisih WAPE dengan `ridge_3_fitur` hanya `0,0038` pada 46 baris; uji signifikansi belum dilakukan.
- Karena data toko baru dan GLAZ.ID ikut dipakai saat memilih model, skornya bukan estimasi yang sepenuhnya independen. Performa perlu dipantau ulang saat data baru terkumpul.

## Status implementasi

- Di dalam notebook latihan (`Training_ML_LLM.ipynb`, section 13), demonstrasi fungsi `prakiraan_minggu_depan` menampilkan mode baseline cadangan (`PREDIKTOR = None`, rata-rata 4 minggu) sebagai contoh aturan pengaman.
- Pada layanan produksi REST API (`ai/api_forecasting/app/predictor.py`), sistem memuat dan melayani model terpilih `model_hgb_3_fitur.joblib` (`scikit-learn==1.6.1`) melalui endpoint `POST /v1/forecast`, dilengkapi ringkasan Gemini ber-guardrail dan fallback template.

## Eksperimen tambahan (Side Quest SQ1-SQ4)

Seluruh eksperimen Side Quest dijalankan di bagian bawah `Training_ML_LLM.ipynb` (setelah `# BATAS SIDEQUEST`) dengan aturan anti-kebocoran waktu yang sama: tuning hanya melihat CV `train`, sedangkan data uji GLAZ.ID hanya dievaluasi sekali setelah parameter dikunci.

### SQ1. Pemeriksaan & penanganan ketimpangan data

- **Ukuran split:** `train` 1.540 baris, `test` 406 baris, `test_toko_baru` 58 baris (1 toko x 58 minggu).
- **Ketimpangan skala antar bengkel (`train`):** rasio **11,8x** antara bengkel terbesar (`LIGHT CAR SHOP`, rata-rata 73,88 booking/minggu) dan terkecil (`DISTRICT RELIEF`, rata-rata 6,25 booking/minggu).
- **Minggu tanpa booking:** `DISTRICT RELIEF` memiliki **14,0%** minggu bernilai 0, sedangkan bengkel lain 0-1,4%.
- **Keseimbangan label kelas tambahan ("minggu sepi", `target < 0,8 x roll4`):** `29,9%` sepi (`461/1.540`) vs `70,1%` normal pada `train` (ketimpangan ringan).
- **Penanganan:** (1) transformasi target `log1p`-rasio terhadap `roll4` menyetarakan skala antar bengkel, (2) CV dan evaluasi held-out dipisah tanpa `LIGHT CAR SHOP`, (3) pemakaian WAPE/MAE aman terhadap minggu nol, dan (4) `class_weight="balanced"` plus pemilihan ambang probabilitas pada klasifikasi SQ3.

### SQ2. Penyetelan hyperparameter (expanding-window time-series CV)

Untuk panel time-series mingguan, augmentasi sintetis klasik (SMOTE/shuffle/jitter) dihindari karena merusak urutan kronologis dan memicu kebocoran waktu lintas toko. Grid search dijalankan lewat 5-fold expanding-window CV pada bengkel kecil: Ridge `alpha` dalam `{1, 3, 10, 30, 100, 300}` dan 18 kombinasi HGB (`lr` dalam `{0.03, 0.05, 0.1}`, `max_iter` dalam `{100, 150, 300}`, `min_samples_leaf` dalam `{20, 40}`).

| Model | CV WAPE Awal | CV WAPE Terbaik | Konfigurasi Terbaik CV | Selisih WAPE (`test` tanpa Light Car) | Selisih WAPE (`test_toko_baru`) |
|---|---|---|---|---|---|
| `ridge_3_fitur` | 0,3567 | 0,3566 | `alpha=100` | -0,0001 (0,3369 ke 0,3368) | +0,0006 (0,3877 ke 0,3883) |
| `ridge_5_fitur` | 0,3461 | 0,3461 | `alpha=30` | 0,0000 (0,3339 ke 0,3339) | 0,0000 (0,3869 ke 0,3869) |
| `hgb_3_fitur` | 0,3671 | 0,3609 | `lr=0.03, iter=100, leaf=20` | -0,0044 (0,3432 ke 0,3388) | +0,0037 (0,3682 ke 0,3719) |

Karena perbaikan CV terbesar pada `hgb_3_fitur` (`-0,0062`) tidak stabil pada data uji toko baru (`0,3682` naik menjadi `0,3719`), konfigurasi awal dipertahankan dan data GLAZ.ID tidak disentuh selama tuning.

### SQ3. Model tambahan klasifikasi 2 kelas ("minggu sepi")

Untuk melengkapi prakiraan angka booking tanpa mengarang data baru, dilatih model klasifikasi 2 kelas (`sepi` bila `target_bookings < 0,8 x roll4_bookings` vs `normal`) memakai `LogisticRegression` pada 3 fitur produksi yang sama. Berdasarkan F1 CV tertinggi, dipilih `class_weight="balanced"` dan ambang probabilitas `0,4` (**F1 CV = 0,503**), disimpan sebagai `model_sepi.joblib` dan `model_sepi.meta.json`:

| Set Uji | F1 | Precision | Recall |
|---|---|---|---|
| `test` tanpa `LIGHT CAR SHOP` (348 baris) | 0,487 | 0,326 | 0,964 |
| `test_toko_baru` (58 baris) | 0,545 | 0,375 | 1,000 |
| `glaz_validation` (46 baris, laporan sekali) | 0,436 | 0,279 | 1,000 |

Model klasifikasi ini belum di-deploy di endpoint serving produksi dan tetap tersedia sebagai eksperimen tervalidasi di notebook serta Google Drive; angka prakiraan utama produksi dilayani oleh `hgb_3_fitur`.

### SQ4. Rekap evaluasi data uji terpisah (held-out)

| Set Uji | `naive_roll4` (WAPE / MAE) | `ridge_3_fitur` (WAPE) | `ridge_5_fitur` (WAPE) | `hgb_3_fitur` (WAPE) | `hgb_5_fitur` (WAPE) | `model_sepi` (F1) |
|---|---|---|---|---|---|---|
| `test` tanpa `LIGHT CAR SHOP` | 0,3387 / 3,316 | 0,3369 | 0,3339 | 0,3432 | 0,3426 | 0,487 |
| `test_toko_baru` | 0,4110 / 3,444 | 0,3877 | 0,3869 | **0,3682** | 0,3743 | 0,545 |
| `glaz_validation` (GLAZ.ID) | 0,2727 / 2,478 | 0,2648 | 0,2701 | **0,2610** | 0,2763 | 0,436 |
