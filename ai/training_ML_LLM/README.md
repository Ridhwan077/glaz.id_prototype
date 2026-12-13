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

Memprediksi jumlah booking minggu depan. Model dilatih pada data proxy bengkel Cincinnati (split `train`, 1.540 baris) dan divalidasi pada data GLAZ.ID. Notebook: `Training_ML_Rapih.ipynb`.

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

Fungsi `prakiraan_minggu_depan` di notebook **belum memakai `hgb_3_fitur`**. Saat ini `PREDIKTOR = None`, sehingga prediksi dihitung dari rata-rata booking 8 minggu terakhir.
