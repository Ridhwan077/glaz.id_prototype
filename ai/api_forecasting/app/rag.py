"""Sistem RAG (Retrieval-Augmented Generation) untuk GLAZ.ID.

Mendukung kombinasi:
- Embedding: Gemini API (`gemini-embedding-001`), lokal (`sentence-transformers` / Ollama), atau fallback `hashing`.
- Vector DB: ChromaDB, FAISS, atau fallback in-memory NumPy cosine similarity.
- Generation: Gemini API, SLM/LLM lokal via Ollama, atau fallback `retrieval_only`.
"""
from __future__ import annotations

import hashlib
import json
import logging
import re
import threading
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Protocol, Tuple

import numpy as np
from pydantic import BaseModel, Field

from .config import RAIZ, Settings
from .schemas import HasilPrakiraan, PermintaanRAG, ResponsRAG, SumberDokumenRAG
from .summary import bangun_payload

log = logging.getLogger("prakiraan.rag")


class JawabanRAGTerstruktur(BaseModel):
    """Skema keluaran terstruktur agar gaya bahasa dan format jawaban RAG konsisten."""

    ringkasan_jawaban: str = Field(
        description="Jawaban inti yang lugas dalam Bahasa Indonesia (2-3 kalimat, gaya operasional bengkel GLAZ.ID)"
    )
    tindak_lanjut: List[str] = Field(
        description="1-3 poin langkah operasional konkret untuk tim/owner (kosong jika pertanyaan murni definisi)"
    )
    acuan_sumber: List[str] = Field(
        description="Nama file sumber yang dipakai dari KONTEKS DOKUMEN (mis. business_rules.md)"
    )


def format_jawaban_rag(obj: JawabanRAGTerstruktur) -> str:
    """Format objek JawabanRAGTerstruktur menjadi teks siap tampil sesuai gaya usaha GLAZ.ID."""
    bagian = [obj.ringkasan_jawaban.strip()]
    poin = [p.strip() for p in obj.tindak_lanjut if p.strip()]
    if poin:
        bagian.append("Tindak lanjut:\n" + "\n".join(f"- {p}" for p in poin))
    sumber = [s.strip() for s in obj.acuan_sumber if s.strip()]
    if sumber:
        bagian.append("Acuan: " + ", ".join(dict.fromkeys(sumber)))
    return "\n\n".join(bagian)


RAG_SYSTEM_PROMPT = """Anda Asisten Analitik & Operasional untuk pemilik bengkel auto-care GLAZ.ID (studio & home service).

GAYA BAHASA USAHA GLAZ.ID:
- Bahasa Indonesia profesional, lugas, hangat, dan praktis untuk pemilik usaha/admin kasir.
- Gunakan istilah operasional bengkel yang konsisten (booking, home service, teknisi, uang jalan, status DONE, tutup buku mingguan).
- Format angka Rupiah memakai standar Indonesia (contoh: Rp 50.000, Rp 14,2 juta).

ATURAN KETAT:
1. Dasarkan jawaban HANYA pada KONTEKS DOKUMEN, DATA KEUANGAN AKTUAL (jika dilampirkan), dan DATA PRAKIRAAN (jika dilampirkan).
2. Jangan mengarang tarif, rumus komisi, metrik KPI, angka keuangan, atau angka prakiraan di luar konteks.
3. Jika menjawab pertanyaan keuangan (pemasukan, pengeluaran, net cash flow, layanan terlaris, payout teknisi, pipeline reminder, atau tren bulanan), bedakan secara jelas antara periode bulan aktif dan keseluruhan rekam tercatat (`keseluruhan_rekam_kas`), dan salin angka dari DATA KEUANGAN AKTUAL tanpa mengubah nilainya.
4. Jika informasi belum tersedia di konteks, sampaikan terus terang di `ringkasan_jawaban` tanpa menebak.
5. Jika pertanyaan di luar cakupan usaha bengkel auto-care, keuangan bengkel, KPI, atau prakiraan booking GLAZ.ID (mis. politik, resep, coding umum, cuaca, hiburan), tolak dengan sopan dan arahkan kembali ke topik usaha GLAZ.ID, dengan `tindak_lanjut: []` dan `acuan_sumber: []`.
6. Jawab sesuai skema JSON yang diminta (`ringkasan_jawaban`, `tindak_lanjut`, `acuan_sumber`).
"""

PESAN_PENOLAKAN_SOPAN = (
    "Mohon maaf, saya adalah asisten khusus operasional, keuangan studio, KPI, dan prakiraan booking untuk bengkel GLAZ.ID Auto Care. "
    "Pertanyaan Anda berada di luar cakupan usaha kami, sehingga saya belum dapat membantu menjawabnya. "
    "Silakan ajukan pertanyaan seputar laporan kas, layanan bengkel, tarif teknisi, KPI dasbor, atau prakiraan booking mingguan GLAZ.ID."
)

