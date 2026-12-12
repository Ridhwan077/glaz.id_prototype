from copy import deepcopy

import pytest

from app.schemas import HasilPrakiraan, ResponsPrakiraan
from tests.conftest import klien_dengan


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["model"] == "hgb_3_fitur"
    assert r.json()["llm_aktif"] is False


def test_model_info(client):
    j = client.get("/v1/model-info").json()
    assert j["memakai_fitur_libur"] is False
    assert j["fitur"] == ["ratio_last_week", "ratio_trend_4v8", "maintenance_share_4w"]
    assert j["versi_sklearn"] == "1.6.1"


def test_forecast_ok(client, req):
    r = client.post("/v1/forecast", json=req)
    assert r.status_code == 200, r.text
    j = r.json()
    assert j["status"] == "ok"
    assert j["model_name"] == "hgb_3_fitur"
    assert j["metadata"]["model_name"] == "hgb_3_fitur"
    assert j["predicted_bookings"] > 0
    rb = j["rentang_booking"]
    assert rb["bawah"] <= j["predicted_bookings"] <= rb["atas"]
    assert set(j["daily_estimate"]) == {"Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"}
    assert sum(j["daily_estimate"].values()) == pytest.approx(j["predicted_bookings"], abs=0.1)
    assert j["tingkat_keyakinan"] in ("rendah", "sedang", "tinggi")
    assert j["kualitas_data"]["lolos_penjaga"] is True
    # response memenuhi kontrak DS
    HasilPrakiraan.model_validate({k: v for k, v in j.items() if k != "ringkasan"})
    ResponsPrakiraan.model_validate(j)


def test_ringkasan_template_saat_llm_nonaktif(client, req):
    j = client.post("/v1/forecast", json=req).json()
    assert j["ringkasan"]["sumber"] == "template"
    assert j["ringkasan"]["alasan"] == "llm_nonaktif"
    assert "booking" in j["ringkasan"]["teks"]


def test_ringkasan_bisa_dimatikan(client, req):
    j = client.post("/v1/forecast?ringkasan=false", json=req).json()
    assert j["ringkasan"] is None


def test_libur_tidak_mengubah_angka(client, req):
    dasar = client.post("/v1/forecast", json=req).json()
    req2 = deepcopy(req)
    req2["hari_libur"] = [
        {"tanggal": "2026-11-10", "nama": "Hari Pahlawan", "jenis": "nasional"},
        {"tanggal": "2026-11-12", "nama": "Cuti Bersama", "jenis": "cuti_bersama"},
    ]
    j = client.post("/v1/forecast", json=req2).json()
    assert j["predicted_bookings"] == dasar["predicted_bookings"]
    assert j["rentang_booking"] == dasar["rentang_booking"]
    assert j["catatan_libur"]["ada_libur_senin_jumat"] is True
    assert j["catatan_libur"]["dipakai_mengubah_angka"] is False
    assert len(j["catatan_libur"]["hari_libur"]) == 2


def test_lebaran_memberi_peringatan(client, req):
    req["hari_libur"] = [{"tanggal": "2026-11-11", "nama": "Idulfitri", "jenis": "lebaran"}]
    kode = [p["kode"] for p in client.post("/v1/forecast", json=req).json()["peringatan"]]
    assert "LEBARAN_DI_MINGGU_TARGET" in kode


def test_pendapatan_dihitung_jika_ada_revenue(client, req):
    j = client.post("/v1/forecast", json=req).json()
    assert j["estimated_revenue_idr"] and j["avg_order_value_idr"]
    rr = j["rentang_revenue"]
    assert rr["bawah_idr"] <= j["estimated_revenue_idr"] <= rr["atas_idr"]


def test_tanpa_revenue_tidak_ada_estimasi_pendapatan(client, req):
    for m in req["weekly_history"]:
        m["revenue_idr"] = None
    j = client.post("/v1/forecast", json=req).json()
    assert j["status"] == "ok" and j["estimated_revenue_idr"] is None
    assert "PENDAPATAN_TIDAK_DIHITUNG" in [p["kode"] for p in j["peringatan"]]


