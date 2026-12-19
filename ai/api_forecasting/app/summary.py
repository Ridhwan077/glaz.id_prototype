"""Ringkasan prakiraan: LLM (Gemini) menarasikan hasil prakiraan, dijaga guardrail, dengan fallback template.

LLM TIDAK menghitung apa pun. Semua angka berasal dari HasilPrakiraan; keluaran LLM diperiksa
sebelum dipakai, dan bila gagal sistem memakai template tetap.
"""
import hashlib
import json
import logging
import re
import threading
import time
from collections import OrderedDict
from datetime import timedelta
from typing import Callable, Dict, List, Optional

from pydantic import BaseModel, Field

from .config import Settings
from .schemas import HasilPrakiraan, RingkasanAPI

log = logging.getLogger("prakiraan.summary")

BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]


# ------------------------------------------------------------------ template (fallback)
def format_rp(x: float) -> str:
    return f"Rp {x / 1e9:.1f} miliar".replace(".", ",") if x >= 1e9 else f"Rp {x / 1e6:.1f} juta".replace(".", ",")


def format_tgl(d) -> str:
    return f"{d.day} {BULAN[d.month - 1]} {d.year}"


def ringkasan_templat(h: HasilPrakiraan) -> str:
    if h.status == "ditolak":
        alasan = " ".join(p.pesan for p in h.peringatan if p.tingkat == "blokir")
        return f"Prakiraan belum dapat dibuat. {alasan}"
    akhir = h.target_week_start + timedelta(days=6)
    r = h.rentang_booking
    teks = [
        f"Perkiraan booking minggu {format_tgl(h.target_week_start)} sampai {format_tgl(akhir)}: "
        f"sekitar {f'{h.predicted_bookings:.1f}'.replace('.', ',')} booking, dengan rentang {int(r.tingkat * 100)}% antara {r.bawah} dan {r.atas}. "
        f"Tingkat keyakinan: {h.tingkat_keyakinan}."
    ]
    if h.estimated_revenue_idr is not None:
        rr = h.rentang_revenue
        teks.append(
            f"Estimasi pendapatan sekitar {format_rp(h.estimated_revenue_idr)} "
            f"(rentang kasar {format_rp(rr.bawah_idr)} sampai {format_rp(rr.atas_idr)})."
        )
    c = h.catatan_libur
    if c.hari_libur:
        nama = ", ".join(sorted({x.nama for x in c.hari_libur}))
        teks.append(
            f"Minggu itu ada hari libur ({nama}); pengaruhnya pada booking belum terbukti, jadi tidak dipakai mengubah angka."
        )
    teks += [p.pesan for p in h.peringatan if p.tingkat == "peringatan"]
    if h.tingkat_keyakinan == "rendah":
        teks.append("Anggap ini perkiraan kasar, bukan target.")
    return " ".join(teks)


# ------------------------------------------------------------------ skema & prompt LLM
class RingkasanLLM(BaseModel):
    ringkasan: str = Field(description="Ringkasan prakiraan dalam Bahasa Indonesia, 3-4 kalimat")
    kode_peringatan_disebut: List[str] = Field(
        description="Kode peringatan (field 'kode') yang sudah disampaikan di ringkasan"
    )


SYSTEM_PROMPT = """Anda asisten analitik untuk pemilik bengkel auto-care GLAZ.ID.
Tugas: tulis ringkasan prakiraan booking mingguan dalam Bahasa Indonesia yang lugas dan profesional dari JSON yang diberikan.

ATURAN WAJIB:
1. Gunakan HANYA angka yang ada di JSON. Jangan menghitung ulang, membulatkan sendiri, atau menambah angka baru.
2. Untuk tanggal dan rupiah, salin teks pada field 'tampil' / 'pendapatan_tampil' apa adanya.
3. Sebut perkiraan booking, rentang 80% (bawah dan atas), dan tingkat keyakinan.
4. Jika ada estimasi pendapatan, sebutkan beserta rentang kasarnya. Jika tidak ada, jangan menyebut pendapatan.
5. Sampaikan SEMUA peringatan berlevel 'peringatan' dengan bahasa sederhana, dan isi 'kode_peringatan_disebut' dengan kodenya.
6. Jika tingkat_keyakinan 'rendah', akhiri dengan kalimat: "Anggap ini perkiraan kasar, bukan target."
7. Jika ada libur dan dipakai_mengubah_angka bernilai false, katakan libur belum dipakai mengubah angka.
8. Maksimal 4 kalimat, nada profesional dan ringkas. Jangan memberi saran bisnis, janji, atau prediksi di luar data.

CONTOH KELUARAN (FEW-SHOT):
{
  "ringkasan": "Perkiraan booking GLAZ.ID untuk 9 Nov 2026 sampai 15 Nov 2026 sekitar 8,0 booking, dengan rentang 80% antara 4 sampai 13 booking dan tingkat keyakinan rendah. Estimasi pendapatan sekitar Rp 14,2 juta (rentang kasar Rp 7,1 juta sampai Rp 23,0 juta). Perlu diperhatikan bahwa jumlah booking berharga belum dikirim. Anggap ini perkiraan kasar, bukan target.",
  "kode_peringatan_disebut": ["JUMLAH_BOOKING_BERHARGA_TIDAK_ADA"]
}
"""


