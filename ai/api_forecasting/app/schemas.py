"""Skema request dan response. Sama dengan kontrak DS (bookings-1.0-draft) di notebook training,
ditambah objek `ringkasan` pada response API."""
from datetime import date
from enum import Enum
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

MAKS_MINGGU_RIWAYAT = 260  # batas wajar (5 tahun); model hanya memakai 8 minggu terakhir


# ----------------------------------------------------------------- request
class MingguRiwayat(BaseModel):
    week_start: date = Field(description="Tanggal Senin awal minggu (YYYY-MM-DD)")
    bookings: int = Field(ge=0, description="Jumlah booking pada minggu itu")
    maintenance_bookings: int = Field(default=0, ge=0, description="Dari total booking, berapa yang servis berkala")
    revenue_idr: Optional[float] = Field(
        default=None, ge=0, allow_inf_nan=False, description="Pendapatan minggu itu (Rupiah), opsional"
    )
    priced_bookings: Optional[int] = Field(
        default=None, ge=0, description="Jumlah booking yang punya harga tercatat, opsional"
    )

    @field_validator("week_start")
    @classmethod
    def harus_senin(cls, v: date) -> date:
        if v.weekday() != 0:
            raise ValueError("week_start harus hari Senin")
        return v

    @model_validator(mode="after")
    def konsisten(self):
        if self.maintenance_bookings > self.bookings:
            raise ValueError("maintenance_bookings tidak boleh melebihi bookings")
        if self.priced_bookings is not None and self.priced_bookings > self.bookings:
            raise ValueError("priced_bookings tidak boleh melebihi bookings")
        return self


class HariLibur(BaseModel):
    tanggal: date
    nama: str
    jenis: Literal["nasional", "cuti_bersama", "lebaran"] = "nasional"


class PermintaanPrakiraan(BaseModel):
    target_week_start: date = Field(description="Senin awal minggu yang ingin diprakirakan")

    @field_validator("target_week_start")
    @classmethod
    def target_harus_senin(cls, v: date) -> date:
        if v.weekday() != 0:
            raise ValueError("target_week_start harus hari Senin")
        return v
    weekly_history: List[MingguRiwayat] = Field(
        max_length=MAKS_MINGGU_RIWAYAT,
        description="Riwayat mingguan, minimal 8 minggu berturut-turut berakhir di minggu terakhir yang sudah tutup buku",
    )
    hari_libur: List[HariLibur] = Field(
        default=[],
        description="Hari libur. Hanya dicatat di response; TIDAK dipakai mengubah angka prediksi.",
    )

    @model_validator(mode="after")
    def tanpa_duplikat(self):
        minggu = [m.week_start for m in self.weekly_history]
        if len(minggu) != len(set(minggu)):
            raise ValueError("weekly_history memuat week_start ganda")
        return self


# ---------------------------------------------------------------- response
class Rentang(BaseModel):
    tingkat: float
    bawah: int
    atas: int


class RentangRupiah(BaseModel):
    tingkat: float
    bawah_idr: int
    atas_idr: int


class CatatanLibur(BaseModel):
    ada_libur_senin_jumat: bool
    hari_libur: List[HariLibur]
    dipakai_mengubah_angka: bool = False


class KualitasData(BaseModel):
    minggu_riwayat: int
    minggu_booking_nol: int
    porsi_booking_berharga: Optional[float] = None
    lolos_penjaga: bool


class KodePeringatan(str, Enum):
    RIWAYAT_PENDEK = "RIWAYAT_PENDEK"
    TIDAK_ADA_BOOKING = "TIDAK_ADA_BOOKING"
    TARGET_TIDAK_VALID = "TARGET_TIDAK_VALID"
    MINGGU_SEPI = "MINGGU_SEPI"
    DATA_TERLAMBAT = "DATA_TERLAMBAT"
    LEBARAN_DI_MINGGU_TARGET = "LEBARAN_DI_MINGGU_TARGET"
    HARGA_TERCATAT_RENDAH = "HARGA_TERCATAT_RENDAH"
    JUMLAH_BOOKING_BERHARGA_TIDAK_ADA = "JUMLAH_BOOKING_BERHARGA_TIDAK_ADA"
    PENDAPATAN_TIDAK_DIHITUNG = "PENDAPATAN_TIDAK_DIHITUNG"
    PENDAPATAN_BELUM_DIUJI = "PENDAPATAN_BELUM_DIUJI"
    PARAMETER_DARI_PROXY = "PARAMETER_DARI_PROXY"


class Peringatan(BaseModel):
    kode: KodePeringatan
    tingkat: Literal["blokir", "peringatan", "info"]
    pesan: str


class Metadata(BaseModel):
    versi_kontrak: str
    model_name: str
    sumber_parameter: str
    tanggal_hitung: date


class HasilPrakiraan(BaseModel):
    status: Literal["ok", "ditolak"]
    model_name: str
    notes: Optional[str] = None
    target_week_start: date
    predicted_bookings: Optional[float] = None
    rentang_booking: Optional[Rentang] = None
    avg_order_value_idr: Optional[int] = None
    estimated_revenue_idr: Optional[int] = None
    rentang_revenue: Optional[RentangRupiah] = None
    daily_estimate: Optional[Dict[str, float]] = None
    tingkat_keyakinan: Optional[Literal["rendah", "sedang", "tinggi"]] = None
    catatan_libur: CatatanLibur
    kualitas_data: KualitasData
    peringatan: List[Peringatan]
    metadata: Metadata


class RingkasanAPI(BaseModel):
    teks: str = Field(description="Ringkasan siap tampil, Bahasa Indonesia")
    sumber: Literal["llm", "template"] = Field(description="'llm' = ditulis Gemini, 'template' = teks tetap (fallback)")
    alasan: Literal[
        "lolos_guardrail", "cache", "status_ditolak", "llm_nonaktif", "llm_error", "gagal_guardrail"
    ] = Field(description="Mengapa sumber tersebut dipakai")
    model_llm: Optional[str] = Field(default=None, description="Nama model Gemini bila sumber = llm")


class ResponsPrakiraan(HasilPrakiraan):
    """Response API = kontrak DS + ringkasan. Field `ringkasan` null jika query ringkasan=false."""

    ringkasan: Optional[RingkasanAPI] = None


# ----------------------------------------------------------------- RAG
class PermintaanRAG(BaseModel):
    pertanyaan: str = Field(
        min_length=3,
        max_length=1000,
        description="Pertanyaan bisnis, KPI, keuangan aktual, atau konteks prakiraan",
    )
    top_k: Optional[int] = Field(default=None, ge=1, le=10, description="Jumlah potongan dokumen yang diambil")
    hasil_prakiraan: Optional[HasilPrakiraan] = Field(
        default=None,
        description="Opsional: lampirkan hasil prakiraan agar jawaban RAG sesuai kondisi minggu target",
    )
    konteks_keuangan: Optional[Dict[str, Any]] = Field(
        default=None,
        description="Opsional: ringkasan catatan keuangan & operasional aktual GLAZ.ID dari backend (tanpa PII)",
    )


class SumberDokumenRAG(BaseModel):
    id: str
    sumber: str
    judul: str
    skor: float
    cuplikan: str


class ResponsRAG(BaseModel):
    jawaban: str
    sumber: Literal["gemini", "ollama", "retrieval_only", "out_of_context"]
    model_llm: Optional[str] = None
    backend_vektor: str
    backend_embedding: str
    konteks: List[SumberDokumenRAG]
