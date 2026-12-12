"""Mesin prakiraan produksi. Logika penjaga data, rentang, pendapatan, dan keyakinan sama dengan
fungsi `prakiraan_minggu_depan` di notebook training; yang berbeda hanya jumlah booking (mu),
yang kini dihitung oleh HGB 3 fitur (bukan rata-rata 4 minggu)."""
import json
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Callable, Dict, List, Optional, Sequence, Tuple
from zoneinfo import ZoneInfo

import numpy as np
from scipy import stats

from .schemas import (
    CatatanLibur,
    HasilPrakiraan,
    KodePeringatan,
    KualitasData,
    Metadata,
    Peringatan,
    PermintaanPrakiraan,
    Rentang,
    RentangRupiah,
)

HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
URUTAN_KEYAKINAN = ["rendah", "sedang", "tinggi"]

Prediktor = Callable[[Sequence[float], Sequence[float]], float]


def muat_parameter(folder: Path, nama_model: str) -> Dict:
    with open(Path(folder) / "parameter_prakiraan.json", encoding="utf-8") as fh:
        p = json.load(fh)
    p["model_name"] = nama_model  # parameter dari DS masih bernama naive; kini model yang dipakai HGB
    assert list(p["pembagi_hari"]) == HARI and abs(sum(p["pembagi_hari"].values()) - 1) < 1e-3
    return p


def muat_katalog(folder: Path) -> Dict[KodePeringatan, Tuple[str, str]]:
    with open(Path(folder) / "katalog_peringatan.json", encoding="utf-8") as fh:
        raw = json.load(fh)
    katalog = {KodePeringatan(k): (v["tingkat"], v["pesan"]) for k, v in raw.items()}
    assert set(katalog) == set(KodePeringatan), "Katalog peringatan tidak lengkap"
    return katalog


