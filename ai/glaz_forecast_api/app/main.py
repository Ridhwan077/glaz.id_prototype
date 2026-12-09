"""Layanan FastAPI prakiraan mingguan berbasis ML (Ridge 6 fitur). Jalankan: uvicorn app.main:app --port 8000"""
import os

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .demo import permintaan_demo
from .ml_core import PARAM_ML
from .ml_ridge import KATALOG_PERINGATAN, prakiraan_mingguan_ml
from .schemas import HasilPrakiraanML, PermintaanPrakiraan

app = FastAPI(title="GLAZ.ID Forecast API (ML)", version="3.0-draft+ml")

# Alamat website yang boleh memanggil langsung dari browser, pisahkan dengan koma.
ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"],
                   allow_headers=["*"])

API_KEY = os.getenv("API_KEY")  # kosong = tanpa kunci (hanya untuk pengembangan)


def cek_kunci(x_api_key: str | None = Header(default=None)):
    if API_KEY and x_api_key != API_KEY:
        raise HTTPException(status_code=401, detail="API key tidak valid")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "versi_model": PARAM_ML["versi_model"],
        "sumber_parameter": PARAM_ML["sumber_parameter"],
        "versi_kontrak": "3.0-draft+ml",
    }


@app.get("/warning-catalog")
def warning_catalog():
    return {k.value: {"tingkat": v[0], "pesan": v[1]} for k, v in KATALOG_PERINGATAN.items()}


# ---------- ENDPOINT PRAKIRAAN ML (Ridge 6 fitur, 1 minggu ke depan) ----------
@app.post("/predict-forecast-ml", response_model=HasilPrakiraanML, dependencies=[Depends(cek_kunci)])
def predict_forecast_ml(req: PermintaanPrakiraan):
    """Prakiraan 1 minggu dari model ML Ridge 6 fitur. Butuh pm_share 4 minggu terakhir
    dan kalender libur yang mencakup minggu terakhir riwayat serta minggu target."""
    return prakiraan_mingguan_ml(req)


# ---------- MODE DEMO (sementara, sebelum ada data GLAZ.ID) ----------
ENABLE_DEMO = os.getenv("ENABLE_DEMO", "1") == "1"


@app.get("/demo/forecast-ml", response_model=HasilPrakiraanML, dependencies=[Depends(cek_kunci)])
def demo_forecast_ml(kurs: float = 16000.0, geser_ke_terkini: bool = False):
    """Prakiraan ML dari data proxy Cincinnati. BUKAN data GLAZ.ID; hanya untuk membangun tampilan."""
    if not ENABLE_DEMO:
        raise HTTPException(status_code=404, detail="Mode demo dimatikan")
    return prakiraan_mingguan_ml(permintaan_demo(kurs, geser_ke_terkini))
