# Panduan Integrasi GLAZ.ID Forecast API untuk Tim Fullstack

Dokumen ini menjelaskan cara menjalankan, mengintegrasikan, dan menangani respons **GLAZ.ID Forecast API (ML)** ke website. Layanan ini hanya menyediakan jalur **Machine Learning (Ridge 6 fitur)** untuk memprediksi pendapatan **1 minggu ke depan**.

---

## 1. Gambaran Umum Proyek

- **Framework**: FastAPI (`app/main.py`) + Pydantic v2 (`app/schemas.py`)
- **Model ML**: Regresi Ridge 6 fitur (`ridge6-v1`), dijalankan ringan menggunakan `numpy` (`app/ml_core.py` & `app/ml_ridge.py`) tanpa memerlukan `scikit-learn` saat runtime.
- **Parameter Model**: Disimpan dalam format JSON di `data/model_ridge6.json` (bukan `.pkl`).
- **Mode Demo**: `app/demo.py` membaca `data/glaz_proxy_weekly_features.csv` (data proxy Cincinnati) agar tim Frontend/Fullstack bisa langsung membangun UI sebelum data transaksi asli GLAZ.ID terhubung.

---

## 2. Cara Menjalankan Layanan

### A. Lokal (Development)
```bash
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
pytest -q
uvicorn app.main:app --reload --port 8000
```
- Swagger / OpenAPI interaktif tersedia di: `http://localhost:8000/docs`

### B. Docker (Staging / Production)
```bash
docker build -t glaz-forecast-api .
docker run -p 8000:8000 \
  -e ALLOWED_ORIGINS="https://app.glaz.id,http://localhost:3000" \
  -e API_KEY="rahasia-produksi-anda" \
  -e ENABLE_DEMO="0" \
  glaz-forecast-api
```

### C. Variabel Lingkungan (Environment Variables)
| Variabel | Default | Fungsi |
|---|---|---|
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Daftar origin frontend untuk CORS, dipisahkan koma (`,`). |
| `API_KEY` | *(kosong)* | Jika diisi, endpoint `/predict-forecast-ml` dan `/demo/forecast-ml` wajib mengirim header `X-API-Key`. |
| `ENABLE_DEMO` | `1` | Set ke `0` di produksi agar endpoint `/demo/forecast-ml` mengembalikan `404`. |

> **Catatan keamanan**: Jika `API_KEY` diaktifkan, sebaiknya panggilan ke `/predict-forecast-ml` dilakukan dari **backend/BFF website** (mis. Next.js API Route / server backend), bukan langsung dari browser klien agar `API_KEY` tidak terekspos.

---

## 3. Daftar Endpoint

| Method | Path | Auth (`X-API-Key`) | Kegunaan |
|---|---|---|---|
| `GET` | `/health` | Tidak | Cek status layanan, versi model (`ridge6-v1`), dan versi kontrak (`3.0-draft+ml`). |
| `GET` | `/warning-catalog` | Tidak | Mengambil kamus semua kode peringatan beserta tingkat dan pesan bakunya. |
| `POST` | `/predict-forecast-ml` | Ya (jika `API_KEY` diset) | Menghitung prakiraan pendapatan 1 minggu ke depan dari riwayat transaksi. |
| `GET` | `/demo/forecast-ml` | Ya (jika `API_KEY` diset) | Mengembalikan contoh hasil prakiraan ML dari data proxy. Query opsional: `?kurs=16000&geser_ke_terkini=true`. |

---

## 4. Kontrak Request: `POST /predict-forecast-ml`

### Struktur JSON
```json
{
  "riwayat": [
    {
      "week_start": "2026-10-12",
      "weekly_rev_idr": 15000000,
      "weekly_orders": 8,
      "pm_share": 0.25
    }
  ],
  "hari_libur": [
    {
      "tanggal": "2026-12-25",
      "nama": "Natal",
      "jenis": "nasional"
    }
  ],
  "tanggal_acuan": "2026-12-07"
}
```

### Aturan Penting pada Input (Wajib Diperhatikan Backend/Fullstack)
1. **`week_start` harus hari Senin (`YYYY-MM-DD`)**:
   - Jika ada tanggal yang bukan hari Senin, API langsung menolak dengan HTTP `422 Unprocessable Entity`.
   - Tidak boleh ada `week_start` duplikat dalam `riwayat`.
2. **Minimal 8 minggu kalender & minimal 4 minggu aktif**:
   - Rentang antara `week_start` paling awal hingga paling akhir minimal mencakup 8 minggu kalender.
   - Minggu tanpa transaksi (`weekly_orders == 0`) atau minggu yang terlewat di antara rentang masih ditoleransi selama jumlah minggu aktif minimal 4 dari 8 minggu terakhir.
