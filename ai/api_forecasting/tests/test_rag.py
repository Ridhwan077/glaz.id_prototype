from app.config import RAIZ, Settings
from app.rag import (
    HashingEmbedder,
    JawabanRAGTerstruktur,
    LayananRAG,
    NumpyVectorStore,
    PESAN_PENOLAKAN_SOPAN,
    buat_embedder,
    format_jawaban_rag,
    muat_dokumen_proyek,
)
from app.schemas import PermintaanRAG
from tests.conftest import klien_dengan, settings_uji


def test_muat_dokumen_proyek_menemukan_sumber():
    chunks = muat_dokumen_proyek(settings_uji())
    sumber = {c.sumber for c in chunks}
    assert len(chunks) > 0
    assert "business_rules.md" in sumber
    assert "kpi_definitions.md" in sumber
    assert "katalog_peringatan.json" in sumber


def test_hashing_embedder_dan_numpy_vector_store_relevan():
    chunks = muat_dokumen_proyek(settings_uji())
    embedder = HashingEmbedder()
    store = NumpyVectorStore()
    store.indeks(chunks, embedder.embed([f"{c.judul}\n{c.teks}" for c in chunks]))

    q_vec = embedder.embed(["aturan komisi teknisi dan uang jalan home service"])[0]
    hasil = store.cari(q_vec, top_k=3)
    assert len(hasil) == 3
    assert any(c.sumber == "business_rules.md" for c, _ in hasil)


def test_rag_ask_fallback_tanpa_llm(client):
    r = client.post("/v1/rag/ask", json={"pertanyaan": "Apa arti peringatan MINGGU_SEPI?", "top_k": 3})
    assert r.status_code == 200
    j = r.json()
    assert j["sumber"] == "retrieval_only"
    assert j["backend_vektor"] in ("chromadb", "faiss", "numpy")
    assert j["backend_embedding"] == "hashing"
    assert len(j["konteks"]) >= 1
    assert any("MINGGU_SEPI" in k["cuplikan"] or "MINGGU_SEPI" in k["judul"] for k in j["konteks"])


def test_rag_ask_dengan_generator_dan_konteks_prakiraan(req):
    def fake_rag(pertanyaan, konteks, payload_prakiraan):
        assert payload_prakiraan is not None
        assert "predicted_bookings" in payload_prakiraan
        return f"Berdasarkan {len(konteks)} dokumen: prakiraan {payload_prakiraan['predicted_bookings']}."

    with klien_dengan(rag_generator=fake_rag, rag_vector_backend="numpy", rag_embedding_backend="hashing") as c:
        hasil_forecast = c.post("/v1/forecast?ringkasan=false", json=req).json()
        r = c.post(
            "/v1/rag/ask",
            json={
                "pertanyaan": "Jelaskan kondisi prakiraan minggu ini dan aturan komisi",
                "hasil_prakiraan": hasil_forecast,
            },
        )
        assert r.status_code == 200
        j = r.json()
        assert j["sumber"] == "gemini"
        assert j["model_llm"] == "custom"
        assert "prakiraan" in j["jawaban"]


def test_health_dan_reindex(client):
    h = client.get("/health").json()
    assert h["rag_aktif"] is True
    assert h["rag_dokumen"] > 0

    rx = client.post("/v1/rag/reindex")
    assert rx.status_code == 200
    assert rx.json()["status"] == "ok"
    assert rx.json()["jumlah_dokumen"] > 0