KATA_KUNCI_USAHA = {
    "glaz", "glazid", "booking", "bookings", "bengkel", "studio", "workshop", "home service",
    "coating", "ppf", "wrapping", "two-tone", "window film", "tint", "detailing", "polish", "poles", "cuci",
    "maintenance", "wash", "servis", "service", "services", "warranty", "repair", "kendaraan", "mobil", "car", "cars", "vehicle", "garasi", "ukuran",
    "teknisi", "staf", "staff", "pegawai", "detailer", "mechanic", "technician", "technicians", "pemilik", "owner", "jovanca", "deandre",
    "absensi", "kehadiran", "attendance", "hadir", "check-in", "check-out", "jadwal", "schedule", "bentrok",
    "open pool", "ambil tugas", "klaim", "pengingat", "reminder", "reminders", "tautan", "konfirmasi",
    "komisi", "commission", "upah", "wage", "salary", "uang jalan", "jarak", "pelanggan", "customer", "payout", "payouts",
    "paket", "package", "kategori", "layanan", "perawatan", "pricelist", "harga", "price", "tarif", "biaya", "cost", "costs",
    "pendapatan", "omzet", "omset", "revenue", "income", "sales", "buku kas", "kas", "cash", "pemasukan", "pengeluaran", "expense", "expenses", "spending", "transaksi", "transactions",
    "keuangan", "finansial", "finance", "financial", "uang", "duit", "saldo", "arus kas", "cash in", "cash out", "cash flow", "cashflow",
    "net", "surplus", "defisit", "rugi", "untung", "profit", "margin", "beban", "laba", "bersih", "kotor", "selisih",
    "operasional", "chemical", "logistik", "terlaris", "laris", "favorit", "popular", "tren", "trend", "trends", "proyeksi", "projection",
    "kinerja", "performa", "performance", "evaluasi", "insight", "summary", "ringkasan", "overview", "report", "laporan", "rekapan", "statistik",
    "bulan", "bulanan", "month", "monthly", "minggu", "mingguan", "week", "weekly", "tahun", "tahunan", "year", "yearly", "hari", "harian", "daily", "periode", "period",
    "this month", "last month", "this week", "next week", "bulan ini", "bulan lalu", "minggu ini", "minggu depan", "tahun ini", "all time", "overall", "sepanjang", "keseluruhan",
    "januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember",
    "jan", "feb", "mar", "apr", "jun", "jul", "agu", "aug", "sep", "okt", "oct", "nov", "des", "dec",
    "pipeline", "jatuh tempo", "rekap", "catatan", "rekam", "records", "history", "nominal", "rupiah", "idr", "rp",
    "kpi", "dasbor", "dashboard", "avg_order_value", "aov", "average", "final_price", "service_price", "travel_fee",
    "prakiraan", "forecast", "prediksi", "predict", "rentang", "keyakinan", "wape", "mae",
    "hgb", "ridge", "roll4", "minggu sepi", "minggu_sepi", "lebaran", "libur", "holiday",
    "peringatan", "katalog", "antrean", "fifo", "waiting list", "reschedule",
    "done", "cancel", "cancelled", "tutup buku", "kalender", "kasir",
}


KATA_KUNCI_LUAR_USAHA = {
    "cuaca", "weather", "suhu", "iklim", "gempa", "bitcoin", "ethereum", "kripto", "crypto",
    "saham", "stocks", "forex", "inflasi", "suku bunga", "presiden", "president", "menteri", "pemilu", "politik", "politics",
    "piala dunia", "fifa", "sepak bola", "resep", "recipe", "masak", "nasi goreng", "film", "movie", "movies", "horor",
    "musik", "lagu", "song", "meretas", "hack", "wifi", "relativitas", "einstein", "cabai",
    "menanam", "terjemahkan", "translate", "bahasa jepang", "bahasa inggris", "python", "javascript",
    "array", "algoritma", "algorithm", "capital of", "tell me a joke", "joke", "jokes",
}

KATA_KONTEKSTUAL_CUACA = {"hujan"}

KATA_TANYA_KONTEKSTUAL = {
    "bagaimana", "gimana", "kenapa", "mengapa", "jelaskan", "ringkas", "rangkum", "rangkuman", "banding", "perbandingan",
    "rekomendasi", "saran", "strategi", "kondisi", "kesehatan", "angka", "data",
    "total", "berapa", "tertinggi", "terendah", "terbesar", "terkecil", "terbanyak", "naik", "turun",
    "summarize", "compare", "breakdown", "highest", "lowest", "growth", "status", "how much", "how many", "what happened",
}


