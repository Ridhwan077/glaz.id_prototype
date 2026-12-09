"""Prakiraan 1 minggu dari model ML Ridge 6 fitur beserta penjaga kualitas data."""
import json
from datetime import date, timedelta
from pathlib import Path

import numpy as np

from .ml_core import PARAM_ML, fitur_dari_minggu, prediksi
from .schemas import (HasilPrakiraanML, KodePeringatan, KualitasData,
                      Metadata, Periode, Peringatan, Rentang)

DATA = Path(__file__).resolve().parent.parent / "data"
_KAT = json.loads((DATA / "katalog_peringatan.json").read_text(encoding="utf-8"))
KATALOG_PERINGATAN = {KodePeringatan(k): (v["tingkat"], v["pesan"]) for k, v in _KAT.items()}

BASE_MINGGU = 8
SKALA_PELATIHAN = 369.55          # order/minggu pada data latih Cincinnati
URUTAN = ["rendah", "sedang", "tinggi"]
CATATAN_MODEL = ("Model Ridge 6 fitur (tim DS), dilatih pada data proxy Cincinnati. Pada pengujian, "
                 "keunggulannya atas tabel libur dua angka tidak terbukti (selisih tidak signifikan).")
CATATAN_SKALA = ("Volume transaksi jauh di bawah data pelatihan. Rentang di sini dihitung pada skala besar "
                 "dan kemungkinan terlalu sempit; pada simulasi 8 order per minggu, ramalan mingguan "
                 "meleset rata-rata sekitar 100%.")


def _senin(d: date) -> date:
    return d - timedelta(days=d.weekday())


def _peringatan(kode: KodePeringatan) -> Peringatan:
    tingkat, pesan = KATALOG_PERINGATAN[kode]
    return Peringatan(kode=kode, tingkat=tingkat, pesan=pesan)


def _tambah_peringatan(peringatan: list[Peringatan], kode: KodePeringatan) -> None:
    if kode not in [p.kode for p in peringatan]:
        peringatan.append(_peringatan(kode))