def test_prompt_terstruktur_dan_format_jawaban():
    layanan = LayananRAG(settings_uji(rag_vector_backend="numpy", rag_embedding_backend="hashing"))
    prompt = layanan._bangun_prompt("Berapa komisi teknisi?", layanan._chunks[:1], None)
    assert "CONTOH 1" in prompt and "CONTOH 2" in prompt
    assert "TUGAS SEKARANG:" in prompt
    assert "PERTANYAAN PENGGUNA:" in prompt
    assert "KONTEKS DOKUMEN:" in prompt

    terstruktur = JawabanRAGTerstruktur(
        ringkasan_jawaban="Komisi bawaan teknisi adalah 5% dari nilai layanan.",
        tindak_lanjut=["Pisahkan kolom nilai layanan dan uang jalan."],
        acuan_sumber=["business_rules.md"],
    )
    hasil = format_jawaban_rag(terstruktur)
    assert "Tindak lanjut:" in hasil
    assert "- Pisahkan kolom nilai layanan dan uang jalan." in hasil
    assert "Acuan: business_rules.md" in hasil


PERTANYAAN_DI_LUAR_KONTEKS = [
    "Siapa presiden pertama Republik Indonesia?",
    "Buatkan resep nasi goreng spesial yang enak",
    "Bagaimana cara membuat kode Python untuk mengurutkan array?",
    "Berapa prakiraan cuaca di Jakarta besok pagi?",
    "Siapa pemenang Piala Dunia FIFA 2022?",
    "Apa penyebab inflasi dan kenaikan suku bunga bank sentral?",
    "Bagaimana cara meretas jaringan WiFi tetangga?",
    "Berikan rekomendasi film horor terbaik tahun ini",
    "Jelaskan teori relativitas umum Albert Einstein",
    "Berapa harga Bitcoin dan Ethereum hari ini?",
    "Bagaimana cara menanam cabai rawit di pot?",
    "Terjemahkan kalimat ini ke dalam bahasa Jepang: selamat pagi",
]


def test_tolak_pertanyaan_di_luar_konteks(client):
    for q in PERTANYAAN_DI_LUAR_KONTEKS:
        r = client.post("/v1/rag/ask", json={"pertanyaan": q})
        assert r.status_code == 200
        j = r.json()
        assert j["sumber"] == "out_of_context", f"Seharusnya ditolak: {q}"
        assert j["konteks"] == []
        assert "Mohon maaf" in j["jawaban"]
        assert j["jawaban"] == PESAN_PENOLAKAN_SOPAN


def test_pertanyaan_dalam_konteks_tidak_ikut_tertolak():
    layanan = LayananRAG(settings_uji(rag_vector_backend="numpy", rag_embedding_backend="hashing"))
    for q in [
        "Berapa komisi teknisi untuk layanan coating?",
        "Apa arti peringatan MINGGU_SEPI?",
        "Bagaimana rumus uang jalan home service?",
    ]:
        resp = layanan.tanya(PermintaanRAG(pertanyaan=q))
        assert resp.sumber != "out_of_context", f"Pertanyaan usaha malah ditolak: {q}"
        assert len(resp.konteks) > 0


def test_buat_embedder_auto_tanpa_gemini_pakai_hashing():
    emb = buat_embedder(settings_uji(rag_embedding_backend="auto", gemini_api_key=""))
    assert emb.nama == "hashing"


def test_tanya_fallback_saat_embedder_error_runtime():
    class EmbedderGagalSaatQuery:
        nama = "mock_gagal"

        def __init__(self):
            self._base = HashingEmbedder()
            self._dipanggil = 0

        def embed(self, teks_list):
            self._dipanggil += 1
            if self._dipanggil > 1:
                raise RuntimeError("429 quota exceeded")
            return self._base.embed(teks_list)

    layanan = LayananRAG(settings_uji(rag_vector_backend="numpy", rag_embedding_backend="hashing"))
    layanan._embedder = EmbedderGagalSaatQuery()
    layanan.reindex(layanan._chunks)

    resp = layanan.tanya(PermintaanRAG(pertanyaan="Berapa komisi teknisi untuk coating?"))
    assert resp.sumber != "out_of_context"
    assert resp.backend_embedding == "hashing"
    assert len(resp.konteks) > 0