def cek_di_luar_konteks(
    pertanyaan: str,
    hasil_cari: List[Tuple[DokumenChunk, float]],
    memiliki_prakiraan: bool = False,
    ambang_skor: float = 0.45,
    memiliki_keuangan: bool = False,
) -> bool:
    """Deteksi apakah pertanyaan berada di luar konteks usaha GLAZ.ID."""
    teks = pertanyaan.lower()
    kata_tunggal = set(re.findall(r"[a-z0-9_]+", teks))
    if any(
        (kw in teks) if (" " in kw or "-" in kw) else (kw in kata_tunggal)
        for kw in KATA_KUNCI_LUAR_USAHA
    ):
        return True
    cocok_kata = any(
        (kw in teks) if (" " in kw or "-" in kw) else (kw in kata_tunggal)
        for kw in KATA_KUNCI_USAHA
    )
    if any(kw in kata_tunggal for kw in KATA_KONTEKSTUAL_CUACA) and not cocok_kata:
        return True
    if cocok_kata:
        return False
    if memiliki_prakiraan or memiliki_keuangan:
        cocok_tanya_data = any(
            (kw in teks) if (" " in kw or "-" in kw) else (kw in kata_tunggal)
            for kw in KATA_TANYA_KONTEKSTUAL
        )
        if cocok_tanya_data:
            return False
    skor_teratas = hasil_cari[0][1] if hasil_cari else 0.0
    return skor_teratas < ambang_skor

RAG_FEW_SHOT_EXAMPLES = """CONTOH 1 (Aturan Operasional):
Pertanyaan: Bagaimana menghitung bayaran 2 teknisi untuk Coating Rp 2.000.000 jarak 15 km?
Keluaran JSON:
{
  "ringkasan_jawaban": "Setiap teknisi menerima penuh Rp 50.000 upah dasar, Rp 35.000 uang jalan (Rp 7.000 x 5 km di atas 10 km), dan komisi 5% dari nilai layanan sebesar Rp 100.000, sehingga total Rp 185.000 per teknisi. Untuk 2 teknisi, total biaya tenaga kerja menjadi Rp 370.000 dan uang jalan dicatat sebagai biaya operasional.",
  "tindak_lanjut": [
    "Pastikan kolom nilai layanan (service_price) dan uang jalan (travel_fee) dipisah saat input transaksi.",
    "Catat penugasan kedua teknisi di booking_staff sebelum status pesanan diubah menjadi DONE."
  ],
  "acuan_sumber": ["business_rules.md"]
}

CONTOH 2 (Konteks Prakiraan & Peringatan):
Pertanyaan: Kenapa muncul peringatan HARGA_TERCATAT_RENDAH pada prakiraan minggu ini?
Keluaran JSON:
{
  "ringkasan_jawaban": "Peringatan HARGA_TERCATAT_RENDAH muncul karena kurang dari 80% booking pada riwayat 8 minggu terakhir memiliki harga tercatat. Kondisi ini membuat estimasi pendapatan (Rp 14,2 juta) berisiko kurang akurat dibanding jumlah booking.",
  "tindak_lanjut": [
    "Minta admin kasir melengkapi nominal final_price untuk pesanan berstatus DONE sebelum tutup buku mingguan.",
    "Gunakan rentang booking 80% sebagai acuan utama jadwal teknisi minggu depan."
  ],
  "acuan_sumber": ["katalog_peringatan.json", "kpi_definitions.md"]
}

CONTOH 3 (Insight Data Keuangan Aktual):
Pertanyaan: Bagaimana ringkasan pemasukan, pengeluaran, dan layanan terlaris bulan ini?
Keluaran JSON:
{
  "ringkasan_jawaban": "Pada periode aktif Des 2026 tercatat pemasukan Rp 14.500.000, pengeluaran Rp 2.150.000, sehingga net cash flow Rp 12.350.000 dengan total payout teknisi Rp 1.850.000. Layanan penyumbang pendapatan terbesar bulan ini adalah Coating Plus (3 unit, Rp 9.900.000).",
  "tindak_lanjut": [
    "Pantau kategori pengeluaran terbesar agar margin kas tetap terjaga menjelang akhir bulan.",
    "Tindak lanjuti reminder maintenance yang jatuh tempo dalam 30 hari ke depan sebagai peluang order berulang."
  ],
  "acuan_sumber": ["DATA KEUANGAN AKTUAL GLAZ.ID", "kpi_definitions.md"]
}

CONTOH 4 (Di Luar Konteks Usaha):
Pertanyaan: Siapa pemenang Piala Dunia atau bagaimana resep nasi goreng?
Keluaran JSON:
{
  "ringkasan_jawaban": "Mohon maaf, saya adalah asisten khusus operasional, keuangan studio, KPI, dan prakiraan booking untuk bengkel GLAZ.ID Auto Care. Pertanyaan Anda berada di luar cakupan usaha kami, sehingga saya belum dapat membantu menjawabnya.",
  "tindak_lanjut": [],
  "acuan_sumber": []
}"""