class MesinPrakiraan:
    def __init__(self, parameter: Dict, katalog: Dict, prediktor: Prediktor, timezone: str = "Asia/Jakarta"):
        self.P = parameter
        self.katalog = katalog
        self.prediktor = prediktor
        self.tz = ZoneInfo(timezone)

    # ------------------------------------------------------------------ util
    def _tambah(self, peringatan: List[Peringatan], kode: KodePeringatan) -> None:
        if kode not in [p.kode for p in peringatan]:
            tingkat, pesan = self.katalog[kode]
            peringatan.append(Peringatan(kode=kode, tingkat=tingkat, pesan=pesan))

    def hari_ini(self) -> date:
        return datetime.now(self.tz).date()

    # ------------------------------------------------------------------ utama
    def prakiraan(
        self, req: PermintaanPrakiraan, hari_ini: Optional[date] = None, pembulatan_rp: Optional[int] = None
    ) -> HasilPrakiraan:
        P = self.P
        B = P["min_riwayat_minggu"]
        pembulatan = pembulatan_rp or P["pembulatan_rp"]
        hari_ini = hari_ini or self.hari_ini()
        peringatan: List[Peringatan] = []
        metadata = Metadata(
            versi_kontrak=P["versi_kontrak"],
            model_name=P["model_name"],
            sumber_parameter=P["sumber_parameter"],
            tanggal_hitung=hari_ini,
        )

        target = req.target_week_start
        libur = sorted(
            [h for h in req.hari_libur if target <= h.tanggal <= target + timedelta(days=6)],
            key=lambda h: h.tanggal,
        )
        # Libur hanya dicatat. Model 3 fitur tidak memakainya (dipakai_mengubah_angka selalu False).
        catatan = CatatanLibur(
            ada_libur_senin_jumat=any(h.tanggal.weekday() < 5 for h in libur),
            hari_libur=libur,
            dipakai_mengubah_angka=False,
        )

        def tolak(kualitas: KualitasData) -> HasilPrakiraan:
            return HasilPrakiraan(
                status="ditolak", model_name=P["model_name"], target_week_start=target,
                catatan_libur=catatan, kualitas_data=kualitas,
                peringatan=peringatan, metadata=metadata,
            )

        data = {m.week_start: m for m in req.weekly_history}
        if not data:
            self._tambah(peringatan, KodePeringatan.RIWAYAT_PENDEK)
            return tolak(KualitasData(minggu_riwayat=0, minggu_booking_nol=0, lolos_penjaga=False))

        terakhir = max(data)
        n_kalender = (terakhir - min(data)).days // 7 + 1
        minggu_pakai = [terakhir - timedelta(days=7 * i) for i in reversed(range(B))]
        book = [data[w].bookings if w in data else 0 for w in minggu_pakai]
        nol = sum(1 for b in book if b == 0)
        kualitas = KualitasData(minggu_riwayat=len(data), minggu_booking_nol=nol, lolos_penjaga=False)

        # ---- penjaga data
        if n_kalender < B:
            self._tambah(peringatan, KodePeringatan.RIWAYAT_PENDEK)
        elif sum(book) == 0:
            self._tambah(peringatan, KodePeringatan.TIDAK_ADA_BOOKING)
        if target <= terakhir:
            self._tambah(peringatan, KodePeringatan.TARGET_TIDAK_VALID)
        if any(p.tingkat == "blokir" for p in peringatan):
            return tolak(kualitas)

        if nol > 0:
            self._tambah(peringatan, KodePeringatan.MINGGU_SEPI)
        if target > terakhir + timedelta(days=7):
            self._tambah(peringatan, KodePeringatan.DATA_TERLAMBAT)
        if any(h.jenis == "lebaran" for h in libur):
            self._tambah(peringatan, KodePeringatan.LEBARAN_DI_MINGGU_TARGET)

        # ---- jumlah booking (HGB 3 fitur) dan rentangnya
        maint = [data[w].maintenance_bookings if w in data else 0 for w in minggu_pakai]
        mu = float(self.prediktor(book, maint))

        a = P["dispersi_a"]
        mu_arr = np.maximum(np.asarray(mu, dtype=float), 0.05)
        k_nb = 1.0 / a
        p_nb = k_nb / (k_nb + mu_arr)
        lo = int(stats.nbinom.ppf(0.10, k_nb, p_nb))
        hi = int(stats.nbinom.ppf(0.90, k_nb, p_nb))

        setengah_lebar = (hi - lo) / (2 * max(mu, 1.0))
        t1, t2 = P["ambang_keyakinan_setengah_lebar"]
        idx = 2 if setengah_lebar < t1 else (1 if setengah_lebar < t2 else 0)

        # ---- pendapatan
        riw = [
            data[w] for w in minggu_pakai
            if w in data and data[w].revenue_idr is not None and data[w].bookings > 0
        ]
        avg_tiket = est = rentang_rp = None
        porsi_harga = None

        if len(riw) < P["minimal_minggu_ada_pendapatan"]:
            self._tambah(peringatan, KodePeringatan.PENDAPATAN_TIDAK_DIHITUNG)
        else:
            rev = sum(m.revenue_idr for m in riw)
            total_book = sum(m.bookings for m in riw)
            if all(m.priced_bookings is not None for m in riw):
                penyebut = sum(m.priced_bookings for m in riw)
                porsi_harga = penyebut / total_book if total_book else None
                if porsi_harga is not None and porsi_harga < P["minimal_porsi_harga"]:
                    self._tambah(peringatan, KodePeringatan.HARGA_TERCATAT_RENDAH)
            else:
                penyebut = total_book
                self._tambah(peringatan, KodePeringatan.JUMLAH_BOOKING_BERHARGA_TIDAK_ADA)

            if penyebut > 0:
                avg_tiket = rev / penyebut

                def bulat(x: float) -> int:
                    return int(round(x / pembulatan) * pembulatan)

                est = int(round(mu * avg_tiket))
                rentang_rp = RentangRupiah(
                    tingkat=P["level_rentang"],
                    bawah_idr=bulat(lo * avg_tiket),
                    atas_idr=bulat(hi * avg_tiket),
                )
                self._tambah(peringatan, KodePeringatan.PENDAPATAN_BELUM_DIUJI)
            else:
                self._tambah(peringatan, KodePeringatan.PENDAPATAN_TIDAK_DIHITUNG)

        if P["sumber_parameter"] == "proxy_cincinnati":
            self._tambah(peringatan, KodePeringatan.PARAMETER_DARI_PROXY)
        if any(p.tingkat == "peringatan" for p in peringatan):
            idx = max(idx - 1, 0)

        kualitas = KualitasData(
            minggu_riwayat=len(data), minggu_booking_nol=nol,
            porsi_booking_berharga=None if porsi_harga is None else round(porsi_harga, 3),
            lolos_penjaga=True,
        )

        return HasilPrakiraan(
            status="ok", model_name=P["model_name"], target_week_start=target,
            predicted_bookings=round(mu, 2),
            rentang_booking=Rentang(tingkat=P["level_rentang"], bawah=lo, atas=hi),
            avg_order_value_idr=None if avg_tiket is None else int(round(avg_tiket)),
            estimated_revenue_idr=est, rentang_revenue=rentang_rp,
            daily_estimate={h: round(mu * P["pembagi_hari"][h], 2) for h in HARI},
            tingkat_keyakinan=URUTAN_KEYAKINAN[idx], catatan_libur=catatan,
            kualitas_data=kualitas, peringatan=peringatan, metadata=metadata,
        )
