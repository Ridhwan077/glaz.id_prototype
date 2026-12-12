"""Pastikan fitur dan prediksi HGB sama dengan definisi di notebook training."""
import joblib
import numpy as np
import pandas as pd
import pytest

from app.config import RAIZ
from app.predictor import FITUR, HGBPredictor

BOOK = [17, 9, 10, 11, 11, 10, 4, 7]
MAINT = [5, 5, 2, 1, 8, 5, 2, 0]


@pytest.fixture(scope="module")
def pred():
    return HGBPredictor(RAIZ / "artifacts")


def fitur_notebook(book, maint):
    """Definisi dari notebook (section 4), dihitung dengan pandas rolling."""
    d = pd.DataFrame({"bookings": book, "maintenance_bookings": maint})
    r4 = d["bookings"].rolling(4).mean()
    r8 = d["bookings"].rolling(8).mean()
    share = (d["maintenance_bookings"].rolling(4).sum() / d["bookings"].rolling(4).sum().replace(0, np.nan)).fillna(0)
    return {
        "ratio_last_week": float(np.log1p(d["bookings"]) .iloc[-1] - np.log1p(r4.iloc[-1])),
        "ratio_trend_4v8": float(np.log1p(r4.iloc[-1]) - np.log1p(r8.iloc[-1])),
        "maintenance_share_4w": float(share.iloc[-1]),
        "roll4": float(r4.iloc[-1]),
    }


def test_model_hanya_3_fitur_tanpa_libur(pred):
    assert FITUR == ["ratio_last_week", "ratio_trend_4v8", "maintenance_share_4w"]
    assert list(pred.model.feature_names_in_) == FITUR
    assert not any("holiday" in f for f in pred.model.feature_names_in_)


@pytest.mark.parametrize(
    "book,maint",
    [
        (BOOK, MAINT),
        ([0, 0, 0, 0, 0, 0, 0, 3], [0] * 8),          # banyak minggu nol
        ([50, 60, 55, 70, 65, 80, 75, 90], [10] * 8),  # bengkel besar
        ([0] * 8, [0] * 8),                            # pembagi share = 0
    ],
)
def test_fitur_sama_dengan_notebook(pred, book, maint):
    ref = fitur_notebook(book, maint)
    got = pred.hitung_fitur(book, maint)
    for k in FITUR:
        assert got[k] == pytest.approx(ref[k], abs=1e-12)


def test_prediksi_sama_dengan_model_langsung(pred):
    ref = fitur_notebook(BOOK, MAINT)
    model = joblib.load(RAIZ / "artifacts" / "model_hgb_3_fitur.joblib")
    x = pd.DataFrame([[ref[k] for k in FITUR]], columns=FITUR)
    harapan = float(np.clip(np.expm1(np.log1p(ref["roll4"]) + model.predict(x)[0]), 0, None))
    assert pred(BOOK, MAINT) == pytest.approx(harapan, rel=1e-12)


def test_prediksi_tidak_negatif_dan_wajar(pred):
    for book in ([0] * 8, [1] * 8, [100] * 8):
        assert pred(book, [0] * 8) >= 0
    # Bengkel stabil -> prediksi dekat roll4
    assert pred([10] * 8, [3] * 8) == pytest.approx(10, abs=4)


def test_wajib_8_minggu(pred):
    with pytest.raises(ValueError):
        pred.hitung_fitur([1, 2, 3], [0, 0, 0])