RAG_PROMPT_TEMPLATE = """{few_shot}

---
TUGAS SEKARANG:
PERTANYAAN PENGGUNA:
{pertanyaan}

KONTEKS DOKUMEN:
{blok_dok}
{blok_keuangan}{blok_prakiraan}
Berikan jawaban dalam JSON sesuai skema dengan gaya bahasa usaha GLAZ.ID."""


@dataclass
class DokumenChunk:
    id: str
    sumber: str
    judul: str
    teks: str


# ------------------------------------------------------------------ loader & chunker
def _pecah_markdown(path: Path, sumber_label: str) -> List[DokumenChunk]:
    if not path.exists():
        return []
    isi = path.read_text(encoding="utf-8")
    bagian = re.split(r"(?m)^##\s+", isi)
    chunks: List[DokumenChunk] = []
    for idx, blok in enumerate(bagian):
        blok = blok.strip()
        if not blok:
            continue
        baris = blok.splitlines()
        judul = baris[0].lstrip("# ").strip() if baris else f"Bagian {idx}"
        teks = "\n".join(baris).strip()
        if len(teks) < 20:
            continue
        chunk_id = hashlib.sha1(f"{sumber_label}:{idx}:{judul}".encode()).hexdigest()[:16]
        chunks.append(DokumenChunk(id=chunk_id, sumber=sumber_label, judul=judul, teks=teks))
    return chunks


def _pecah_katalog(path: Path) -> List[DokumenChunk]:
    if not path.exists():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return []
    if isinstance(data, list):
        items = data
    elif isinstance(data, dict) and isinstance(data.get("peringatan"), list):
        items = data["peringatan"]
    elif isinstance(data, dict):
        items = [{"kode": k, **v} for k, v in data.items() if isinstance(v, dict)]
    else:
        items = []
    chunks: List[DokumenChunk] = []
    for item in items:
        kode = item.get("kode", "UNKNOWN")
        tingkat = item.get("tingkat", "info")
        pesan = item.get("pesan", "")
        teks = f"Kode Peringatan: {kode} (tingkat: {tingkat}). Pesan: {pesan}"
        chunks.append(
            DokumenChunk(
                id=f"katalog_{kode}",
                sumber="katalog_peringatan.json",
                judul=f"Peringatan {kode}",
                teks=teks,
            )
        )
    return chunks


def _pilih_path(*kandidat: Path) -> Path:
    for p in kandidat:
        if p.exists():
            return p
    return kandidat[0]


def muat_dokumen_proyek(settings: Settings) -> List[DokumenChunk]:
    """Muat dokumen aturan bisnis, definisi KPI, README ML, dan katalog peringatan."""
    root_repo = RAIZ.parent.parent
    rag_docs = settings.artifacts_dir / "rag_docs"
    kandidat_md = [
        (
            _pilih_path(
                rag_docs / "business_rules.md",
                root_repo / "data-science" / "output" / "fullstack" / "business_rules.md",
            ),
            "business_rules.md",
        ),
        (
            _pilih_path(
                rag_docs / "kpi_definitions.md",
                root_repo / "data-science" / "output" / "fullstack" / "kpi_definitions.md",
            ),
            "kpi_definitions.md",
        ),
        (
            _pilih_path(
                root_repo / "ai" / "training_ML_LLM" / "README.md",
                rag_docs / "training_ML_LLM_README.md",
            ),
            "training_ML_LLM/README.md",
        ),
        (RAIZ / "README.md", "api_forecasting/README.md"),
    ]
    chunks: List[DokumenChunk] = []
    for path, label in kandidat_md:
        chunks.extend(_pecah_markdown(path, label))
    chunks.extend(_pecah_katalog(settings.artifacts_dir / "katalog_peringatan.json"))
    return chunks


# ------------------------------------------------------------------ embedding backends
class Embedder(Protocol):
    nama: str

    def embed(self, teks_list: List[str]) -> np.ndarray: ...


class HashingEmbedder:
    """Embedder deterministik berbasis hashing n-gram kata & karakter (zero-dependency fallback)."""

    nama = "hashing"

    def __init__(self, dim: int = 384):
        self.dim = dim

    def _vektor(self, teks: str) -> np.ndarray:
        vec = np.zeros(self.dim, dtype=np.float32)
        kata = re.findall(r"[a-z0-9_]+", teks.lower())
        token = list(kata)
        for k in kata:
            if len(k) >= 4:
                token.extend(k[i : i + 3] for i in range(len(k) - 2))
        for tok in token:
            h = int(hashlib.md5(tok.encode()).hexdigest(), 16)
            vec[h % self.dim] += 1.0
        norm = np.linalg.norm(vec)
        return vec / norm if norm > 0 else vec

    def embed(self, teks_list: List[str]) -> np.ndarray:
        if not teks_list:
            return np.zeros((0, self.dim), dtype=np.float32)
        return np.vstack([self._vektor(t) for t in teks_list])