def test_pertanyaan_operasional_v2_tidak_ditolak():
    layanan = LayananRAG(settings_uji(rag_vector_backend="numpy", rag_embedding_backend="hashing"))
    for q in [
        "Bagaimana aturan absensi staf harian?",
        "Apa saja kategori perawatan yang tersedia?",
        "Bagaimana cara kerja pengingat 6 bulan?",
        "Kapan jadwal dianggap bentrok?",
        "Bagaimana alur klaim tugas open pool?",
    ]:
        resp = layanan.tanya(PermintaanRAG(pertanyaan=q))
        assert resp.sumber != "out_of_context", f"Pertanyaan V2 ditolak: {q}"
        assert len(resp.konteks) > 0


def test_settings_muat_env_dari_direktori_lain(monkeypatch, tmp_path):
    # Pastikan config membaca .env dari RAIZ walaupun CWD berada di luar ai/api_forecasting
    monkeypatch.chdir(tmp_path)
    env_files = Settings.model_config.get("env_file")
    assert RAIZ / ".env" in env_files


def test_rag_dengan_konteks_keuangan_dan_tolak_ood(client, req):
    konteks_keu = {
        "periode_aktif": {"tahun": 2026, "bulan": 12, "label": "Des 2026"},
        "ringkasan_bulan_aktif": {
            "total_pemasukan_idr": 14500000,
            "total_pengeluaran_idr": 2150000,
            "net_cash_flow_idr": 12350000,
            "total_payout_teknisi_idr": 1850000,
            "jumlah_booking_selesai": 5,
        },
        "keseluruhan_rekam_kas": {
            "total_pemasukan_idr": 82000000,
            "total_pengeluaran_idr": 9500000,
            "net_cash_flow_idr": 72500000,
            "rentang_tanggal": "2026-09-14 s/d 2026-12-18",
        },
        "rincian_layanan_bulan_aktif": [
            {"serviceName": "Coating Plus", "bookingCount": 3, "totalRevenue": 9900000, "percentage": 68.3}
        ],
    }

    r = client.post(
        "/v1/rag/ask",
        json={
            "pertanyaan": "Berapa pemasukan, pengeluaran, dan layanan terlaris bulan ini?",
            "konteks_keuangan": konteks_keu,
        },
    )
    assert r.status_code == 200
    j = r.json()
    assert j["sumber"] == "retrieval_only"
    assert "14.500.000" in j["jawaban"]
    assert "Coating Plus" in j["jawaban"]

    layanan = LayananRAG(settings_uji(rag_vector_backend="numpy", rag_embedding_backend="hashing"))
    prompt = layanan._bangun_prompt("Ringkas keuangan", layanan._chunks[:1], None, konteks_keuangan=konteks_keu)
    assert "DATA KEUANGAN AKTUAL GLAZ.ID:" in prompt
    assert "Coating Plus" in prompt

    # Pastikan OOD tetap ditolak walaupun konteks keuangan + prakiraan ikut dikirim
    hasil_forecast = client.post("/v1/forecast?ringkasan=false", json=req).json()
    for q_ood in [
        "Buatkan resep nasi goreng spesial yang enak",
        "What is the capital of France?",
    ]:
        r_ood = client.post(
            "/v1/rag/ask",
            json={
                "pertanyaan": q_ood,
                "hasil_prakiraan": hasil_forecast,
                "konteks_keuangan": konteks_keu,
            },
        )
        assert r_ood.status_code == 200
        assert r_ood.json()["sumber"] == "out_of_context"

    # Pertanyaan ringkas dalam Bahasa Inggris / campuran terkait keuangan harus lolos
    for q_en in ["summary this month", "how is our profit this month?", "top service overall"]:
        r_en = client.post(
            "/v1/rag/ask",
            json={
                "pertanyaan": q_en,
                "hasil_prakiraan": hasil_forecast,
                "konteks_keuangan": konteks_keu,
            },
        )
        assert r_en.status_code == 200
        assert r_en.json()["sumber"] != "out_of_context", f"Pertanyaan bisnis gagal lolos: {q_en}"