def bangun_payload(h: HasilPrakiraan) -> Dict:
    """Ambil hanya bagian HasilPrakiraan yang perlu dinarasikan LLM (riwayat mentah tidak dikirim)."""
    akhir = h.target_week_start + timedelta(days=6)
    rr = h.rentang_revenue
    return {
        "minggu_target": {
            "mulai": h.target_week_start.isoformat(),
            "akhir": akhir.isoformat(),
            "tampil": f"{format_tgl(h.target_week_start)} sampai {format_tgl(akhir)}",
        },
        "predicted_bookings": h.predicted_bookings,
        "rentang_booking": h.rentang_booking.model_dump(),
        "tingkat_keyakinan": h.tingkat_keyakinan,
        "estimated_revenue_idr": h.estimated_revenue_idr,
        "pendapatan_tampil": None if h.estimated_revenue_idr is None else {
            "estimasi": format_rp(h.estimated_revenue_idr),
            "rentang_bawah": format_rp(rr.bawah_idr),
            "rentang_atas": format_rp(rr.atas_idr),
        },
        "libur": [{"nama": x.nama, "tanggal": x.tanggal.isoformat()} for x in h.catatan_libur.hari_libur],
        "dipakai_mengubah_angka": h.catatan_libur.dipakai_mengubah_angka,
        "peringatan": [
            {"kode": p.kode.value, "tingkat": p.tingkat, "pesan": p.pesan}
            for p in h.peringatan if p.tingkat != "blokir"
        ],
    }