3. **`weekly_rev_idr` tidak boleh `null` atau `<= 0` jika `weekly_orders > 0`**:
   - Jika ada order tetapi nominal pendapatannya kosong (`null` atau `0`), penjaga data akan menolak prakiraan dengan kode `HARGA_KOSONG`.
4. **`pm_share` wajib terisi pada 4 minggu terakhir**:
   - Nilai `pm_share` adalah proporsi servis rutin (antara `0.0` sampai `1.0`, misalnya `0.25` untuk 25%).
   - Jika salah satu dari 4 minggu terakhir memiliki `pm_share: null`, API mengembalikan `status: "ditolak"`.
5. **`hari_libur`**:
   - `jenis` hanya menerima `"nasional"`, `"cuti_bersama"`, atau `"lebaran"`.
   - Pastikan kalender libur yang dikirim mencakup **minggu terakhir di `riwayat`** dan **minggu target** (minggu setelah `week_start` terakhir), karena model ML memakai keduanya sebagai fitur (`lag1_is_holiday_wk` dan `target_is_holiday_wk`).
6. **`tanggal_acuan`** *(opsional)*:
   - Tanggal hari ini (`YYYY-MM-DD`). Jika tidak dikirim, API memakai tanggal server (`date.today()`).

---

## 5. Kontrak Response (`HasilPrakiraanML`)

### A. Contoh Respons Berhasil (`status: "ok"`)
```json
{
  "status": "ok",
  "alasan": null,
  "horizon": {
    "awal": "2026-12-07",
    "akhir": "2026-12-13"
  },
  "level_dasar_rp": 15000000,
  "perkiraan_tengah_rp": 15400000,
  "rentang": {
    "tingkat": 0.8,
    "bawah_rp": 12800000,
    "atas_rp": 19500000
  },
  "tingkat_keyakinan": "rendah",
  "minggu_target_libur": false,
  "minggu_acuan_libur": false,
  "fitur": {
    "target_is_holiday_wk": 0.0,
    "lag1_is_holiday_wk": 0.0,
    "lr1_8": 0.0,
    "lr4_8": 0.0,
    "or1_4": 0.0,
    "roll4_pm": 0.2
  },
  "catatan_model": [
    "Model Ridge 6 fitur (tim DS), dilatih pada data proxy Cincinnati. Pada pengujian, keunggulannya atas tabel libur dua angka tidak terbukti (selisih tidak signifikan).",
    "Volume transaksi jauh di bawah data pelatihan. Rentang di sini dihitung pada skala besar dan kemungkinan terlalu sempit; pada simulasi 8 order per minggu, ramalan mingguan meleset rata-rata sekitar 100%."
  ],
  "kualitas_data": {
    "minggu_riwayat": 12,
    "minggu_dipakai": 8,
    "minggu_harga_kosong": 0,
    "minggu_sepi": 0,
    "order_per_minggu_rata2": 8.0,
    "lolos_penjaga": true
  },
  "peringatan": [
    {
      "kode": "PARAMETER_DARI_SIMULASI",
      "tingkat": "info",
      "pesan": "Lebar rentang dihitung dari simulasi data proxy, belum dari riwayat GLAZ.ID sendiri."
    },
    {
      "kode": "SKALA_DI_LUAR_KALIBRASI",
      "tingkat": "peringatan",
      "pesan": "Volume transaksi rata-rata berada di luar rentang yang dikalibrasi; rentang prakiraan kemungkinan terlalu sempit."
    }
  ],
  "metadata": {
    "versi_kontrak": "3.0-draft+ml",
    "versi_model": "ridge6-v1",
    "sumber_parameter": "simulasi_proxy_cincinnati",
    "tanggal_hitung": "2026-12-07"
  }
}
```

### B. Contoh Respons Ditolak Penjaga Data (`status: "ditolak"`)
> **Penting:** Ketika ditolak oleh penjaga data bisnis (mis. `RIWAYAT_PENDEK`, `HARGA_KOSONG`, `pm_share` kosong), HTTP status tetap **200 OK**, namun `status` bernilai `"ditolak"` dan field angka bernilai `null`.