class GeminiEmbedder:
    def __init__(self, api_key: str, model: str = "gemini-embedding-001"):
        from google import genai

        self._client = genai.Client(api_key=api_key)
        self._model = model
        self.nama = f"gemini:{model}"

    def embed(self, teks_list: List[str]) -> np.ndarray:
        res = self._client.models.embed_content(model=self._model, contents=teks_list)
        vecs = np.array([e.values for e in res.embeddings], dtype=np.float32)
        norms = np.linalg.norm(vecs, axis=1, keepdims=True)
        return np.divide(vecs, np.where(norms == 0, 1.0, norms))


class SentenceTransformerEmbedder:
    def __init__(self, model_name: str):
        from sentence_transformers import SentenceTransformer

        self._model = SentenceTransformer(model_name)
        self.nama = f"sentence_transformers:{model_name}"

    def embed(self, teks_list: List[str]) -> np.ndarray:
        vecs = self._model.encode(teks_list, normalize_embeddings=True)
        return np.asarray(vecs, dtype=np.float32)


class OllamaEmbedder:
    def __init__(self, base_url: str, model: str):
        self._url = f"{base_url.rstrip('/')}/api/embeddings"
        self._model = model
        self.nama = f"ollama:{model}"

    def embed(self, teks_list: List[str]) -> np.ndarray:
        vecs = []
        for t in teks_list:
            body = json.dumps({"model": self._model, "prompt": t}).encode("utf-8")
            req = urllib.request.Request(self._url, data=body, headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            v = np.asarray(data["embedding"], dtype=np.float32)
            norm = np.linalg.norm(v)
            vecs.append(v / norm if norm > 0 else v)
        return np.vstack(vecs)


def buat_embedder(settings: Settings) -> Embedder:
    pilihan = settings.rag_embedding_backend.lower()
    if pilihan in ("auto", "gemini") and settings.gemini_api_key:
        try:
            return GeminiEmbedder(settings.gemini_api_key, settings.rag_embedding_model)
        except Exception as e:
            log.warning("GeminiEmbedder gagal, mencoba fallback: %s", e)
            return HashingEmbedder()
    if pilihan == "sentence_transformers":
        try:
            return SentenceTransformerEmbedder(settings.rag_local_embedding_model)
        except Exception as e:
            log.warning("SentenceTransformer gagal, fallback ke hashing: %s", e)
    if pilihan == "ollama":
        return OllamaEmbedder(settings.ollama_base_url, settings.ollama_embedding_model)
    return HashingEmbedder()


# ------------------------------------------------------------------ vector stores
class VectorStore(Protocol):
    nama: str

    def indeks(self, chunks: List[DokumenChunk], embeddings: np.ndarray) -> None: ...
    def cari(self, query_vec: np.ndarray, top_k: int) -> List[Tuple[DokumenChunk, float]]: ...


class NumpyVectorStore:
    nama = "numpy"

    def __init__(self):
        self._chunks: List[DokumenChunk] = []
        self._vecs: Optional[np.ndarray] = None

    def indeks(self, chunks: List[DokumenChunk], embeddings: np.ndarray) -> None:
        self._chunks = list(chunks)
        self._vecs = embeddings

    def cari(self, query_vec: np.ndarray, top_k: int) -> List[Tuple[DokumenChunk, float]]:
        if not self._chunks or self._vecs is None or len(self._chunks) == 0:
            return []
        skor = self._vecs @ query_vec.reshape(-1)
        idx_urut = np.argsort(-skor)[:top_k]
        return [(self._chunks[int(i)], float(skor[int(i)])) for i in idx_urut]


class FaissVectorStore:
    nama = "faiss"

    def __init__(self):
        import faiss

        self._faiss = faiss
        self._chunks: List[DokumenChunk] = []
        self._index = None

    def indeks(self, chunks: List[DokumenChunk], embeddings: np.ndarray) -> None:
        self._chunks = list(chunks)
        if len(chunks) == 0:
            self._index = None
            return
        dim = embeddings.shape[1]
        self._index = self._faiss.IndexFlatIP(dim)
        self._index.add(embeddings.astype(np.float32))

    def cari(self, query_vec: np.ndarray, top_k: int) -> List[Tuple[DokumenChunk, float]]:
        if self._index is None or not self._chunks:
            return []
        k = min(top_k, len(self._chunks))
        dists, idxs = self._index.search(query_vec.reshape(1, -1).astype(np.float32), k)
        hasil: List[Tuple[DokumenChunk, float]] = []
        for pos, skor in zip(idxs[0], dists[0]):
            if pos >= 0:
                hasil.append((self._chunks[int(pos)], float(skor)))
        return hasil


class ChromaVectorStore:
    nama = "chromadb"

    def __init__(self, persist_dir: Path):
        import chromadb

        persist_dir.mkdir(parents=True, exist_ok=True)
        self._nama_koleksi = "glaz_knowledge_base"
        self._client = chromadb.PersistentClient(path=str(persist_dir))
        self._koleksi = self._client.get_or_create_collection(
            name=self._nama_koleksi,
            metadata={"hnsw:space": "cosine"},
        )

    def indeks(self, chunks: List[DokumenChunk], embeddings: np.ndarray) -> None:
        if not chunks:
            return
        try:
            self._client.delete_collection(self._nama_koleksi)
        except Exception:
            pass
        self._koleksi = self._client.get_or_create_collection(
            name=self._nama_koleksi,
            metadata={"hnsw:space": "cosine"},
        )
        self._koleksi.upsert(
            ids=[c.id for c in chunks],
            documents=[c.teks for c in chunks],
            metadatas=[{"sumber": c.sumber, "judul": c.judul} for c in chunks],
            embeddings=embeddings.tolist(),
        )

    def cari(self, query_vec: np.ndarray, top_k: int) -> List[Tuple[DokumenChunk, float]]:
        total = self._koleksi.count()
        if total == 0:
            return []
        res = self._koleksi.query(
            query_embeddings=[query_vec.reshape(-1).tolist()],
            n_results=min(top_k, total),
        )
        hasil: List[Tuple[DokumenChunk, float]] = []
        for cid, doc, meta, dist in zip(
            res["ids"][0], res["documents"][0], res["metadatas"][0], res["distances"][0]
        ):
            chunk = DokumenChunk(id=cid, sumber=meta["sumber"], judul=meta["judul"], teks=doc)
            hasil.append((chunk, float(1.0 - dist)))
        return hasil


def buat_vector_store(settings: Settings) -> VectorStore:
    pilihan = settings.rag_vector_backend.lower()
    if pilihan in ("auto", "chromadb"):
        try:
            return ChromaVectorStore(settings.rag_chroma_dir)
        except Exception as e:
            if pilihan == "chromadb":
                log.warning("ChromaDB gagal dimuat, fallback ke NumPy: %s", e)
    if pilihan in ("auto", "faiss"):
        try:
            return FaissVectorStore()
        except Exception as e:
            if pilihan == "faiss":
                log.warning("FAISS gagal dimuat, fallback ke NumPy: %s", e)
    return NumpyVectorStore()


# ------------------------------------------------------------------ layanan RAG
RAGGenerator = Callable[[str, List[DokumenChunk], Optional[Dict]], str]


class LayananRAG:
    """Mengorkestrasi indexing dokumen proyek, retrieval vektor, dan generasi jawaban."""

    def __init__(
        self,
        settings: Settings,
        chunks: Optional[List[DokumenChunk]] = None,
        generator: Optional[RAGGenerator] = None,
    ):
        self.s = settings
        self._generator = generator
        self._embedder = buat_embedder(settings)
        self._store = buat_vector_store(settings)
        self._gemini_client = None
        self._gemini_types = None
        self._lock = threading.RLock()

        if generator is None and settings.llm_enabled and settings.rag_provider in ("auto", "gemini") and settings.gemini_api_key:
            try:
                from google import genai
                from google.genai import types

                self._gemini_types = types
                self._gemini_client = genai.Client(
                    api_key=settings.gemini_api_key,
                    http_options=types.HttpOptions(timeout=settings.llm_timeout_ms),
                )
            except Exception as e:
                log.warning("Klien Gemini RAG tidak dapat dibuat: %s", e)

        self._chunks = chunks if chunks is not None else muat_dokumen_proyek(settings)
        self.reindex(self._chunks)

    @property
    def jumlah_dokumen(self) -> int:
        return len(self._chunks)

    @property
    def backend_vektor(self) -> str:
        return self._store.nama

    @property
    def backend_embedding(self) -> str:
        return self._embedder.nama

    def reindex(self, chunks: Optional[List[DokumenChunk]] = None) -> int:
        with self._lock:
            if chunks is not None:
                self._chunks = chunks
            else:
                self._chunks = muat_dokumen_proyek(self.s)
            if not self._chunks:
                return 0
            try:
                embs = self._embedder.embed([f"{c.judul}\n{c.teks}" for c in self._chunks])
            except Exception as e:
                log.warning("Embedding gagal saat reindex, fallback ke HashingEmbedder: %s", e)
                self._embedder = HashingEmbedder()
                embs = self._embedder.embed([f"{c.judul}\n{c.teks}" for c in self._chunks])
            try:
                self._store.indeks(self._chunks, embs)
            except Exception as e:
                log.warning("Vector store %s gagal mengindeks, fallback ke NumPy: %s", self._store.nama, e)
                self._store = NumpyVectorStore()
                self._store.indeks(self._chunks, embs)
            return len(self._chunks)

    def _bangun_prompt(
        self,
        pertanyaan: str,
        konteks: List[DokumenChunk],
        payload_prakiraan: Optional[Dict],
        konteks_keuangan: Optional[Dict[str, Any]] = None,
    ) -> str:
        blok_dok = "\n\n".join(
            f"[{i + 1}] ({c.sumber} — {c.judul})\n{c.teks}" for i, c in enumerate(konteks)
        )
        blok_keuangan = (
            "\nDATA KEUANGAN AKTUAL GLAZ.ID:\n"
            + json.dumps(konteks_keuangan, ensure_ascii=False, indent=2)
            + "\n"
            if konteks_keuangan is not None
            else ""
        )
        blok_prakiraan = (
            "\nDATA PRAKIRAAN:\n" + json.dumps(payload_prakiraan, ensure_ascii=False, indent=2) + "\n"
            if payload_prakiraan is not None
            else ""
        )
        return RAG_PROMPT_TEMPLATE.format(
            few_shot=RAG_FEW_SHOT_EXAMPLES,
            pertanyaan=pertanyaan,
            blok_dok=blok_dok or "(tidak ada dokumen relevan)",
            blok_keuangan=blok_keuangan,
            blok_prakiraan=blok_prakiraan,
        )

    def _panggil_gemini(self, prompt: str) -> str:
        r = self._gemini_client.models.generate_content(
            model=self.s.gemini_model,
            contents=prompt,
            config=self._gemini_types.GenerateContentConfig(
                system_instruction=RAG_SYSTEM_PROMPT,
                temperature=self.s.llm_temperature,
                response_mime_type="application/json",
                response_schema=JawabanRAGTerstruktur,
            ),
        )
        if isinstance(getattr(r, "parsed", None), JawabanRAGTerstruktur):
            return format_jawaban_rag(r.parsed)
        teks = (r.text or "").strip()
        try:
            return format_jawaban_rag(JawabanRAGTerstruktur(**json.loads(teks)))
        except Exception:
            return teks

    def _panggil_ollama(self, prompt: str) -> str:
        url = f"{self.s.ollama_base_url.rstrip('/')}/api/chat"
        body = json.dumps(
            {
                "model": self.s.ollama_model,
                "messages": [
                    {"role": "system", "content": RAG_SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
                "format": JawabanRAGTerstruktur.model_json_schema(),
                "stream": False,
                "options": {"temperature": self.s.llm_temperature},
            }
        ).encode("utf-8")
        req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=max(10, self.s.llm_timeout_ms // 1000)) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        teks = data["message"]["content"].strip()
        try:
            return format_jawaban_rag(JawabanRAGTerstruktur(**json.loads(teks)))
        except Exception:
            return teks

    @staticmethod
    def _rp(val: Any) -> str:
        try:
            angka = int(round(float(val or 0)))
        except (TypeError, ValueError):
            angka = 0
        return "Rp " + f"{angka:,}".replace(",", ".")

    def _fallback_retrieval(
        self,
        konteks: List[DokumenChunk],
        konteks_keuangan: Optional[Dict[str, Any]] = None,
        payload_prakiraan: Optional[Dict] = None,
    ) -> str:
        if konteks_keuangan:
            periode = (konteks_keuangan.get("periode_aktif") or {}).get("label") or "periode aktif"
            bulan = konteks_keuangan.get("ringkasan_bulan_aktif") or {}
            semua = konteks_keuangan.get("keseluruhan_rekam_kas") or {}
            baris = [
                f"Ringkasan langsung catatan keuangan GLAZ.ID ({periode}, mode tanpa LLM):",
                f"Bulan {periode}: Pemasukan {self._rp(bulan.get('total_pemasukan_idr'))}, "
                f"Pengeluaran {self._rp(bulan.get('total_pengeluaran_idr'))}, "
                f"Net Cash Flow {self._rp(bulan.get('net_cash_flow_idr'))}, "
                f"Payout Teknisi {self._rp(bulan.get('total_payout_teknisi_idr'))} "
                f"({int(bulan.get('jumlah_booking_selesai') or 0)} booking selesai).",
            ]
            if semua:
                baris.append(
                    f"Keseluruhan rekam kas ({semua.get('rentang_tanggal') or '-'}): "
                    f"Pemasukan {self._rp(semua.get('total_pemasukan_idr'))}, "
                    f"Pengeluaran {self._rp(semua.get('total_pengeluaran_idr'))}, "
                    f"Net {self._rp(semua.get('net_cash_flow_idr'))}."
                )
            top_layanan = konteks_keuangan.get("rincian_layanan_bulan_aktif") or semua.get("top_layanan_keseluruhan") or []
            if top_layanan:
                top = top_layanan[0]
                nama_svc = top.get("serviceName") or top.get("layanan") or "-"
                unit_svc = top.get("bookingCount") or top.get("jumlah_booking") or 0
                rev_svc = top.get("totalRevenue") or top.get("total_pendapatan_idr") or 0
                baris.append(f"Layanan tertinggi: {nama_svc} ({unit_svc} unit, {self._rp(rev_svc)}).")
            if payload_prakiraan and payload_prakiraan.get("predicted_bookings") is not None:
                baris.append(
                    f"Prakiraan minggu {payload_prakiraan.get('minggu_target', {}).get('tampil', '')}: "
                    f"~{payload_prakiraan.get('predicted_bookings')} booking "
                    f"(keyakinan {payload_prakiraan.get('tingkat_keyakinan')})."
                )
            if konteks:
                acuan = ", ".join(dict.fromkeys(c.sumber for c in konteks[:2]))
                baris.append(f"Acuan dokumen: {acuan}")
            return "\n\n".join(baris)

        if not konteks:
            return "Belum ada dokumen relevan yang ditemukan di basis pengetahuan."
        ringkas = " | ".join(f"[{c.sumber}: {c.judul}] {c.teks[:220]}..." for c in konteks[:2])
        return f"Model LLM tidak aktif. Ringkasan dokumen terkait: {ringkas}"

    def tanya(self, req: PermintaanRAG) -> ResponsRAG:
        top_k = req.top_k or self.s.rag_top_k
        with self._lock:
            backend_vektor_aktif = self._store.nama
            backend_embedding_aktif = self._embedder.nama
            chunks_snapshot = list(self._chunks)
            try:
                q_vec = self._embedder.embed([req.pertanyaan])[0]
                hasil_cari = self._store.cari(q_vec, top_k=top_k)
            except Exception as e:
                log.warning(
                    "Embedding pertanyaan gagal (%s), fallback sementara ke HashingEmbedder untuk permintaan ini: %s",
                    self._embedder.nama,
                    e,
                )
                temp_embedder = HashingEmbedder()
                temp_store = NumpyVectorStore()
                if chunks_snapshot:
                    temp_embs = temp_embedder.embed([f"{c.judul}\n{c.teks}" for c in chunks_snapshot])
                    temp_store.indeks(chunks_snapshot, temp_embs)
                    q_vec = temp_embedder.embed([req.pertanyaan])[0]
                    hasil_cari = temp_store.cari(q_vec, top_k=top_k)
                else:
                    hasil_cari = []
                backend_vektor_aktif = temp_store.nama
                backend_embedding_aktif = temp_embedder.nama

        if cek_di_luar_konteks(
            req.pertanyaan,
            hasil_cari,
            memiliki_prakiraan=req.hasil_prakiraan is not None,
            memiliki_keuangan=req.konteks_keuangan is not None,
        ):
            return ResponsRAG(
                jawaban=PESAN_PENOLAKAN_SOPAN,
                sumber="out_of_context",
                model_llm=None,
                backend_vektor=backend_vektor_aktif,
                backend_embedding=backend_embedding_aktif,
                konteks=[],
            )

        chunks_terpilih = [c for c, _ in hasil_cari]

        payload_prakiraan = (
            bangun_payload(req.hasil_prakiraan)
            if req.hasil_prakiraan is not None and req.hasil_prakiraan.status == "ok"
            else None
        )
        prompt = self._bangun_prompt(
            req.pertanyaan,
            chunks_terpilih,
            payload_prakiraan,
            konteks_keuangan=req.konteks_keuangan,
        )

        sumber_gen = "retrieval_only"
        model_llm = None
        jawaban = ""

        if self._generator is not None:
            jawaban = self._generator(req.pertanyaan, chunks_terpilih, payload_prakiraan)
            sumber_gen = "gemini"
            model_llm = "custom"
        elif self.s.rag_provider in ("auto", "gemini") and self._gemini_client is not None:
            try:
                jawaban = self._panggil_gemini(prompt)
                sumber_gen = "gemini"
                model_llm = self.s.gemini_model
            except Exception as e:
                log.warning("Gemini RAG gagal, fallback ke retrieval_only: %s", e)
        elif self.s.rag_provider == "ollama":
            try:
                jawaban = self._panggil_ollama(prompt)
                sumber_gen = "ollama"
                model_llm = self.s.ollama_model
            except Exception as e:
                log.warning("Ollama RAG gagal, fallback ke retrieval_only: %s", e)

        if not jawaban:
            jawaban = self._fallback_retrieval(
                chunks_terpilih,
                konteks_keuangan=req.konteks_keuangan,
                payload_prakiraan=payload_prakiraan,
            )
            sumber_gen = "retrieval_only"
            model_llm = None

        konteks_api = [
            SumberDokumenRAG(
                id=c.id,
                sumber=c.sumber,
                judul=c.judul,
                skor=round(skor, 4),
                cuplikan=(c.teks[:277].rstrip() + "...") if len(c.teks) > 280 else c.teks,
            )
            for c, skor in hasil_cari
        ]
        return ResponsRAG(
            jawaban=jawaban,
            sumber=sumber_gen,
            model_llm=model_llm,
            backend_vektor=backend_vektor_aktif,
            backend_embedding=backend_embedding_aktif,
            konteks=konteks_api,
        )
