"""MODE DEMO: memakai data proxy Cincinnati sebagai pengganti riwayat GLAZ.ID.
HAPUS / MATIKAN sebelum dipakai pemilik usaha sungguhan."""
import csv
from datetime import date, timedelta
from pathlib import Path

from .schemas import MingguRiwayat, PermintaanPrakiraan

CSV_PROXY = Path(__file__).resolve().parent.parent / "data" / "glaz_proxy_weekly_features.csv"


def permintaan_demo(kurs: float = 16000.0, geser_ke_terkini: bool = False) -> PermintaanPrakiraan:
    """Ubah tabel mingguan Cincinnati (dolar) menjadi permintaan kontrak 3.0 (rupiah).

    kurs             : pengali dolar -> rupiah (hanya agar tampilan terasa seperti rupiah).
    geser_ke_terkini : geser semua tanggal supaya minggu terakhir = Senin tutup buku terakhir
                       (agar demo menampilkan periode ke depan, bukan tahun 2023).
    """
    with open(CSV_PROXY, encoding="utf-8") as f:
        minggu = sorted(
            (date.fromisoformat(r["week_start"]), float(r["weekly_rev"]), int(float(r["weekly_orders"])), float(r["pm_share"]))
            for r in csv.DictReader(f)
        )

    geser = timedelta(0)
    if geser_ke_terkini:
        hari_ini = date.today()
        senin_ini = hari_ini - timedelta(days=hari_ini.weekday())
        geser = (senin_ini - timedelta(days=7)) - minggu[-1][0]   # kelipatan 7 hari, tetap Senin

    riwayat = [MingguRiwayat(week_start=w + geser, weekly_rev_idr=round(rev * kurs), weekly_orders=n, pm_share=pm)
               for w, rev, n, pm in minggu]
    return PermintaanPrakiraan(riwayat=riwayat, tanggal_acuan=minggu[-1][0] + geser + timedelta(days=7))