```json
{
  "status": "ditolak",
  "alasan": "Model ML membutuhkan pm_share (porsi servis rutin) pada 4 minggu terakhir, dan nilainya belum lengkap.",
  "horizon": {
    "awal": "2026-12-07",
    "akhir": "2026-12-13"
  },
  "level_dasar_rp": null,
  "perkiraan_tengah_rp": null,
  "rentang": null,
  "tingkat_keyakinan": null,
  "minggu_target_libur": false,
  "minggu_acuan_libur": false,
  "fitur": null,
  "catatan_model": [],
  "kualitas_data": {
    "minggu_riwayat": 12,
    "minggu_dipakai": 8,
    "minggu_harga_kosong": 0,
    "minggu_sepi": 0,
    "order_per_minggu_rata2": 8.0,
    "lolos_penjaga": false
  },
  "peringatan": [
    {
      "kode": "PARAMETER_DARI_SIMULASI",
      "tingkat": "info",
      "pesan": "Lebar rentang dihitung dari simulasi data proxy, belum dari riwayat GLAZ.ID sendiri."
    }
  ],
  "metadata": {
    "versi_kontrak": "3.0-draft+ml",
    "versi_model": "ridge6-v1",
    "sumber_parameter": "simulasi_proxy_cincinnati",
    "tanggal_hitung": "2026-12-07"
  }
}
```

---

## 6. Penanganan UI & Daftar Kode Peringatan

### Cara Menangani `status` di Frontend
1. **HTTP `401`**: `X-API-Key` salah atau tidak dikirim.
2. **HTTP `422`**: Format payload salah (mis. `week_start` bukan hari Senin, duplikat tanggal, atau `pm_share` di luar `0..1`).
3. **HTTP `200` dengan `status === "ditolak"`**: Tampilkan empty state / pesan error ramah pengguna menggunakan `alasan` dan daftar `peringatan` bertingkat `"blokir"`. Jangan merender grafik/angka prakiraan.
4. **HTTP `200` dengan `status === "ok"`**:
   - Tampilkan periode `horizon.awal` s.d. `horizon.akhir` (1 minggu).
   - Tampilkan `perkiraan_tengah_rp` bersama rentang `rentang.bawah_rp` – `rentang.atas_rp` (tingkat kepercayaan `80%`, bukan sebagai satu angka pasti).
   - Tampilkan badge `tingkat_keyakinan` (`"rendah"`, `"sedang"`, atau `"tinggi"`).
   - Tampilkan banner/tooltip untuk setiap item di `peringatan` (bedakan warna berdasarkan `tingkat`: `"info"` vs `"peringatan"`).
   - Tampilkan `catatan_model` sebagai catatan kaki/disclaimer transparansi model.

### Daftar Kode Peringatan (`/warning-catalog`)
| Kode | Tingkat | Kapan Muncul |
|---|---|---|
| `RIWAYAT_PENDEK` | `blokir` | Riwayat kurang dari 8 minggu kalender atau kurang dari 4 minggu aktif. |
| `HARGA_KOSONG` | `blokir` | Ada minggu dengan `weekly_orders > 0` tetapi `weekly_rev_idr` kosong/`0`. |
| `TIDAK_ADA_TRANSAKSI` | `blokir` | Tidak ada pendapatan sama sekali dalam 8 minggu terakhir. |
| `MINGGU_SEPI` | `peringatan` | Ada minggu dengan 0 transaksi di antara 8 minggu terakhir. |
| `DATA_TERLAMBAT` | `peringatan` | Minggu target berada sebelum minggu berjalan (`tanggal_acuan`). |
| `LEBARAN_DI_HORIZON` | `peringatan` | Ada hari libur berjenis `"lebaran"` di minggu target. |
| `SKALA_DI_LUAR_KALIBRASI` | `peringatan` | Rata-rata order/minggu di bawah 80% skala pelatihan (`369.55` order/minggu). |
| `PARAMETER_DARI_SIMULASI` | `info` | Model masih menggunakan parameter hasil data proxy (`simulasi_proxy_cincinnati`). |

---

## 7. Contoh Pemanggilan dari Backend / TypeScript (`fetch`)

```ts
export async function getWeeklyForecastML(payload: {
  riwayat: Array<{
    week_start: string; // Wajib hari Senin (YYYY-MM-DD)
    weekly_rev_idr: number | null;
    weekly_orders: number;
    pm_share: number | null; // Wajib terisi di 4 minggu terakhir (0..1)
  }>;
  hari_libur?: Array<{
    tanggal: string;
    nama: string;
    jenis?: "nasional" | "cuti_bersama" | "lebaran";
  }>;
  tanggal_acuan?: string;
}) {
  const res = await fetch(`${process.env.FORECAST_API_URL}/predict-forecast-ml`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.FORECAST_API_KEY
        ? { "X-API-Key": process.env.FORECAST_API_KEY }
        : {}),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`Forecast API error: ${res.status}`);
  }
  return res.json();
}
```
