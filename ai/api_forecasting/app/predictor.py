"""Prediktor HGB 3 fitur (tanpa fitur libur).

Fitur dan target mengikuti definisi di notebook training (semua memakai window roll4):

    ratio_last_week      = log1p(bookings_minggu_terakhir) - log1p(roll4)
    ratio_trend_4v8      = log1p(roll4) - log1p(roll8)
    maintenance_share_4w = sum(maintenance 4 minggu) / sum(bookings 4 minggu)   (0 bila pembagi 0)

Model memprediksi log-rasio, lalu diubah menjadi jumlah booking:

    booking = max(expm1(log1p(roll4) + prediksi), 0)
"""
import json
import logging
from pathlib import Path
from typing import Dict, Sequence

import joblib
import numpy as np
import pandas as pd
import sklearn

log = logging.getLogger("prakiraan.predictor")

FITUR = ["ratio_last_week", "ratio_trend_4v8", "maintenance_share_4w"]
NAMA_MODEL = "hgb_3_fitur"


class HGBPredictor:
    nama = NAMA_MODEL
    fitur = FITUR

    def __init__(self, folder: Path):
        folder = Path(folder)
        with open(folder / "model_hgb_3_fitur.meta.json", encoding="utf-8") as fh:
            self.meta = json.load(fh)

        if self.meta["fitur"] != FITUR:
            raise RuntimeError(f"Fitur model {self.meta['fitur']} tidak sama dengan yang diharapkan {FITUR}")
        if self.meta["anchor"] != "roll4_bookings":
            raise RuntimeError("Model harus memakai anchor roll4_bookings")
        if self.meta["versi_sklearn"] != sklearn.__version__:
            raise RuntimeError(
                f"Model dilatih dengan scikit-learn {self.meta['versi_sklearn']}, tetapi terpasang "
                f"{sklearn.__version__}. File .joblib tidak kompatibel lintas versi: "
                f"pasang scikit-learn=={self.meta['versi_sklearn']} (lihat requirements.txt)."
            )

        self.model = joblib.load(folder / "model_hgb_3_fitur.joblib")
        nama_fitur = list(getattr(self.model, "feature_names_in_", FITUR))
        if nama_fitur != FITUR:
            raise RuntimeError(f"Nama fitur di model {nama_fitur} tidak sama dengan {FITUR}")
        log.info("HGB 3 fitur dimuat (scikit-learn %s)", sklearn.__version__)

    @staticmethod
    def hitung_fitur(book: Sequence[float], maint: Sequence[float]) -> Dict[str, float]:
        """book/maint: 8 minggu terakhir, urut dari yang terlama ke terbaru."""
        b = np.asarray(book, dtype=float)
        m = np.asarray(maint, dtype=float)
        if len(b) != 8 or len(m) != 8:
            raise ValueError("Dibutuhkan tepat 8 minggu riwayat")
        roll4 = float(b[-4:].mean())
        roll8 = float(b.mean())
        total4 = float(b[-4:].sum())
        share = float(m[-4:].sum() / total4) if total4 > 0 else 0.0
        return {
            "ratio_last_week": float(np.log1p(b[-1]) - np.log1p(roll4)),
            "ratio_trend_4v8": float(np.log1p(roll4) - np.log1p(roll8)),
            "maintenance_share_4w": share,
        }

    def __call__(self, book: Sequence[float], maint: Sequence[float]) -> float:
        """Prediksi jumlah booking minggu depan (tidak dibulatkan)."""
        f = self.hitung_fitur(book, maint)
        x = pd.DataFrame([[f[k] for k in FITUR]], columns=FITUR)
        log_rasio = float(self.model.predict(x)[0])
        roll4 = float(np.mean(book[-4:]))
        return float(max(np.expm1(np.log1p(roll4) + log_rasio), 0.0))
