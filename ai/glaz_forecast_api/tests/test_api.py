from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
SENIN = date(2026, 11, 30)
ACUAN = "2026-12-07"


def riwayat(n=12, orders=8, rev=15_000_000, pm=0.2):
    return [{"week_start": str(SENIN - timedelta(days=7 * (n - 1 - i))),
             "weekly_rev_idr": rev, "weekly_orders": orders, "pm_share": pm} for i in range(n)]


def test_riwayat_pendek_ditolak():
    j = client.post("/predict-forecast-ml", json={"riwayat": riwayat(5), "tanggal_acuan": ACUAN}).json()
    assert j["status"] == "ditolak" and j["perkiraan_tengah_rp"] is None
    assert j["peringatan"][0]["kode"] == "RIWAYAT_PENDEK"


def test_harga_kosong_ditolak():
    r = riwayat(); r[-3]["weekly_rev_idr"] = None
    j = client.post("/predict-forecast-ml", json={"riwayat": r, "tanggal_acuan": ACUAN}).json()
    assert j["status"] == "ditolak" and j["peringatan"][0]["kode"] == "HARGA_KOSONG"


def test_minggu_hilang_sebelum_4_terakhir_tetap_ok():
    r = riwayat(); del r[-5]
    j = client.post("/predict-forecast-ml", json={"riwayat": r, "tanggal_acuan": ACUAN}).json()
    assert j["status"] == "ok"
    assert "MINGGU_SEPI" in [p["kode"] for p in j["peringatan"]]


def test_bukan_senin_ditolak_422():
    r = riwayat(); r[0]["week_start"] = "2026-09-09"   # hari Rabu
    assert client.post("/predict-forecast-ml", json={"riwayat": r}).status_code == 422


def test_endpoint_non_ml_dihapus():
    assert client.post("/predict-forecast", json={"riwayat": riwayat()}).status_code == 404
    assert client.post("/predict-forecast/ringkasan", json={"riwayat": riwayat()}).status_code == 404
    assert client.get("/demo/forecast").status_code == 404


def test_health_dan_katalog():
    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["versi_model"] == "ridge6-v1"
    assert len(client.get("/warning-catalog").json()) == 8
