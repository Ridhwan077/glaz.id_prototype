import pytest

from app.summary import RingkasanLLM, ekstrak_angka, periksa_ringkasan
from tests.conftest import klien_dengan


def llm_baik(payload):
    r = payload["rentang_booking"]
    teks = (
        f"Perkiraan booking minggu {payload['minggu_target']['tampil']} sekitar {payload['predicted_bookings']:.1f}, "
        f"dengan rentang 80% antara {r['bawah']} dan {r['atas']}. Tingkat keyakinan {payload['tingkat_keyakinan']}."
    )
    if payload["pendapatan_tampil"]:
        teks += f" Estimasi pendapatan sekitar {payload['pendapatan_tampil']['estimasi']}."
    if payload["tingkat_keyakinan"] == "rendah":
        teks += " Anggap ini perkiraan kasar, bukan target."
    kode = [p["kode"] for p in payload["peringatan"] if p["tingkat"] == "peringatan"]
    return RingkasanLLM(ringkasan=teks, kode_peringatan_disebut=kode)


def llm_halusinasi(payload):
    o = llm_baik(payload)
    return RingkasanLLM(ringkasan=o.ringkasan.replace(f"{payload['predicted_bookings']:.1f}", "42,5"),
                        kode_peringatan_disebut=o.kode_peringatan_disebut)


def llm_error(payload):
    raise TimeoutError("timeout")


def test_llm_lolos_guardrail(req):
    with klien_dengan(summary_generator=llm_baik) as c:
        j = c.post("/v1/forecast", json=req).json()
        assert j["ringkasan"]["sumber"] == "llm"
        assert j["ringkasan"]["alasan"] == "lolos_guardrail"
        assert j["ringkasan"]["model_llm"]
        assert c.get("/health").json()["llm_aktif"] is True


def test_llm_halusinasi_jatuh_ke_template(req):
    with klien_dengan(summary_generator=llm_halusinasi) as c:
        j = c.post("/v1/forecast", json=req).json()
        assert j["ringkasan"]["sumber"] == "template"
        assert j["ringkasan"]["alasan"] == "gagal_guardrail"
        assert "42" not in j["ringkasan"]["teks"]


def test_llm_error_jatuh_ke_template(req):
    with klien_dengan(summary_generator=llm_error) as c:
        j = c.post("/v1/forecast", json=req).json()
        assert j["status"] == "ok" and j["predicted_bookings"] > 0  # angka tetap ada
        assert j["ringkasan"]["alasan"] == "llm_error"


def test_ditolak_tidak_memanggil_llm(req):
    panggilan = []
    def gen(p):
        panggilan.append(1)
        return llm_baik(p)
    req["weekly_history"] = req["weekly_history"][-3:]
    with klien_dengan(summary_generator=gen) as c:
        j = c.post("/v1/forecast", json=req).json()
        assert j["ringkasan"]["alasan"] == "status_ditolak" and not panggilan


def test_cache_mencegah_panggilan_berulang(req):
    n = []
    def gen(p):
        n.append(1)
        return llm_baik(p)
    with klien_dengan(summary_generator=gen) as c:
        a = c.post("/v1/forecast", json=req).json()
        b = c.post("/v1/forecast", json=req).json()
        assert len(n) == 1
        assert b["ringkasan"]["alasan"] == "cache" and b["ringkasan"]["teks"] == a["ringkasan"]["teks"]


def test_ringkasan_false_tidak_memanggil_llm(req):
    n = []
    with klien_dengan(summary_generator=lambda p: n.append(1) or llm_baik(p)) as c:
        c.post("/v1/forecast?ringkasan=false", json=req)
        assert not n


# ------------------------------------------------------------------ unit guardrail
def test_ekstrak_angka_format_indonesia():
    assert ekstrak_angka("sekitar 9,9 booking, Rp 17,5 juta, 17.466.875, 80%") == [9.9, 17.5, 17466875.0, 80.0]


@pytest.fixture
def payload(client, req):
    from app.summary import bangun_payload
    from app.schemas import PermintaanPrakiraan
    hasil = client.app.state.mesin.prakiraan(PermintaanPrakiraan(**req))
    return bangun_payload(hasil)


def test_guardrail_menangkap_berbagai_kesalahan(payload):
    ok = llm_baik(payload)
    assert periksa_ringkasan(ok, payload) == []

    sal = RingkasanLLM(ringkasan=ok.ringkasan.replace("rendah", "tinggi"), kode_peringatan_disebut=ok.kode_peringatan_disebut)
    assert any("keyakinan" in m for m in periksa_ringkasan(sal, payload))

    tanpa_kode = RingkasanLLM(ringkasan=ok.ringkasan, kode_peringatan_disebut=[])
    assert any("peringatan tidak disampaikan" in m for m in periksa_ringkasan(tanpa_kode, payload))

    tanpa_rentang = RingkasanLLM(ringkasan="Booking sekitar 9,9. Tingkat keyakinan rendah. bukan target",
                                 kode_peringatan_disebut=ok.kode_peringatan_disebut)
    assert any("rentang" in m for m in periksa_ringkasan(tanpa_rentang, payload))

    kosong = RingkasanLLM(ringkasan="  ", kode_peringatan_disebut=[])
    assert periksa_ringkasan(kosong, payload) == ["ringkasan kosong"]
