"""Inti hitung Ridge 6 fitur (hanya numpy, tanpa scikit-learn dan tanpa pydantic).
Angka model dibaca dari data/model_ridge6.json (dibuat oleh latih_ridge6.py)."""
import json
import math
from pathlib import Path

import numpy as np

PARAM_ML = json.loads((Path(__file__).resolve().parent.parent / "data" / "model_ridge6.json").read_text(encoding="utf-8"))


def fitur_dari_minggu(rev8, ords8, pm4, libur_target, libur_lag):
    """rev8, ords8: 8 minggu kalender terakhir (minggu hilang = 0). pm4: pm_share 4 minggu terakhir."""
    rev_t = rev8[-1]
    roll4 = float(np.mean(rev8[-4:]))
    roll8 = float(np.mean(rev8))
    f = {
        "target_is_holiday_wk": float(libur_target),
        "lag1_is_holiday_wk": float(libur_lag),
        "lr1_8": math.log1p(rev_t) - math.log1p(roll8),
        "lr4_8": math.log1p(roll4) - math.log1p(roll8),
        "or1_4": math.log1p(ords8[-1]) - math.log1p(float(np.mean(ords8[-4:]))),
        "roll4_pm": float(np.mean(pm4)),
    }
    return f, roll4


def prediksi(f, roll4, P=PARAM_ML):
    """Kembalikan (tengah, bawah, atas, persen_log) dalam satuan uang yang sama dengan roll4."""
    x = np.array([f[k] for k in P["fitur"]], dtype=float)
    z = (x - np.array(P["mean"])) / np.array(P["scale"])
    p = P["intercept"] + float(z @ np.array(P["koef"]))
    kunci = str(int(f["target_is_holiday_wk"]))
    dasar = math.log1p(roll4)
    ke = lambda d: math.expm1(dasar + d)
    return ke(p), ke(p + P["q_bawah"][kunci]), ke(p + P["q_atas"][kunci]), p
