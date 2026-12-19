"""Konversi ekspor Google Calendar (.ics) menjadi payload JSON untuk POST /v1/forecast.

Contoh pemakaian:
    python scripts/ics_to_request.py path/ke/kalender.ics -o request.json
    python scripts/ics_to_request.py path/ke/kalender.ics --last-n-weeks 8
"""
import argparse
import datetime
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from scripts.ics_parser import ics_to_forecast_request  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Konversi file ekspor Google Calendar (.ics) menjadi JSON request POST /v1/forecast."
    )
    parser.add_argument("ics_path", type=Path, help="Path ke file .ics")
    parser.add_argument(
        "--target-week-start",
        type=datetime.date.fromisoformat,
        default=None,
        help="Tanggal Senin minggu target (YYYY-MM-DD). Bawaan: minggu setelah minggu terakhir di .ics.",
    )
    parser.add_argument(
        "--last-n-weeks",
        type=int,
        default=None,
        help="Ambil hanya N minggu terakhir (opsional, mis. 8).",
    )
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=None,
        help="Simpan hasil ke file JSON (bila kosong, cetak ke stdout).",
    )
    args = parser.parse_args()

    payload = ics_to_forecast_request(
        args.ics_path,
        target_week_start=args.target_week_start,
        last_n_weeks=args.last_n_weeks,
    )
    text = json.dumps(payload, ensure_ascii=False, indent=2)

    if args.output:
        args.output.write_text(text, encoding="utf-8")
        print(f"Ditulis: {args.output} ({len(payload['weekly_history'])} minggu)")
    else:
        print(text)


if __name__ == "__main__":
    main()
