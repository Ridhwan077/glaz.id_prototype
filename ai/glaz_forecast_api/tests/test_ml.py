from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
SENIN = date(2026, 11, 30)


def riwayat(n=12, orders=8, rev=15_000_000, pm=0.2):
    return [{"week_start": str(SENIN - timedelta(days=7 * (n - 1 - i))), "weekly_rev_idr": rev,
             "weekly_orders": orders, "pm_share": pm} for i in range(n)]


def test_demo_ml_sama_dengan_hitungan_tangan():
    j = client.get("/demo/forecast-ml").json()
    assert j["status"] == "ok"
    assert j["horizon"] == {"awal": "2023-06-19", "akhir": "2023-06-25"}
    assert j["level_dasar_rp"] == 2_635_000_000
    assert j["perkiraan_tengah_rp"] == 2_733_500_000
    assert j["rentang"]["bawah_rp"] == 2_266_000_000
    assert j["rentang"]["atas_rp"] == 3_461_300_000
    assert j["tingkat_keyakinan"] == "tinggi"


def test_skala_kecil_keyakinan_rendah():
    j = client.post("/predict-forecast-ml", json={"riwayat": riwayat(), "tanggal_acuan": "2026-12-07"}).json()
    assert j["status"] == "ok" and j["tingkat_keyakinan"] == "rendah"
    assert "SKALA_DI_LUAR_KALIBRASI" in [p["kode"] for p in j["peringatan"]]
    assert len(j["catatan_model"]) == 2


def test_libur_di_minggu_target_menurunkan_angka():
    biasa = client.post("/predict-forecast-ml", json={"riwayat": riwayat(), "tanggal_acuan": "2026-12-07"}).json()
    libur = client.post("/predict-forecast-ml", json={
        "riwayat": riwayat(), "tanggal_acuan": "2026-12-07",
        "hari_libur": [{"tanggal": "2026-12-08", "nama": "Libur uji"}]}).json()
    assert libur["minggu_target_libur"] is True
    assert libur["perkiraan_tengah_rp"] < biasa["perkiraan_tengah_rp"]


def test_pm_share_kosong_ditolak():
    r = riwayat(); r[-1]["pm_share"] = None
    j = client.post("/predict-forecast-ml", json={"riwayat": r, "tanggal_acuan": "2026-12-07"}).json()
    assert j["status"] == "ditolak" and "pm_share" in j["alasan"]


def test_penjaga_data_tetap_berlaku():
    j = client.post("/predict-forecast-ml", json={"riwayat": riwayat(5), "tanggal_acuan": "2026-12-07"}).json()
    assert j["status"] == "ditolak" and j["perkiraan_tengah_rp"] is None
