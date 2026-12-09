# GLAZ.ID Forecast API (ML — Kontrak `3.0-draft+ml`)

Layanan API prakiraan pendapatan **1 minggu ke depan** berbasis model Machine Learning (**Ridge 6 fitur**).

## Jalankan lokal
    python -m venv .venv
    # Linux/macOS: source .venv/bin/activate
    # Windows PowerShell: .\.venv\Scripts\Activate.ps1
    pip install -r requirements.txt
    pytest -q
    uvicorn app.main:app --reload --port 8000
    # dokumentasi interaktif: http://localhost:8000/docs

## Variabel lingkungan
- `ALLOWED_ORIGINS` : alamat website yang diizinkan (CORS), pisahkan koma (default: `http://localhost:3000`)
- `API_KEY`         : bila diisi, semua endpoint prakiraan & demo wajib header `X-API-Key`
- `ENABLE_DEMO`     : `1` (default) untuk mengaktifkan `/demo/forecast-ml`, `0` untuk mematikan di produksi

## Endpoint
- `POST /predict-forecast-ml` -> `HasilPrakiraanML` (prakiraan 1 minggu ke depan dari model Ridge 6 fitur)
- `GET  /demo/forecast-ml`    -> `HasilPrakiraanML` (data demo proxy Cincinnati, matikan di produksi)
- `GET  /warning-catalog`     -> katalog kode peringatan dan pesan bakunya
- `GET  /health`              -> status layanan & versi model

## Catatan Model ML
- Parameter model tersimpan di `data/model_ridge6.json` (dibuat ulang dengan `python latih_ridge6.py`, butuh `pandas` + `scikit-learn`).
- Membutuhkan minimal 8 minggu kalender riwayat (`week_start` harus hari Senin), `pm_share` lengkap pada 4 minggu terakhir, serta daftar `hari_libur` yang mencakup minggu terakhir riwayat dan minggu target.
- Panduan lengkap integrasi untuk tim Fullstack tersedia di [`PANDUAN_FULLSTACK.md`](PANDUAN_FULLSTACK.md).