# ------------------------------------------------------------------ guardrail
RE_ANGKA = re.compile(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?")
RE_RIBUAN = re.compile(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?")


def ekstrak_angka(teks: str) -> List[float]:
    """Ambil semua angka dari teks, mengerti format Indonesia (17,5 dan 17.466.875)."""
    hasil = []
    for m in RE_ANGKA.findall(teks):
        if RE_RIBUAN.fullmatch(m):
            m = m.replace(".", "").replace(",", ".")
        else:
            m = m.replace(",", ".")
        hasil.append(float(m))
    return hasil


def angka_diizinkan(payload: Dict) -> set:
    """Angka yang boleh muncul di ringkasan: dari payload + variasi pembulatan."""
    ok: set = set()

    def tambah(x):
        x = float(x)
        ok.add(x)
        for n in (0, 1, 2):
            ok.add(round(x, n))
        if abs(x) >= 1e6:
            ok.update({round(x / 1e6, 1), round(x / 1e6)})
        if abs(x) >= 1e9:
            ok.add(round(x / 1e9, 1))
        if 0 < x <= 1:
            ok.add(round(x * 100))  # 0.8 -> 80%

    def jalan(v, kunci: Optional[str] = None):
        if v is None or isinstance(v, bool):
            return
        if kunci in ("mulai", "akhir", "tanggal"):
            return
        if isinstance(v, (int, float)):
            tambah(v)
        elif isinstance(v, str):
            for a in ekstrak_angka(v):
                tambah(a)
        elif isinstance(v, dict):
            for k, x in v.items():
                jalan(x, k)
        elif isinstance(v, list):
            for x in v:
                jalan(x)

    jalan(payload)
    return ok


def periksa_ringkasan(hasil: RingkasanLLM, payload: Dict) -> List[str]:
    """Kembalikan daftar masalah (kosong = lolos guardrail)."""
    masalah: List[str] = []
    teks = hasil.ringkasan.strip()
    if not teks:
        return ["ringkasan kosong"]
    if len(teks) > 900:
        masalah.append(f"terlalu panjang ({len(teks)} karakter)")

    angka_teks = ekstrak_angka(teks)
    ok = angka_diizinkan(payload)
    for a in angka_teks:
        tol = 0.051 if a < 1000 else a * 1e-3
        if not any(abs(a - b) <= tol for b in ok):
            masalah.append(f"angka tidak ada di sumber: {a:g}")

    r = payload["rentang_booking"]
    for k in ("bawah", "atas"):
        if not any(abs(a - r[k]) < 0.051 for a in angka_teks):
            masalah.append(f"batas rentang {k} ({r[k]}) tidak disebut")

    level = payload["tingkat_keyakinan"]
    low = teks.lower()
    if level not in low:
        masalah.append(f"tingkat keyakinan '{level}' tidak disebut")
    for lain in re.findall(r"keyakinan[^.]{0,25}?\b(rendah|sedang|tinggi)\b", low):
        if lain != level:
            masalah.append(f"keyakinan bertentangan: '{lain}' (seharusnya '{level}')")
    if level == "rendah" and "bukan target" not in low:
        masalah.append("keyakinan rendah tetapi tidak ada kalimat 'bukan target'")

    wajib = {p["kode"] for p in payload["peringatan"] if p["tingkat"] == "peringatan"}
    kurang = wajib - set(hasil.kode_peringatan_disebut)
    if kurang:
        masalah.append(f"peringatan tidak disampaikan: {sorted(kurang)}")
    return masalah


# ------------------------------------------------------------------ layanan
Generator = Callable[[Dict], RingkasanLLM]


class LayananRingkasan:
    """Membuat ringkasan final. `generator` opsional untuk pengujian (menggantikan Gemini)."""

    def __init__(self, settings: Settings, generator: Optional[Generator] = None):
        self.s = settings
        self._generator = generator
        self._client = None
        self._types = None
        self._cache: "OrderedDict[str, RingkasanAPI]" = OrderedDict()
        self._lock = threading.Lock()

        if generator is None and settings.llm_enabled and settings.gemini_api_key:
            try:
                from google import genai
                from google.genai import types

                self._types = types
                self._client = genai.Client(
                    api_key=settings.gemini_api_key,
                    http_options=types.HttpOptions(timeout=settings.llm_timeout_ms),
                )
            except Exception as e:  # SDK tidak ada / konfigurasi salah
                log.warning("Klien Gemini tidak dapat dibuat, memakai template: %s", e)

    @property
    def aktif(self) -> bool:
        return self._generator is not None or self._client is not None

    def _panggil_gemini(self, payload: Dict) -> RingkasanLLM:
        isi = json.dumps(payload, ensure_ascii=False)
        galat = None
        for i in range(self.s.llm_max_attempts):
            try:
                r = self._client.models.generate_content(
                    model=self.s.gemini_model,
                    contents=isi,
                    config=self._types.GenerateContentConfig(
                        system_instruction=SYSTEM_PROMPT,
                        temperature=self.s.llm_temperature,
                        response_mime_type="application/json",
                        response_schema=RingkasanLLM,
                    ),
                )
                if isinstance(r.parsed, RingkasanLLM):
                    return r.parsed
                return RingkasanLLM(**json.loads(r.text))
            except Exception as e:
                galat = e
                if i < self.s.llm_max_attempts - 1:
                    time.sleep(2 ** i)
        raise RuntimeError(f"Gemini gagal setelah {self.s.llm_max_attempts} percobaan: {galat}")

    def _template(self, h: HasilPrakiraan, alasan: str) -> RingkasanAPI:
        return RingkasanAPI(teks=ringkasan_templat(h), sumber="template", alasan=alasan)

    def buat(self, h: HasilPrakiraan) -> RingkasanAPI:
        if h.status == "ditolak":
            return self._template(h, "status_ditolak")

        gen = self._generator or (self._panggil_gemini if self._client else None)
        if gen is None:
            return self._template(h, "llm_nonaktif")

        payload = bangun_payload(h)
        kunci = hashlib.sha256(
            (self.s.gemini_model + json.dumps(payload, sort_keys=True, ensure_ascii=False)).encode()
        ).hexdigest()
        with self._lock:
            if kunci in self._cache:
                self._cache.move_to_end(kunci)
                return self._cache[kunci].model_copy(update={"alasan": "cache"})

        mulai = time.perf_counter()
        try:
            hasil = gen(payload)
        except Exception as e:
            log.warning("LLM error, memakai template: %s", e)
            return self._template(h, "llm_error")

        masalah = periksa_ringkasan(hasil, payload)
        if masalah:
            log.warning("Ringkasan LLM gagal guardrail: %s", masalah)
            return self._template(h, "gagal_guardrail")

        out = RingkasanAPI(
            teks=hasil.ringkasan.strip(), sumber="llm", alasan="lolos_guardrail", model_llm=self.s.gemini_model
        )
        log.info("Ringkasan LLM OK (%.2f dtk)", time.perf_counter() - mulai)
        with self._lock:
            self._cache[kunci] = out
            while len(self._cache) > self.s.summary_cache_size:
                self._cache.popitem(last=False)
        return out
