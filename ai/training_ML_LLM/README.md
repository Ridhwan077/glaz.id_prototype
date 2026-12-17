## Data Sources & Data Usage

Proyek ini menggunakan kombinasi **data publik (public dataset)** dan **data internal perusahaan (internal business data)** sebagai sumber data untuk mendukung proses pengembangan, analisis, dan pemodelan machine learning.

Seluruh sumber data yang digunakan dijelaskan sebagai berikut.

### 1. Public Dataset – Fleet Preventative Maintenance & Repair Work Orders

- **Source:** City of Cincinnati Open Data Portal
- **Dataset Name:** Fleet Preventative Maintenance & Repair Work Orders
- **Dataset ID:** `2a8x-bxjm`
- **Dataset URL:** https://data.cincinnati-oh.gov/Thriving-Neighborhoods/Fleet-Preventative-Maintenance-Repair-Work-Orders/2a8x-bxjm/about_data
- **Data Type:** Public Dataset
- **Usage:** Digunakan sebagai sumber data publik (*public proxy dataset*) untuk mendukung proses eksplorasi data, analisis pola pemeliharaan kendaraan, serta pengembangan dan eksperimen model machine learning untuk forecasting.

Dataset ini menyediakan informasi terkait aktivitas pemeliharaan preventif dan perbaikan armada kendaraan yang dipublikasikan oleh City of Cincinnati. Dataset digunakan sebagai referensi eksternal untuk mempelajari pola historis aktivitas maintenance dan repair.

### 2. Internal Business Data – GLAZ.ID

- **Data Owner:** GLAZ.ID Auto Care
- **Data Source:** Internal Google Calendar
- **Data Type:** Internal Business Data
- **Usage:** Digunakan sebagai sumber data internal untuk merepresentasikan aktivitas operasional dan riwayat jadwal layanan GLAZ.ID. Data ini mendukung proses analisis operasional serta pengembangan model forecasting yang relevan dengan kebutuhan bisnis.

Data internal diperoleh dari Google Calendar yang digunakan dalam aktivitas operasional GLAZ.ID. Data tersebut mencerminkan informasi penjadwalan layanan dan aktivitas bisnis yang tercatat dalam kalender internal perusahaan.

Karena merupakan data internal perusahaan, akses dan penggunaannya dilakukan dengan memperhatikan izin dari pemilik data serta menjaga kerahasiaan informasi bisnis dan pelanggan.

### 3. Data Usage & Compliance

Penggunaan seluruh sumber data dalam proyek ini mengikuti ketentuan berikut:

- Dataset publik digunakan sesuai dengan ketentuan akses dan penggunaan yang berlaku pada sumber aslinya.
- Data internal GLAZ.ID digunakan dengan izin dan otorisasi dari pihak terkait.
- Informasi sensitif dan data pribadi tidak dipublikasikan dalam repository.
- Apabila diperlukan, data internal melalui proses preprocessing dan anonymization sebelum digunakan dalam eksperimen maupun pemodelan.
- Setiap sumber data yang digunakan dicantumkan secara transparan dalam dokumentasi proyek ini.

### 4. Summary

| Data Source | Type | Purpose |
|---|---|---|
| City of Cincinnati Open Data – Fleet Preventative Maintenance & Repair Work Orders | Public Dataset | Public proxy dataset untuk analisis pola maintenance dan eksperimen forecasting |
| GLAZ.ID Internal Google Calendar | Internal Business Data | Representasi aktivitas operasional dan jadwal layanan untuk analisis serta forecasting |

**Conclusion:** Proyek ini memanfaatkan sumber data publik dan internal perusahaan. Seluruh sumber data dicantumkan secara transparan untuk memenuhi ketentuan penggunaan data, menjaga keterlacakan (*data traceability*), dan memastikan transparansi dalam proses pengembangan machine learning.


# Prakiraan Booking Mingguan Bengkel

Memprediksi jumlah booking minggu depan untuk bengkel auto detailing **GLAZ.ID Auto Care** (studio & *home service*). Model dilatih pada data proxy 8 bengkel kecil Cincinnati (split `train`, 1.540 baris) dan divalidasi pada data riil GLAZ.ID (`glaz_weekly_validation.csv`, 46 baris). Notebook: `Training_ML_LLM.ipynb`.

## Permasalahan, Pengguna Sasaran, & Penanganan Sebelumnya

