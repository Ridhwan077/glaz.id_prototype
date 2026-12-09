"""Melatih ulang Ridge 6 fitur (model DS) dari CSV proxy dan menulis data/model_ridge6.json (tanpa pickle).
Jalankan:  python latih_ridge6.py        (butuh pandas, numpy, scikit-learn)"""
import json
import numpy as np, pandas as pd
from sklearn.linear_model import RidgeCV
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import TimeSeriesSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

FITUR = ["target_is_holiday_wk", "lag1_is_holiday_wk", "lr1_8", "lr4_8", "or1_4", "roll4_pm"]
TARGET = "target_log_diff_4w"
LEVEL = 0.80

df = pd.read_csv("data/glaz_proxy_weekly_features.csv", parse_dates=["week_start", "target_week_start"])
train, test = df[df.split == "train"], df[df.split == "test"]
ke_usd = lambda roll4, p: np.expm1(np.log1p(roll4) + p)
buat = lambda: make_pipeline(StandardScaler(), RidgeCV(alphas=np.logspace(-1, 3, 50)))

m = buat().fit(train[FITUR], train[TARGET])
pred = ke_usd(test.roll4_rev, m.predict(test[FITUR]))
mae, r2 = mean_absolute_error(test.target_rev, pred), r2_score(test.target_rev, pred)
mape = np.mean(np.abs((test.target_rev - pred) / test.target_rev)) * 100
print(f"alpha={m[-1].alpha_:.2f}  MAE={mae:,.0f}  MAPE={mape:.2f}%  R2={r2:.3f}   (notebook: 33,93 / 24.367 / 11,56% / 0,312)")

# rentang 80% dari kesalahan out-of-fold (cara yang sama dengan Bagian D), dipisah libur / biasa
oof = []
for a, b in TimeSeriesSplit(n_splits=5).split(train):
    A, B = train.iloc[a], train.iloc[b]
    mm = buat().fit(A[FITUR], A[TARGET])
    oof.append(pd.DataFrame({"libur": B.target_is_holiday_wk.values, "resid": B[TARGET].values - mm.predict(B[FITUR])}))
oof = pd.concat(oof)
lo_q = (1 - LEVEL) / 2
q = oof.groupby("libur")["resid"].quantile([lo_q, 1 - lo_q]).unstack()
print(q.round(3))

# model akhir untuk layanan: latih di SELURUH 278 minggu? -> tidak; pakai train saja agar sama dengan DS & bisa diverifikasi
sc, rg = m[0], m[-1]
json.dump({
    "versi_model": "ridge6-v1", "sumber_parameter": "simulasi_proxy_cincinnati",
    "fitur": FITUR, "mean": sc.mean_.tolist(), "scale": sc.scale_.tolist(),
    "koef": rg.coef_.tolist(), "intercept": float(rg.intercept_), "alpha": float(rg.alpha_),
    "level_rentang": LEVEL,
    "q_bawah": {"0": float(q.loc[0, lo_q]), "1": float(q.loc[1, lo_q])},
    "q_atas":  {"0": float(q.loc[0, 1 - lo_q]), "1": float(q.loc[1, 1 - lo_q])},
    "metrik_uji_proxy": {"MAE_usd": round(mae), "MAPE_pct": round(mape, 2), "R2": round(r2, 3)},
}, open("data/model_ridge6.json", "w"), indent=2)
print("tertulis: data/model_ridge6.json")