def test_riwayat_pendek_ditolak_status_200(client, req):
    req["weekly_history"] = req["weekly_history"][-5:]
    r = client.post("/v1/forecast", json=req)
    assert r.status_code == 200
    j = r.json()
    assert j["status"] == "ditolak"
    assert j["predicted_bookings"] is None and j["rentang_booking"] is None
    assert "RIWAYAT_PENDEK" in [p["kode"] for p in j["peringatan"]]
    assert j["ringkasan"]["alasan"] == "status_ditolak"
    assert j["ringkasan"]["sumber"] == "template"


def test_riwayat_kosong_ditolak(client, req):
    req["weekly_history"] = []
    j = client.post("/v1/forecast", json=req).json()
    assert j["status"] == "ditolak"


def test_target_tidak_valid_ditolak(client, req):
    req["target_week_start"] = "2026-11-02"  # sama dengan minggu terakhir riwayat
    j = client.post("/v1/forecast", json=req).json()
    assert j["status"] == "ditolak"
    assert "TARGET_TIDAK_VALID" in [p["kode"] for p in j["peringatan"]]


def test_semua_nol_ditolak(client, req):
    for m in req["weekly_history"]:
        m["bookings"] = 0
        m["maintenance_bookings"] = 0
    j = client.post("/v1/forecast", json=req).json()
    assert j["status"] == "ditolak"
    assert "TIDAK_ADA_BOOKING" in [p["kode"] for p in j["peringatan"]]


def test_data_terlambat_memberi_peringatan(client, req):
    req["target_week_start"] = "2026-11-23"
    j = client.post("/v1/forecast", json=req).json()
    assert j["status"] == "ok"
    assert "DATA_TERLAMBAT" in [p["kode"] for p in j["peringatan"]]


def test_minggu_sepi_memberi_peringatan(client, req):
    req["weekly_history"][3]["bookings"] = 0
    req["weekly_history"][3]["maintenance_bookings"] = 0
    j = client.post("/v1/forecast", json=req).json()
    assert "MINGGU_SEPI" in [p["kode"] for p in j["peringatan"]]
    assert j["kualitas_data"]["minggu_booking_nol"] == 1


def test_minggu_hilang_dihitung_nol(client, req):
    del req["weekly_history"][3]  # lubang di tengah, masih 8 minggu kalender
    j = client.post("/v1/forecast", json=req).json()
    assert j["status"] == "ok" and j["kualitas_data"]["minggu_booking_nol"] == 1


@pytest.mark.parametrize(
    "ubah",
    [
        lambda r: r["weekly_history"][0].update(week_start="2026-09-15"),          # bukan Senin
        lambda r: r["weekly_history"][0].update(bookings=-1),                       # negatif
        lambda r: r["weekly_history"][0].update(maintenance_bookings=99),           # > bookings
        lambda r: r["weekly_history"][0].update(priced_bookings=99),                # > bookings
        lambda r: r["weekly_history"].append(dict(r["weekly_history"][0])),         # duplikat
        lambda r: r.pop("target_week_start"),                                        # field wajib
        lambda r: r["hari_libur"].append({"tanggal": "2026-11-10", "nama": "x", "jenis": "aneh"}),
    ],
)
def test_input_tidak_valid_422(client, req, ubah):
    ubah(req)
    r = client.post("/v1/forecast", json=req)
    assert r.status_code == 422, r.text


def test_urutan_riwayat_tidak_berpengaruh(client, req):
    a = client.post("/v1/forecast", json=req).json()
    req["weekly_history"].reverse()
    b = client.post("/v1/forecast", json=req).json()
    assert a["predicted_bookings"] == b["predicted_bookings"]


# ------------------------------------------------------------------ autentikasi
def test_auth_wajib_bila_api_keys_diisi(req):
    with klien_dengan(api_keys="kunci-a, kunci-b") as c:
        assert c.get("/health").status_code == 200  # health tetap terbuka
        assert c.post("/v1/forecast", json=req).status_code == 401
        assert c.post("/v1/forecast", json=req, headers={"X-API-Key": "salah"}).status_code == 401
        assert c.post("/v1/forecast", json=req, headers={"X-API-Key": "kunci-b"}).status_code == 200
        assert c.get("/v1/model-info").status_code == 401


def test_cors_diizinkan_untuk_origin_terdaftar():
    with klien_dengan(cors_origins="https://app.contoh.id") as c:
        r = c.options(
            "/v1/forecast",
            headers={"Origin": "https://app.contoh.id", "Access-Control-Request-Method": "POST"},
        )
        assert r.headers.get("access-control-allow-origin") == "https://app.contoh.id"