- **Permasalahan:** Permintaan booking mingguan GLAZ.ID berfluktuasi (rata-rata 8,85 booking/minggu, SD 2,86), didominasi *home service* (78,7%) dan akhir pekan (38,9%) dengan kapasitas terbatas 3 teknisi. Tanpa proyeksi permintaan mingguan, penjadwalan tenaga kerja dan proyeksi arus kas sulit direncanakan sejak awal minggu.
- **Pengguna sasaran:** Pemilik GLAZ.ID (**Mas Jovanca & Mas Deandre**) yang menggunakan angka prakiraan jumlah booking, rentang 80%, dan estimasi pendapatan pada tab **Keuangan → Prakiraan** di aplikasi web.
- **Penanganan sebelumnya:** Pemilik memperkirakan ramai-sepinya minggu mendatang secara manual dari tumpukan chat WhatsApp, blok Google Calendar, dan ingatan pribadi, tanpa agregasi mingguan terstruktur maupun estimasi rentang risiko.

## Artefak Model (Google Drive)

Artefak model hasil pelatihan (`model_hgb_3_fitur.joblib`, model pembanding HGB 5 fitur & Ridge 3/5 fitur, skema kontrak JSON, katalog peringatan, dan parameter prakiraan) tersedia di folder Google Drive tim (akses *Viewer* untuk `capstone@student.devacademy.id`):

- **Folder Google Drive Model ML:** https://drive.google.com/drive/folders/1p_d77mbx15-5-nty5BgzslqqDmXqyToW?usp=drive_link

## Tahapan Preprocessing Data

1. **Agregasi & Pembersihan Riwayat Mingguan:** Seluruh transaksi berstatus `DONE` dikelompokkan per minggu kalender **Senin–Minggu** (`week_start` wajib hari Senin) dan minggu tanpa order diisi `0` agar tidak ada celah waktu.
2. **Pembentukan Fitur Bebas Skala (`log1p`):** Dari jendela 8 minggu terakhir, dihitung rata-rata 4 minggu (`roll4`) dan 8 minggu (`roll8`), lalu dibentuk 3 fitur produksi (`ratio_last_week = log1p(last_week) - log1p(roll4)`, `ratio_trend_4v8 = log1p(roll4) - log1p(roll8)`, dan `maintenance_share_4w = sum(maintenance 4w) / sum(bookings 4w)`). Target yang diprediksi adalah `target_log_ratio = log1p(target_bookings) - log1p(roll4)` sehingga model yang dilatih pada bengkel proxy dapat ditransfer ke skala GLAZ.ID.
3. **Pelepasan Fitur Hari Libur AS:** Fitur `holiday_this_week` dan `holiday_next_week` dilepas dari fitur produksi karena hari libur menurunkan volume bengkel armada pemerintah AS (`0,874×`), tetapi sedikit menaikkan volume ritel GLAZ.ID (`1,084×`). Pada layanan FastAPI, hari libur tetap dicatat di `catatan_libur` tanpa mengubah angka prediksi.
4. **Standardisasi Fitur:** Khusus kandidat linear (`ridge_3_fitur`, `ridge_5_fitur`), diterapkan `StandardScaler` di dalam `sklearn.pipeline.Pipeline` sebelum `Ridge(alpha=30)` agar penalti L2 setara antar fitur.

## Konfigurasi yang dibandingkan

| Konfigurasi | Algoritma | Fitur |
|---|---|---|
| `ridge_3_fitur` | Ridge (`alpha=30`, dengan standardisasi) | 3 |
| `ridge_5_fitur` | Ridge (`alpha=30`, dengan standardisasi) | 5 |
| `hgb_3_fitur` | HistGradientBoosting | 3 |
| `hgb_5_fitur` | HistGradientBoosting | 5 |
| `naive_roll4` (baseline) | Rata-rata booking 4 minggu, tanpa pelatihan | – |

- **3 fitur:** `ratio_last_week`, `ratio_trend_4v8`, `maintenance_share_4w`
- **5 fitur:** 3 fitur di atas ditambah `holiday_this_week` dan `holiday_next_week`
- **Parameter HGB:** `max_depth=3`, `learning_rate=0.05`, `max_iter=150`, `min_samples_leaf=40`, `l2_regularization=1.0`, `random_state=0`

## Metrik

