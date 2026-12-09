"""Kontrak 3.0-draft+ml untuk layanan prakiraan mingguan berbasis ML (Ridge 6 fitur)."""
from datetime import date
from enum import Enum
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator


class KodePeringatan(str, Enum):
    RIWAYAT_PENDEK = "RIWAYAT_PENDEK"
    HARGA_KOSONG = "HARGA_KOSONG"
    TIDAK_ADA_TRANSAKSI = "TIDAK_ADA_TRANSAKSI"
    MINGGU_SEPI = "MINGGU_SEPI"
    DATA_TERLAMBAT = "DATA_TERLAMBAT"
    LEBARAN_DI_HORIZON = "LEBARAN_DI_HORIZON"
    SKALA_DI_LUAR_KALIBRASI = "SKALA_DI_LUAR_KALIBRASI"
    PARAMETER_DARI_SIMULASI = "PARAMETER_DARI_SIMULASI"


class MingguRiwayat(BaseModel):
    week_start: date
    weekly_rev_idr: Optional[float] = Field(default=None, ge=0)
    weekly_orders: int = Field(ge=0)
    pm_share: Optional[float] = Field(default=None, ge=0, le=1)

    @field_validator("week_start")
    @classmethod
    def harus_senin(cls, v):
        if v.weekday() != 0:
            raise ValueError("week_start harus hari Senin")
        return v


class HariLibur(BaseModel):
    tanggal: date
    nama: str
    jenis: Literal["nasional", "cuti_bersama", "lebaran"] = "nasional"


class PermintaanPrakiraan(BaseModel):
    riwayat: List[MingguRiwayat]
    hari_libur: List[HariLibur] = []
    tanggal_acuan: Optional[date] = None

    @model_validator(mode="after")
    def tanpa_duplikat(self):
        minggu = [m.week_start for m in self.riwayat]
        if len(minggu) != len(set(minggu)):
            raise ValueError("riwayat memuat week_start ganda")
        return self


class Periode(BaseModel):
    awal: date
    akhir: date


class Rentang(BaseModel):
    tingkat: float
    bawah_rp: int
    atas_rp: int


class KualitasData(BaseModel):
    minggu_riwayat: int
    minggu_dipakai: int
    minggu_harga_kosong: int
    minggu_sepi: int
    order_per_minggu_rata2: float
    lolos_penjaga: bool


class Peringatan(BaseModel):
    kode: KodePeringatan
    tingkat: Literal["blokir", "peringatan", "info"]
    pesan: str


class Metadata(BaseModel):
    versi_kontrak: str = "3.0-draft+ml"
    versi_model: str
    sumber_parameter: str
    tanggal_hitung: date


class HasilPrakiraanML(BaseModel):
    """Prakiraan 1 minggu ke depan dari model ML Ridge 6 fitur."""
    status: Literal["ok", "ditolak"]
    alasan: Optional[str] = None
    horizon: Optional[Periode] = None
    level_dasar_rp: Optional[int] = None          # rata-rata 4 minggu terakhir (per minggu)
    perkiraan_tengah_rp: Optional[int] = None
    rentang: Optional[Rentang] = None
    tingkat_keyakinan: Optional[Literal["rendah", "sedang", "tinggi"]] = None
    minggu_target_libur: bool = False
    minggu_acuan_libur: bool = False
    fitur: Optional[Dict[str, float]] = None
    catatan_model: List[str] = []
    kualitas_data: KualitasData
    peringatan: List[Peringatan]
    metadata: Metadata
