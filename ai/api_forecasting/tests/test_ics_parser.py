"""Unit test untuk modul scripts.ics_parser (3 fitur, tanpa fitur libur)."""
import datetime
import unittest

import numpy as np
import pandas as pd

from scripts.ics_parser import (
    FEATURES,
    add_forecast_features,
    assign_event_role,
    build_event_table,
    build_weekly_history,
    ics_to_forecast_request,
    mask_text,
    parse_ics_text,
    parse_price_expression,
    wape,
)

SAMPLE_ICS = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:ev-1@glaz.id
DTSTART:20260914T030000Z
DTEND:20260914T060000Z
CREATED:20260910T030000Z
SUMMARY:Nama: Budi\\nMobil: Toyota Innova Zenix\\nService: Full Package Coating\\nLokasi: Kemang, Jakarta Selatan\\nTotal: 2.5jt + 150rb home service
DESCRIPTION:PAID
END:VEVENT
BEGIN:VEVENT
UID:ev-2@glaz.id
DTSTART:20260916T020000Z
DTEND:20260916T033000Z
CREATED:20260915T020000Z
SUMMARY:MW @ BSD (Ani) 081234567890
DESCRIPTION:DONE DP
END:VEVENT
BEGIN:VEVENT
UID:ev-3@glaz.id
DTSTART:20260917T020000Z
DTEND:20260917T030000Z
SUMMARY:OFF
END:VEVENT
BEGIN:VEVENT
UID:ev-4@glaz.id
DTSTART:20260918T020000Z
DTEND:20260918T040000Z
SUMMARY:Nama: Citra\\nMobil: Honda Brio\\nService: Coating\\nLokasi: Workshop
DESCRIPTION:CANCEL
END:VEVENT
BEGIN:VEVENT
UID:ev-5@glaz.id
DTSTART:20260928T030000Z
DTEND:20260928T050000Z
SUMMARY:Nama: Doni\\nMobil: BYD M6\\nService: Repair baret\\nLokasi: Pluit, Jakarta Utara\\nTotal: Free
END:VEVENT
END:VCALENDAR
"""


class TestIcsParser(unittest.TestCase):
    def test_features_hanya_3_tanpa_libur(self):
        self.assertEqual(
            FEATURES,
            ["ratio_last_week", "ratio_trend_4v8", "maintenance_share_4w"],
        )
        self.assertFalse(any("holiday" in f for f in FEATURES))

    def test_parse_price_expression(self):
        self.assertEqual(
            parse_price_expression("2.5jt + 150rb home service"),
            (2_500_000, 150_000, 2_650_000, "explicit_priced"),
        )
        self.assertEqual(
            parse_price_expression("Free + 100rb jarak"),
            (0, 100_000, 100_000, "free_service_paid_travel"),
        )
        self.assertEqual(
            parse_price_expression("Free"),
            (0, 0, 0, "explicit_free_foc"),
        )
        self.assertEqual(
            parse_price_expression(""),
            (0, 0, 0, "missing_price"),
        )

    def test_mask_text_menyembunyikan_pii(self):
        masked_wa = mask_text("Nama: Budi\nLokasi: Jl. Kemang No 1\nHP 081234567890 https://maps.app.goo.gl/abc")
        self.assertNotIn("Budi", masked_wa)
        self.assertNotIn("081234567890", masked_wa)
        self.assertNotIn("maps.app.goo.gl", masked_wa)
        self.assertIn("[disamarkan]", masked_wa)

        masked_one = mask_text("MW @ BSD (Ani) 081234567890 https://maps.app.goo.gl/abc")
        self.assertNotIn("Ani", masked_one)
        self.assertNotIn("081234567890", masked_one)
        self.assertNotIn("maps.app.goo.gl", masked_one)
        self.assertIn("[no_hp]", masked_one)
        self.assertIn("[link_maps]", masked_one)

    def test_pipeline_ics_ke_weekly_history(self):
        raw = parse_ics_text(SAMPLE_ICS)
        self.assertEqual(len(raw), 5)

        df = assign_event_role(build_event_table(raw))
        roles = dict(zip(df["uid"], df["event_role"]))
        self.assertEqual(roles["ev-1@glaz.id"], "verified_single_booking")
        self.assertEqual(roles["ev-2@glaz.id"], "verified_single_booking")
        self.assertEqual(roles["ev-3@glaz.id"], "internal_admin_note")
        self.assertEqual(roles["ev-4@glaz.id"], "cancelled_booking")
        self.assertEqual(roles["ev-5@glaz.id"], "warranty_repair_or_foc")

        history = build_weekly_history(df)
        # Minggu 2026-09-14 (2 booking), 2026-09-21 (0 booking - gap terisi), 2026-09-28 (1 booking FOC)
        self.assertEqual(len(history), 3)
        self.assertEqual(history[0]["week_start"], "2026-09-14")
        self.assertEqual(history[0]["bookings"], 2)
        self.assertEqual(history[0]["maintenance_bookings"], 1)
        self.assertEqual(history[0]["revenue_idr"], 2_650_000.0)
        self.assertEqual(history[0]["priced_bookings"], 1)

        self.assertEqual(history[1]["week_start"], "2026-09-21")
        self.assertEqual(history[1]["bookings"], 0)

        self.assertEqual(history[2]["week_start"], "2026-09-28")
        self.assertEqual(history[2]["bookings"], 1)
        self.assertEqual(history[2]["revenue_idr"], 0.0)

    def test_ics_to_forecast_request(self):
        req = ics_to_forecast_request(SAMPLE_ICS, last_n_weeks=2)
        self.assertEqual(req["target_week_start"], "2026-10-05")
        self.assertEqual(len(req["weekly_history"]), 2)
        self.assertEqual(req["hari_libur"], [])

    def test_add_forecast_features_tanpa_libur(self):
        weeks = pd.date_range("2026-01-05", periods=10, freq="W-MON")
        weekly = pd.DataFrame({
            "week_start": weeks,
            "bookings": [10, 12, 11, 13, 14, 15, 16, 14, 18, 20],
            "maintenance_bookings": [2, 3, 2, 4, 3, 5, 4, 3, 6, 5],
        })
        feat_df = add_forecast_features(weekly)
        self.assertEqual(len(feat_df), 2)
        for col in FEATURES:
            self.assertIn(col, feat_df.columns)
        self.assertNotIn("holiday_this_week", feat_df.columns)
        self.assertNotIn("holiday_next_week", feat_df.columns)

        # Verifikasi rumus terhadap row pertama hasil rolling 8 minggu
        row0 = feat_df.iloc[0]
        roll4 = np.mean([14, 15, 16, 14])
        roll8 = np.mean([10, 12, 11, 13, 14, 15, 16, 14])
        self.assertAlmostEqual(row0["ratio_last_week"], np.log1p(14) - np.log1p(roll4), places=12)
        self.assertAlmostEqual(row0["ratio_trend_4v8"], np.log1p(roll4) - np.log1p(roll8), places=12)
        self.assertAlmostEqual(row0["maintenance_share_4w"], (3 + 5 + 4 + 3) / (14 + 15 + 16 + 14), places=12)
        self.assertEqual(row0["target_bookings"], 18)

    def test_wape(self):
        self.assertAlmostEqual(wape([10, 20], [12, 18]), 4 / 30, places=12)
        self.assertTrue(np.isnan(wape([0, 0], [1, 1])))


if __name__ == "__main__":
    unittest.main()