- **WAPE** (metrik utama) = Σ|aktual − prediksi| / Σ aktual
- **MAE** = rata-rata selisih absolut, dalam satuan booking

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

| Model | Police District 1–4 (232 baris) | Toko baru (58 baris) | GLAZ.ID (46 baris) |
|---|---|---|---|
| `ridge_3_fitur` | 0,3222 / 3,571 | 0,3877 / 3,248 | 0,2648 / 2,406 |
| `ridge_5_fitur` | 0,3240 / 3,591 | 0,3869 / 3,242 | 0,2701 / 2,454 |
| `hgb_3_fitur` | 0,3272 / 3,626 | **0,3682 / 3,086** | **0,2610 / 2,372** |
| `hgb_5_fitur` | 0,3266 / 3,620 | 0,3743 / 3,136 | 0,2763 / 2,511 |
| `naive_roll4` | **0,3197 / 3,543** | 0,4110 / 3,444 | 0,2727 / 2,478 |

## Model terpilih: `hgb_3_fitur`

Model ini dipilih bersama pertimbangan tim DS, dengan prioritas **kinerja pada data yang tidak dipakai untuk melatih model**, terutama di luar dataset proxy.

1. **Terbaik pada GLAZ.ID** (data di luar dataset latih): WAPE 0,2610 dan MAE 2,372, dibandingkan baseline 0,2727 dan 2,478.
2. **Terbaik pada toko baru:** WAPE 0,3682 dan MAE 3,086, dibandingkan baseline 0,4110 dan 3,444.
3. **Memenuhi aturan fitur produksi**, karena tidak memakai fitur libur.

## Keterbatasan

- Pada time-series CV, `hgb_3_fitur` paling lemah (WAPE 0,3671), termasuk di bawah baseline (0,3617).
- Pada Police District 1–4, model ini juga kalah dari baseline (0,3272 dibandingkan 0,3197).
- Di GLAZ.ID, selisih WAPE dengan `ridge_3_fitur` hanya 0,0038 pada 46 baris. Uji signifikansi belum dilakukan.
- Karena data toko baru dan GLAZ.ID dipakai untuk memilih model, skornya bukan lagi estimasi yang sepenuhnya independen. Perlu diuji ulang pada data GLAZ.ID yang lebih baru.

## Status implementasi

- Di dalam notebook latihan (`Training_ML_LLM.ipynb`, section 13), demonstrasi fungsi `prakiraan_minggu_depan` menampilkan mode baseline cadangan (`PREDIKTOR = None`, rata-rata 4 minggu) sebagai contoh aturan pengaman.
- Pada layanan produksi REST API (`ai/api_forecasting/app/predictor.py`), sistem **memuat dan melayani model terpilih `model_hgb_3_fitur.joblib`** (`scikit-learn==1.6.1`) melalui endpoint `POST /v1/forecast` lengkap dengan ringkasan naratif Gemini API ber-guardrail dan fallback template.

## Eksperimen Tambahan (Side Quest SQ1–SQ4)

Seluruh eksperimen Side Quest dijalankan di bagian bawah `Training_ML_LLM.ipynb` (setelah `# BATAS SIDEQUEST`) dengan aturan anti-kebocoran waktu yang sama (tuning hanya melihat CV `train`; data uji GLAZ.ID hanya dievaluasi sekali setelah parameter dikunci).

### SQ1. Pemeriksaan & Penanganan Ketimpangan Data

- **Ukuran split:** `train` 1.540 baris, `test` 406 baris, `test_toko_baru` 58 baris (1 toko × 58 minggu).
- **Ketimpangan skala antar bengkel (`train`):** rasio **11,8×** antara bengkel terbesar (`LIGHT CAR SHOP`, rata-rata 73,88 booking/minggu) dan terkecil (`DISTRICT RELIEF`, rata-rata 6,25 booking/minggu).
- **Minggu tanpa booking:** `DISTRICT RELIEF` memiliki **14,0%** minggu bernilai 0, sedangkan bengkel lainnya 0–1,4%.
- **Keseimbangan label kelas tambahan ("minggu sepi", `target < 0,8 × roll4`):** `29,9%` sepi (`461/1.540`) vs `70,1%` normal pada `train` (*mild imbalance*).
- **Penanganan:** (1) Transformasi target `log1p`-rasio terhadap `roll4` menyetarakan skala antar bengkel, (2) CV dan evaluasi held-out dipisah tanpa `LIGHT CAR SHOP` agar bengkel raksasa tidak mendominasi metrik, (3) pemakaian WAPE/MAE aman terhadap minggu nol, dan (4) `class_weight="balanced"` + pemilihan ambang probabilitas pada klasifikasi SQ3.