def prakiraan_mingguan_ml(permintaan, pembulatan_rp=None) -> HasilPrakiraanML:
    P = PARAM_ML
    pembulatan = pembulatan_rp or 100_000
    acuan = permintaan.tanggal_acuan or date.today()
    meta = Metadata(
        versi_kontrak="3.0-draft+ml",
        versi_model=P["versi_model"],
        sumber_parameter=P["sumber_parameter"],
        tanggal_hitung=acuan,
    )

    data = {m.week_start: m for m in permintaan.riwayat}
    peringatan: list[Peringatan] = []

    if not data:
        _tambah_peringatan(peringatan, KodePeringatan.RIWAYAT_PENDEK)
        kualitas = KualitasData(
            minggu_riwayat=0,
            minggu_dipakai=0,
            minggu_harga_kosong=0,
            minggu_sepi=0,
            order_per_minggu_rata2=0.0,
            lolos_penjaga=False,
        )
        alasan = " ".join(p.pesan for p in peringatan if p.tingkat == "blokir")
        return HasilPrakiraanML(
            status="ditolak",
            alasan=alasan,
            horizon=None,
            kualitas_data=kualitas,
            peringatan=peringatan,
            metadata=meta,
        )

    terakhir = max(data)
    n_kalender = (terakhir - min(data)).days // 7 + 1
    awal_target = terakhir + timedelta(days=7)
    akhir_target = awal_target + timedelta(days=6)
    horizon = Periode(awal=awal_target, akhir=akhir_target)

    minggu = [terakhir - timedelta(days=7 * i) for i in reversed(range(BASE_MINGGU))]
    rev: list[float] = []
    ords: list[int] = []
    hilang, harga_kosong, sepi = 0, 0, 0

    for w in minggu:
        m = data.get(w)
        if m is None:
            hilang += 1
            sepi += 1
            rev.append(0.0)
            ords.append(0)
            continue
        ords.append(int(m.weekly_orders))
        if m.weekly_orders == 0:
            sepi += 1
            rev.append(0.0)
        elif m.weekly_rev_idr is None or m.weekly_rev_idr <= 0:
            harga_kosong += 1
            rev.append(0.0)
        else:
            rev.append(float(m.weekly_rev_idr))

    order_rata2 = float(np.mean(ords))
    base_rev = float(np.mean(rev))

    if n_kalender < BASE_MINGGU or (BASE_MINGGU - sepi) < BASE_MINGGU // 2:
        _tambah_peringatan(peringatan, KodePeringatan.RIWAYAT_PENDEK)
    if harga_kosong > 0:
        _tambah_peringatan(peringatan, KodePeringatan.HARGA_KOSONG)
    if base_rev <= 0 and harga_kosong == 0 and n_kalender >= BASE_MINGGU:
        _tambah_peringatan(peringatan, KodePeringatan.TIDAK_ADA_TRANSAKSI)

    diblokir = any(p.tingkat == "blokir" for p in peringatan)
    kualitas = KualitasData(
        minggu_riwayat=len(data),
        minggu_dipakai=BASE_MINGGU - hilang,
        minggu_harga_kosong=harga_kosong,
        minggu_sepi=sepi,
        order_per_minggu_rata2=round(order_rata2, 2),
        lolos_penjaga=not diblokir,
    )

    def ditolak(alasan: str, per: list[Peringatan]) -> HasilPrakiraanML:
        return HasilPrakiraanML(
            status="ditolak",
            alasan=alasan,
            horizon=horizon,
            kualitas_data=kualitas,
            peringatan=per,
            metadata=meta,
        )

    if diblokir:
        alasan = " ".join(p.pesan for p in peringatan if p.tingkat == "blokir")
        return ditolak(alasan, peringatan)

    if sepi > 0:
        _tambah_peringatan(peringatan, KodePeringatan.MINGGU_SEPI)
    if awal_target < _senin(acuan):
        _tambah_peringatan(peringatan, KodePeringatan.DATA_TERLAMBAT)
    if "simulasi" in P["sumber_parameter"]:
        _tambah_peringatan(peringatan, KodePeringatan.PARAMETER_DARI_SIMULASI)

    pm4 = [data[w].pm_share if w in data else None for w in minggu[-4:]]
    if any(v is None for v in pm4):
        return ditolak(
            "Model ML membutuhkan pm_share (porsi servis rutin) pada 4 minggu terakhir, "
            "dan nilainya belum lengkap.",
            peringatan,
        )
    if sum(rev[-4:]) <= 0:
        return ditolak("Tidak ada pendapatan pada 4 minggu terakhir.", peringatan)

    libur_target = any(awal_target <= h.tanggal <= akhir_target for h in permintaan.hari_libur)
    libur_lag = any(terakhir <= h.tanggal <= terakhir + timedelta(days=6) for h in permintaan.hari_libur)

    f, roll4 = fitur_dari_minggu(rev, ords, pm4, libur_target, libur_lag)
    tengah, bawah, atas, _ = prediksi(f, roll4)

    if any(h.jenis == "lebaran" and awal_target <= h.tanggal <= akhir_target for h in permintaan.hari_libur):
        _tambah_peringatan(peringatan, KodePeringatan.LEBARAN_DI_HORIZON)
    luar_skala = kualitas.order_per_minggu_rata2 < 0.8 * SKALA_PELATIHAN
    if luar_skala:
        _tambah_peringatan(peringatan, KodePeringatan.SKALA_DI_LUAR_KALIBRASI)

    lebar_rel = (atas - bawah) / tengah
    idx = 0 if lebar_rel >= 1.0 else (1 if lebar_rel >= 0.5 else 2)
    if any(p.tingkat == "peringatan" for p in peringatan):
        idx = max(idx - 1, 0)
    if luar_skala:
        idx = 0
    bulat = lambda x: int(round(x / pembulatan) * pembulatan)

    return HasilPrakiraanML(
        status="ok",
        horizon=horizon,
        level_dasar_rp=bulat(roll4),
        perkiraan_tengah_rp=bulat(tengah),
        rentang=Rentang(tingkat=P["level_rentang"], bawah_rp=bulat(bawah), atas_rp=bulat(atas)),
        tingkat_keyakinan=URUTAN[idx],
        minggu_target_libur=libur_target,
        minggu_acuan_libur=libur_lag,
        fitur={k: round(v, 6) for k, v in f.items()},
        catatan_model=[CATATAN_MODEL] + ([CATATAN_SKALA] if luar_skala else []),
        kualitas_data=kualitas,
        peringatan=peringatan,
        metadata=meta,
    )