### SQ2. Penyetelan Hyperparameter (Expanding-Window Time-Series CV)

Untuk data panel time-series mingguan, augmentasi sintetis klasik (SMOTE/shuffle/jitter) dihindari karena merusak urutan kronologis dan menimbulkan kebocoran waktu lintas toko. Sebagai gantinya, dilakukan grid search via 5-fold expanding-window CV pada bengkel kecil: Ridge `alpha ∈ {1, 3, 10, 30, 100, 300}` dan 18 kombinasi HGB (`lr ∈ {0.03, 0.05, 0.1}`, `max_iter ∈ {100, 150, 300}`, `min_samples_leaf ∈ {20, 40}`).

| Model | CV WAPE Awal | CV WAPE Terbaik | Konfigurasi Terbaik CV | Δ WAPE (`test` tanpa Light Car) | Δ WAPE (`test_toko_baru`) |
|---|---|---|---|---|---|
| `ridge_3_fitur` | 0,3567 | 0,3566 | `alpha=100` | −0,0001 (0,3369 → 0,3368) | +0,0006 (0,3877 → 0,3883) |
| `ridge_5_fitur` | 0,3461 | 0,3461 | `alpha=30` | ±0,0000 (0,3339 → 0,3339) | ±0,0000 (0,3869 → 0,3869) |
| `hgb_3_fitur` | 0,3671 | 0,3609 | `lr=0.03, iter=100, leaf=20` | −0,0044 (0,3432 → 0,3388) | +0,0037 (0,3682 → 0,3719) |

Karena perbaikan CV terbesar pada `hgb_3_fitur` (−0,0062) tidak konsisten pada data uji toko baru (`0,3682 → 0,3719`), konfigurasi awal dipertahankan dan data GLAZ.ID tidak disentuh selama proses tuning.

### SQ3. Model Tambahan Klasifikasi 2 Kelas ("Minggu Sepi")

Untuk melengkapi prakiraan angka booking tanpa mengarang data baru, dilatih model klasifikasi 2 kelas (`sepi` bila `target_bookings < 0,8 × roll4_bookings` vs `normal`) memakai `LogisticRegression` pada 3 fitur produksi yang sama. Berdasarkan F1 CV tertinggi, dipilih `class_weight="balanced"` dan ambang probabilitas `0,4` (**F1 CV = 0,503**), diekspor sebagai `model_sepi.joblib` dan `model_sepi.meta.json`:

| Set Uji | F1 | Precision | Recall |
|---|---|---|---|
| `test` tanpa `LIGHT CAR SHOP` (348 baris) | 0,487 | 0,326 | 0,964 |
| `test_toko_baru` (58 baris) | 0,545 | 0,375 | 1,000 |
| `glaz_validation` (46 baris, laporan sekali) | 0,436 | 0,279 | 1,000 |

Karakter *recall* sangat tinggi dengan *precision* moderat menjadikannya lapisan peringatan dini konservatif (*badge* potensi minggu sepi), sementara angka prakiraan utama tetap dihitung oleh `hgb_3_fitur`.

### SQ4. Rekap Evaluasi Data Uji Terpisah (Held-Out)

| Set Uji | `naive_roll4` (WAPE / MAE) | `ridge_3_fitur` (WAPE) | `ridge_5_fitur` (WAPE) | `hgb_3_fitur` (WAPE) | `hgb_5_fitur` (WAPE) | `model_sepi` (F1) |
|---|---|---|---|---|---|---|
| `test` tanpa `LIGHT CAR SHOP` | 0,3387 / 3,316 | 0,3369 | 0,3339 | 0,3432 | 0,3426 | 0,487 |
| `test_toko_baru` | 0,4110 / 3,444 | 0,3877 | 0,3869 | **0,3682** | 0,3743 | 0,545 |
| `glaz_validation` (GLAZ.ID) | 0,2727 / 2,478 | 0,2648 | 0,2701 | **0,2610** | 0,2763 | 0,436 |
