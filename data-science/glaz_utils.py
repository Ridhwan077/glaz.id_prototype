"""Fungsi bantu untuk membaca ekspor Google Calendar GLAZ.ID dan membentuk fitur mingguan."""

import datetime
import re
from datetime import timedelta, timezone

import numpy as np
import pandas as pd

JAKARTA_TZ = timezone(timedelta(hours=7))

FEATURES = [
    "ratio_last_week",
    "ratio_trend_4v8",
    "maintenance_share_4w",
    "holiday_this_week",
    "holiday_next_week",
]

# Daftar hari libur nasional dan cuti bersama Indonesia (SKB 3 Menteri)
ID_HOLIDAYS = [
    "2025-08-17", "2025-08-18", "2025-09-05", "2025-12-25", "2025-12-26",
    "2026-01-01", "2026-01-16", "2026-02-16", "2026-02-17",
    "2026-03-18", "2026-03-19", "2026-03-20", "2026-03-21",
    "2026-03-22", "2026-03-23", "2026-03-24",
    "2026-04-03", "2026-04-05",
    "2026-05-01", "2026-05-14", "2026-05-15", "2026-05-27", "2026-05-28", "2026-05-31",
    "2026-06-01", "2026-06-16",
    "2026-08-17", "2026-08-25",
    "2026-12-24", "2026-12-25",
]

AREA_RULES = [
    ("Jakarta Selatan", [
        "jaksel", "jakarta selatan", "kemang", "pondok indah", "lebak bulus",
        "bintaro jaksel", "cipete", "senopati", "pejaten", "tebet", "kebayoran",
        "pancoran", "ragunan", "cilandak", "setiabudi", "kalibata", "pasarminggu",
        "pasar minggu", "fatmawati", "pondok labu", "bangkam", "bangka", "mampang",
    ]),
    ("Jakarta Barat", [
        "jakbar", "jakarta barat", "kebon jeruk", "kb jeruk", "puri indah", "puri",
        "meruya", "kemanggisan", "slipi", "palmerah", "tomang", "grogol", "jelambar",
        "cengkareng", "kalideres", "taman palem", "green garden", "intercon",
        "permata buana", "kedoya",
    ]),
    ("Jakarta Utara", [
        "jakut", "jakarta utara", "kelapa gading", "kg", "pik", "pantai indah kapuk",
        "pluit", "sunter", "muara karang", "ancol", "anjol", "tanjung priok", "pademangan",
        "koja", "cilincing",
    ]),
    ("Jakarta Timur", [
        "jaktim", "jakarta timur", "jatinegara", "rawamangun", "pulo mas", "pulomas",
        "pulogadung", "pulo gadung", "cakung", "cipinang", "halim", "pondok kelapa",
        "duren sawit", "cibubur", "ciracas", "bambu apus", "ceger", "klender",
        "kramat jati", "matraman",
    ]),
    ("Jakarta Pusat", [
        "jakpus", "jakarta pusat", "menteng", "thamrin", "sudirman", "senayan",
        "tanah abang", "cikini", "cempaka putih", "kemayoran", "salemba",
    ]),
    ("Tangerang Selatan", [
        "tangsel", "tangerang selatan", "bsd", "serpong", "gading serpong",
        "alam sutera", "bintaro", "ciputat", "pamulang", "rempoa", "pondok aren",
        "graha raya", "cimone",
    ]),
    ("Tangerang", [
        "tangerang", "karawaci", "lippo", "suvarna", "cikupa", "citra raya",
        "modernland", "poris", "cipondoh", "banjar wijaya",
    ]),
    ("Bekasi", [
        "bekasi", "jatibening", "jatiwaringin", "harapan indah", "kemang pratama",
        "galaxy", "grand wisata", "summarecon bekasi", "pondok gede", "pondokgede",
        "tambun", "cikarang",
    ]),
    ("Depok", [
        "depok", "cinere", "sawangan", "margonda", "beji", "cimanggis", "limo",
        "sukmajaya",
    ]),
    ("Bogor / Cibubur", [
        "bogor", "sentul", "kota wisata", "legenda wisata", "citra grand",
        "cileungsi", "gunung putri",
    ]),
]

MODEL_PATTERNS = [
    ("Jaecoo J5 EV", [r"\bjaecoo\s*j5", r"\bj5\s*ev\b", r"\bj5\b"]),
    ("BYD Atto 1", [r"\batto\s*1\b", r"\bato\s*1\b"]),
    ("BYD Atto 3", [r"\batto\s*3\b", r"\bato\s*3\b"]),
    ("BYD M6", [r"\bm6\b"]),
    ("BYD Seal / Sealion", [r"\bsealion\b", r"\bbyd\s*seal\b", r"\bseal\b"]),
    ("Geely EX5 / EX2", [r"\bgeely\b", r"\bex5\b", r"\bex2\b"]),
    ("Honda HR-V / CR-V / Civic", [r"\bhrv\b", r"\bcrv\b", r"\bcivic\b", r"\bbrv\b", r"\bcity\b", r"\bbrio\b", r"\bjazz\b"]),
    ("Toyota Zenix / Innova / Alphard", [r"\bzenix\b", r"\binnova\b", r"\balphard\b", r"\bvellfire\b", r"\bfortuner\b", r"\braize\b", r"\brush\b", r"\bveloz\b", r"\bcamry\b"]),
    ("Chery / Omoda / Tiggo", [r"\bomoda\b", r"\btiggo\b", r"\bchery\b", r"\bj6\b"]),
    ("Hyundai / Kia", [r"\bpalisade\b", r"\bioniq\b", r"\bcreta\b", r"\bstargazer\b", r"\bsanta\s*fe\b", r"\bhyundai\b", r"\bkia\b"]),
    ("BMW / Mercedes / Lexus", [r"\bbmw\b", r"\bmercy\b", r"\bmercedes\b", r"\blexus\b", r"\bux300"]),
    ("Wuling / Aion / Denza", [r"\bwuling\b", r"\bdarion\b", r"\bair\s*ev\b", r"\bbinguo\b", r"\bcloud\b", r"\baion\b", r"\bdenza\b"]),
]


def normalize_unicode(text):
    """Bersihkan karakter kontrol tak terlihat dan variasi tanda hubung dari teks."""
    if not text:
        return ""
    text = re.sub(r"[\u200b-\u200f\u202a-\u202e\u2060\ufeff]", "", text)
    text = re.sub(r"[\u2010-\u2015\u2212]", "-", text)
    return text.replace("\xa0", " ")


def load_ics_events(path):
    """Baca file .ics dan pecah menjadi daftar kamus untuk tiap blok VEVENT."""
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        raw = f.read()
    unfolded = re.sub(r"\r?\n[ \t]", "", raw)
    blocks = re.split(r"BEGIN:VEVENT", unfolded)[1:]

    events = []
    for block in blocks:
        body = re.sub(r"BEGIN:VALARM.*?END:VALARM", "", block, flags=re.S).split("END:VEVENT")[0]
        ev = {}
        for line in body.splitlines():
            if ":" not in line:
                continue
            raw_k, raw_v = line.split(":", 1)
            key = raw_k.split(";")[0].strip()
            ev[key] = normalize_unicode(raw_v.strip())
        events.append(ev)
    return events


def parse_ics_datetime(dt_str):
    """Konversi string tanggal/waktu iCalendar ke objek datetime WIB dan flag seharian."""
    if not dt_str:
        return None, False
    clean = re.sub(r"[^0-9TZ]", "", dt_str)
    try:
        if "T" in clean:
            if clean.endswith("Z"):
                dt = datetime.datetime.strptime(clean, "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
                return dt.astimezone(JAKARTA_TZ), False
            return datetime.datetime.strptime(clean[:15], "%Y%m%dT%H%M%S").replace(tzinfo=JAKARTA_TZ), False
        return datetime.datetime.strptime(clean[:8], "%Y%m%d").replace(tzinfo=JAKARTA_TZ), True
    except Exception:
        return None, False


def extract_phone_digits(text):
    """Ambil nomor telepon Indonesia yang dinormalisasi menjadi awalan 08."""
    if not text:
        return None
    m = re.search(r"(\+?\+?62\s*[\d\-\s]{7,15}|08[\d\-\s]{7,13})", text)
    if not m:
        return None
    digits = re.sub(r"\D", "", m.group(1))
    if digits.startswith("62"):
        digits = "0" + digits[2:]
    return digits if 9 <= len(digits) <= 14 else None


def extract_staff_tags(text):
    """Ekstrak inisial teknisi (D, R, Z) yang tertulis di dalam tanda kurung."""
    if not text:
        return []
    found = set()
    valid_codes = {"Z", "D", "R"}
    for grp in re.findall(r"\(([^\)]{1,12})\)", text, flags=re.I):
        g = grp.strip().upper()
        if g == "ALL":
            found.update(["D", "R", "Z"])
            continue
        compact = re.sub(r"[\s&,/]+", "", g)
        if compact and all(ch in valid_codes for ch in compact):
            for ch in compact:
                found.add(ch)
    return sorted(found)


def _parse_idr_token(tok_str):
    m_jt = re.match(r"^(\d+(?:[\.,]\d+)?)\s*(?:jt|juta)$", tok_str.strip(), re.I)
    if m_jt:
        return int(round(float(m_jt.group(1).replace(",", ".")) * 1_000_000))
    m_k = re.match(r"^(\d+)\s*(?:k|rb|ribu)$", tok_str.strip(), re.I)
    if m_k:
        return int(m_k.group(1)) * 1_000
    digits = re.sub(r"[^\d]", "", tok_str)
    if not digits:
        return 0
    val = int(digits)
    return val * 1_000 if 10 <= val < 10_000 else val


def parse_price_expression(price_raw, is_workshop=False, is_multi_vehicle=False):
    """Pisahkan teks harga menjadi harga dasar, uang jalan, total, dan status harga."""
    if not price_raw:
        return 0, 0, 0, "missing_price"

    s = re.sub(r"(?i)hp\s*[:\.]?\s*\+?\d[\d\-\s]{7,}", "", price_raw)
    s = re.sub(r"\(\s*(?:all|[zdr](?:\s*[&/,]\s*[zdr])*)\s*\)", "", s, flags=re.I).strip()
    s = s.replace("1,8000,000", "1,800,000").replace("1.8000.000", "1.800.000")
    s = re.sub(r"(\d+)\.00p\b", r"\1.000", s, flags=re.I)

    s_low = s.lower().strip()
    if s_low in {"", "rp", "rp.", "-"}:
        return 0, 0, 0, "missing_price"

    is_free_base = bool(re.search(r"\b(free|gratis|foc|free of charge)\b", s_low))

    rhs_total = None
    if "=" in s_low:
        lhs, rhs = s_low.split("=", 1)
        rhs_nums = re.findall(r"\d[\d\.,]*(?:\s*(?:jt|juta|k|rb))?", rhs)
        if rhs_nums:
            rhs_total = _parse_idr_token(rhs_nums[0])
        s_expr = lhs
    else:
        s_expr = s_low

    parts = [p.strip() for p in s_expr.split("+") if p.strip()]
    fee_flags = [
        bool(re.search(r"(fee|charge|home\s*service|jarak|transport)", p, re.I))
        and not bool(re.search(r"previous\s*treatment", p, re.I))
        for p in parts
    ]
    any_explicit_fee = any(fee_flags)

    travel_fee = 0
    base_items = []
    for idx, part in enumerate(parts):
        if "garansi" in part and not re.search(r"\d{3,}", part):
            continue
        nums = re.findall(r"\d[\d\.,]*(?:\s*(?:jt|juta|k|rb))?", part)
        if not nums:
            continue
        val = _parse_idr_token(nums[0])
        if val < 10_000:
            continue

        if any_explicit_fee:
            if fee_flags[idx]:
                travel_fee += val
            else:
                base_items.append(val)
        elif (
            not is_workshop
            and not is_multi_vehicle
            and idx == len(parts) - 1
            and idx > 0
            and val <= 350_000
            and not is_free_base
            and len(base_items) >= 1
        ):
            if val != base_items[0] or val < 200_000:
                travel_fee += val
            else:
                base_items.append(val)
        else:
            base_items.append(val)

    if is_free_base and travel_fee == 0:
        m_jarak = re.search(r"(?:jarak|fee|transport)\s*(\d[\d\.,]*)", s_low)
        if m_jarak:
            travel_fee = _parse_idr_token(m_jarak.group(1))
        base_price = 0
    else:
        base_price = sum(base_items)

    if rhs_total and rhs_total >= 50_000:
        total_price = rhs_total
        base_price = max(0, total_price - travel_fee)
    else:
        total_price = base_price + travel_fee

    if is_free_base and total_price == 0:
        return 0, 0, 0, "explicit_free_foc"
    if total_price == 0:
        return 0, 0, 0, "missing_price"
    if is_free_base and travel_fee > 0:
        return 0, travel_fee, travel_fee, "free_service_paid_travel"
    return base_price, travel_fee, total_price, "explicit_priced"


def extract_summary_fields(summary_raw):
    """Pecah teks SUMMARY kalender menjadi komponen layanan, mobil, lokasi, dan harga."""
    s_clean = summary_raw.replace("\\n", "\n").replace("\\,", ",").strip()
    phone = extract_phone_digits(s_clean)

    name, car, service, location, price_str = None, None, None, None, None
    format_type = "free_text"

    if re.search(r"(?:Nama|Mobil|Service|Lokasi)\s*:", s_clean, re.I):
        format_type = "wa_template"
        sep = r"(?=\s*(?:\n|[*•]|\bMobil\s*:|\bService\s*:|\bLokasi\s*:|\bTanggal|\bTotal\s*:|\Z))"
        m_name = re.search(rf"(?:^|[\n*•-])\s*Nama(?:\s*&\s*No\s*(?:Telp|Telf))?\s*:\s*(.*?){sep}", s_clean, re.I | re.S)
        m_car = re.search(rf"(?:^|[\n*•-])\s*Mobil\s*:\s*(.*?){sep}", s_clean, re.I | re.S)
        m_serv = re.search(rf"(?:^|[\n*•-])\s*Service\s*:\s*(.*?){sep}", s_clean, re.I | re.S)
        m_loc = re.search(
            r"(?:^|[\n*•-])\s*Lokasi\s*:\s*(.*?)(?=\s*(?:\n\s*[*•-]?\s*(?:Tanggal|Total)|[*•]\s*(?:Tanggal|Total)|\Z))",
            s_clean, re.I | re.S,
        )
        m_tot = re.search(r"(?:^|[\n*•-])\s*Total\s*:\s*(.*?)(?=\Z)", s_clean, re.I | re.S)

        name = m_name.group(1).strip() if m_name else None
        car = m_car.group(1).strip() if m_car else None
        service = m_serv.group(1).strip() if m_serv else None
        location = m_loc.group(1).strip() if m_loc else None
        price_str = m_tot.group(1).strip() if m_tot else None
    elif "@" in s_clean:
        format_type = "at_oneliner"
        m_one = re.match(r"^(.*?)\s*@\s*([^\(\n]+)(?:\(([^\)]*)\))?(.*)$", s_clean, re.S)
        if m_one:
            service = m_one.group(1).strip()
            location = m_one.group(2).strip()
            name = m_one.group(3).strip() if m_one.group(3) else None
    else:
        lines = [ln.strip() for ln in s_clean.splitlines() if ln.strip()]
        service = lines[0] if lines else ""
        if len(lines) >= 2:
            car = lines[1]
        if len(lines) >= 4:
            location = " ".join(lines[3:])

    return {
        "summary_clean": s_clean,
        "format_type": format_type,
        "phone_digits": phone,
        "name_raw": name,
        "car_raw": car,
        "service_raw": service,
        "location_raw": location,
        "price_raw": price_str,
        "staff_tags": extract_staff_tags(s_clean),
    }


def classify_area_and_precision(loc_raw):
    """Tentukan kanal layanan, wilayah Jabodetabek, dan kejelasan penulisan alamat."""
    if not loc_raw or not str(loc_raw).strip():
        return "Home Service", "Jabodetabek (Unspecified)", "Missing Location"
    low = str(loc_raw).lower()
    if any(k in low for k in ["workshop", "studio", "bengkel", "basecamp"]):
        return "Workshop Studio", "Workshop Studio", "Workshop"
    for zone, kws in AREA_RULES:
        if any(re.search(rf"\b{re.escape(kw)}\b", low) for kw in kws):
            prec = "Area Text + GPS Link" if re.search(r"https?://", low) else "Readable Area Text"
            return "Home Service", zone, prec
    if re.search(r"https?://", low):
        return "Home Service", "Jabodetabek (GPS Link Only)", "GPS Link Only (No District Text)"
    return "Home Service", "Jabodetabek (Unspecified)", "Ambiguous Short Text"


def extract_car_and_size(car_raw, summary_clean):
    """Kelompokkan model kendaraan dan baca ukuran bila memang tertulis atau dikenali."""
    text_source = car_raw if car_raw and str(car_raw).strip() not in {"-", ""} else summary_clean
    low = str(text_source).lower()

    model_label = "Other / Unspecified"
    for label, pats in MODEL_PATTERNS:
        if any(re.search(p, low) for p in pats):
            model_label = label
            break

    if re.search(r"\b(size\s*xl|alphard|vellfire|denza\s*d9|palisade|fortuner|pajero|land\s*cruiser|defender|sprinter|staria)\b", low):
        size = "XL"
    elif re.search(r"\b(size\s*l|zenix|innova|byd\s*m6|\bm6\b|crv|sealion|tiggo\s*8|santa\s*fe|cx-?8|cx-?9)\b", low):
        size = "L"
    elif re.search(r"\b(size\s*s|brio|agya|ayla|air\s*ev|ignis|march|mirage|vespa|motor|motorcycle|yamaha|ducati|kawasaki|xmax|nmax|pcx|qj\s*liberro)\b", low):
        size = "S"
    else:
        size = "Tidak diketahui"
    return model_label, size


def classify_service(service_raw, summary_clean):
    """Kelompokkan teks layanan ke dalam kategori layanan utama GLAZ.ID."""
    first_line = summary_clean.splitlines()[0] if summary_clean and summary_clean.splitlines() else ""
    low = ((service_raw or "") + " " + first_line).lower()
    if re.search(r"\b(repair|baret|blur|komplain|claim|garansi)\b", low):
        return "Warranty / Repair Visit"
    if re.search(r"\b(ppf)\b", low):
        return "PPF (Paint Protection Film)"
    if re.search(r"\b(kaca\s*film|crystalline|v-?kool|nightfall)\b", low):
        return "Window Film / Tint"
    if re.search(r"\b(two\s*tone|wrapping|sticker|delete\s*chrome)\b", low):
        return "Wrapping / Two-Tone"
    if re.search(r"\b(full\s*package|prestige|plus\s*package|essential|shine|coating)\b", low):
        return "Coating & Full Packages"
    if re.search(r"\bpromo\b", low):
        return "Promo Coating / Package"
    if re.search(r"\b(mw|maintenance\s*wash|cuci)\b", low):
        return "Maintenance Wash"
    if re.search(r"\b(poles|polish|interior|jamur|swirl|detailing|treatment)\b", low):
        return "Detailing & Polish"
    return "Other / Ambiguous"


def is_internal_admin_event(ev, s_clean):
    """Deteksi event catatan internal seperti libur, rapat, atau pengingat tugas."""
    su = s_clean.upper().strip()
    desc_up = ev.get("DESCRIPTION", "").upper()
    if "GADJIAN" in su or "MEET.GOOGLE.COM" in desc_up:
        return True
    exact_admin = {
        "OFF", "LIBUR", "TUTUP", "MEETING", "ISTIRAHAT", "BUKBERRRRRR",
        "KUMPUL DI WORKSHOP", "REBRANDING MOTOGLAZE TO GLAZ",
        "BUAT FORMAT CASHFLOW", "PITCHING INFLUENCER",
    }
    if su in exact_admin:
        return True
    if re.search(r"\b(LIBUR|OFF)\b", su) and not re.search(
        r"(Nama|Mobil|Service|Lokasi|@|Coating|MW|PPF|Wash|Promo)", s_clean, re.I
    ):
        return True
    if re.search(r"\b(KACA\s*FILM|SOLAR\s*GARD|V-?KOOL|COATING|PPF|MW|WASH|TINT)\b", su):
        return False
    return bool(re.match(r"^(UPLOAD STORY|EDIT VIDEO|REMIND|REMINDER|MEETING WITH)", su))


def mask_text(text):
    """Samarkan nomor HP, tautan peta, nama, dan alamat sebelum teks ditampilkan."""
    if not text:
        return ""
    s = normalize_unicode(str(text)).replace("\\n", "\n").replace("\\,", ",").strip()
    s = re.sub(r"\+?\+?62\s*[\d\-\s]{7,15}|08[\d\-\s]{7,13}", "[no_hp]", s)
    s = re.sub(r"https?://\S+|maps\.app\.goo\S*|goo\.gl/\S*", "[link_maps]", s, flags=re.I)

    if re.search(r"(?:Nama|Mobil|Service|Lokasi)\s*:", s, re.I):
        sep = r"(?=\s*(?:\n|[*•]|\bMobil\s*:|\bService\s*:|\bLokasi\s*:|\bTanggal|\bTotal\s*:|\Z))"
        s = re.sub(
            rf"(Nama(?:\s*&\s*No\s*(?:Telp|Telf))?\s*:\s*)(.*?){sep}",
            r"\1[disamarkan]", s, flags=re.I | re.S,
        )
        s = re.sub(
            r"(Lokasi\s*:\s*)(.*?)(?=\s*(?:\n\s*[*•-]?\s*(?:Tanggal|Total)|[*•]\s*(?:Tanggal|Total)|\Z))",
            r"\1[disamarkan]", s, flags=re.I | re.S,
        )
    elif "@" in s:
        s = re.sub(
            r"\b(?:a/?n\.?|a\.n\.?|cust(?:omer)?|pak|bpk|bapak|ibu|bu|mas|om|koh|ko|bang|ci)\b[^@\n\(\)]*(?=@)",
            "[nama] ",
            s,
            flags=re.I,
        )
        s = re.sub(r"(@\s*)([^\(\n]+)", r"\1[lokasi] ", s, count=1)

        def _mask_paren(match):
            inner = match.group(1).strip()
            compact = re.sub(r"[\s&,/]+", "", inner.upper())
            if compact == "ALL" or (compact and all(ch in {"Z", "D", "R"} for ch in compact)):
                return match.group(0)
            return "([nama])"

        s = re.sub(r"\(([^\)]+)\)", _mask_paren, s)
    else:
        lines = [ln.strip() for ln in s.splitlines() if ln.strip()]
        if len(lines) > 1:
            s = lines[0] + " | [...]"
        elif lines:
            s = lines[0]

    s = re.sub(r"\s*\n+\s*", " | ", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    return s[:70]


def description_tag(desc):
    """Kelompokkan isi field DESCRIPTION kalender menjadi label status singkat."""
    if not desc or not str(desc).strip():
        return ""
    up = str(desc).upper().strip()
    if "CANCEL" in up:
        return "CANCEL"
    if "RESCHEDULE" in up:
        return "RESCHEDULE"
    if "PAID" in up:
        return "PAID"
    if "DP" in up:
        return "DONE DP"
    return "LAINNYA"


def build_event_table(raw_events):
    """Ubah daftar blok VEVENT mentah menjadi DataFrame terstruktur."""
    rows = []
    for idx, ev in enumerate(raw_events):
        start_dt, is_all_day = parse_ics_datetime(ev.get("DTSTART"))
        end_dt, _ = parse_ics_datetime(ev.get("DTEND"))
        created_dt, _ = parse_ics_datetime(ev.get("CREATED"))
        fields = extract_summary_fields(ev.get("SUMMARY", ""))

        channel, service_area, addr_precision = classify_area_and_precision(fields["location_raw"])
        is_multi_car = bool(fields["car_raw"] and ("&&" in fields["car_raw"] or " & " in fields["car_raw"]))
        base_p, fee_p, tot_p, price_status = parse_price_expression(
            fields["price_raw"],
            is_workshop=(channel == "Workshop Studio"),
            is_multi_vehicle=is_multi_car,
        )
        if fee_p > 0:
            channel = "Home Service"
            if service_area == "Workshop Studio":
                service_area = "Jabodetabek (Unspecified)"
                addr_precision = "Missing Location"

        duration_min = round((end_dt - start_dt).total_seconds() / 60.0, 1) if (start_dt and end_dt) else np.nan
        car_group, vehicle_size = extract_car_and_size(fields["car_raw"], fields["summary_clean"])
        service_cat = classify_service(fields["service_raw"], fields["summary_clean"])

        cust_key = fields["phone_digits"] or (
            fields["name_raw"].lower().strip() if fields["name_raw"] else f"anon-{idx}"
        )
        desc_raw = ev.get("DESCRIPTION", "").strip()
        desc_up = desc_raw.upper()

        price_masked = ""
        if fields["price_raw"]:
            p_clean = re.sub(r"(?i)hp\s*[:\.]?\s*\+?\d[\d\-\s]{7,}", "[no_hp]", fields["price_raw"])
            price_masked = mask_text(p_clean)

        rows.append({
            "raw_idx": idx,
            "uid": ev.get("UID", ""),
            "start_dt": start_dt,
            "end_dt": end_dt,
            "created_dt": created_dt,
            "appointment_date": start_dt.date() if start_dt else None,
            "hour_of_day": np.nan if (not start_dt or is_all_day) else start_dt.hour,
            "is_all_day": is_all_day,
            "duration_minutes": duration_min,
            "lead_time_days": (start_dt.date() - created_dt.date()).days if (start_dt and created_dt) else np.nan,
            "is_rrule_parent": bool(ev.get("RRULE")),
            "is_recurrence_child": bool(ev.get("RECURRENCE-ID")),
            "is_admin": is_internal_admin_event(ev, fields["summary_clean"]),
            "is_cancelled_desc": "CANCEL" in desc_up,
            "is_rescheduled_desc": "RESCHEDULE" in desc_up,
            "description_tag": description_tag(desc_raw),
            "format_type": fields["format_type"],
            "has_phone": fields["phone_digits"] is not None,
            "car_model_group": car_group,
            "vehicle_size": vehicle_size,
            "service_category": service_cat,
            "channel": channel,
            "service_area": service_area,
            "address_precision": addr_precision,
            "base_price_idr": base_p,
            "travel_fee_idr": fee_p,
            "total_price_idr": tot_p,
            "price_status": price_status,
            "price_raw_masked": price_masked,
            "staff_tags": ", ".join(fields["staff_tags"]) if fields["staff_tags"] else "Tidak tercatat",
            "staff_count": len(fields["staff_tags"]),
            "has_done_mw_tag": bool(re.search(r"\(\s*(?:done|1st|2nd|3rd)", fields["summary_clean"], re.I)),
            "summary_masked": mask_text(fields["summary_clean"]),
            "_phone": fields["phone_digits"],
            "_name_tok": (re.findall(r"[a-zA-Z]{3,}", fields["name_raw"] or "") or [""])[0].lower(),
            "_summary": fields["summary_clean"],
            "_customer_key": cust_key,
        })

    return pd.DataFrame(rows)


def assign_event_role(df):
    """Klasifikasikan peran setiap event kalender untuk memisahkan kunjungan asli dari pengingat."""
    out = df.copy()
    single_valid = out[(~out["is_rrule_parent"]) & (~out["is_recurrence_child"]) & (~out["is_admin"])]
    ph_ok = single_valid[single_valid["_phone"].notna()]
    single_phones_date = set(zip(ph_ok["_phone"], ph_ok["appointment_date"]))
    nm_ok = single_valid[single_valid["_name_tok"] != ""]
    single_names_date = set(zip(nm_ok["_name_tok"], nm_ok["appointment_date"]))
    single_all_phones = set(ph_ok["_phone"])
    parent_summary = out[out["is_rrule_parent"]].set_index("uid")["_summary"].to_dict()

    def _role(row):
        if row["is_admin"]:
            return "internal_admin_note"
        if row["is_cancelled_desc"]:
            return "cancelled_booking"
        if row["is_rescheduled_desc"]:
            return "rescheduled_source"
        if row["is_recurrence_child"]:
            if row["_summary"] == parent_summary.get(row["uid"], "") and not row["has_done_mw_tag"]:
                return "recurrence_child_clone"
            return "recurrence_child_confirmed_followup"
        if row["is_rrule_parent"]:
            p, d, nm = row["_phone"], row["appointment_date"], row["_name_tok"]
            if (p and (p, d) in single_phones_date) or (p and p in single_all_phones) or (nm and (nm, d) in single_names_date):
                return "rrule_reminder_clone"
            return "rrule_unique_series_root"
        if row["service_category"] == "Warranty / Repair Visit" or row["price_status"] == "explicit_free_foc":
            return "warranty_repair_or_foc"
        return "verified_single_booking"

    out["event_role"] = out.apply(_role, axis=1)
    out["is_unique_customer_visit"] = out["event_role"].isin([
        "verified_single_booking",
        "warranty_repair_or_foc",
        "rrule_unique_series_root",
        "recurrence_child_confirmed_followup",
    ])
    out["is_revenue_eligible_booking"] = out["event_role"].isin([
        "verified_single_booking",
        "rrule_unique_series_root",
        "recurrence_child_confirmed_followup",
    ])
    return out


def us_federal_holidays(years):
    """Hasilkan daftar tanggal hari libur federal AS (termasuk tanggal pengganti hari kerja)."""
    hols = set()
    for y in years:
        for m, d in [(1, 1), (7, 4), (11, 11), (12, 25)]:
            dt = datetime.date(y, m, d)
            if dt.weekday() == 5:
                dt -= datetime.timedelta(days=1)
            elif dt.weekday() == 6:
                dt += datetime.timedelta(days=1)
            hols.add(pd.Timestamp(dt))
        if y >= 2021:
            dt = datetime.date(y, 6, 19)
            if dt.weekday() == 5:
                dt -= datetime.timedelta(days=1)
            elif dt.weekday() == 6:
                dt += datetime.timedelta(days=1)
            hols.add(pd.Timestamp(dt))

        def _nth_wd(year, month, wd, n):
            first = datetime.date(year, month, 1)
            off = (wd - first.weekday()) % 7
            return first + datetime.timedelta(days=off + 7 * (n - 1))

        hols.add(pd.Timestamp(_nth_wd(y, 1, 0, 3)))
        hols.add(pd.Timestamp(_nth_wd(y, 2, 0, 3)))
        hols.add(pd.Timestamp(_nth_wd(y, 9, 0, 1)))
        hols.add(pd.Timestamp(_nth_wd(y, 10, 0, 2)))
        last_may = datetime.date(y, 5, 31)
        hols.add(pd.Timestamp(last_may - datetime.timedelta(days=(last_may.weekday() - 0) % 7)))
        hols.add(pd.Timestamp(_nth_wd(y, 11, 3, 4)))
    return sorted(hols)


def holiday_week_flags(week_starts, holiday_dates):
    """Tandai 1 jika ada hari libur jatuh pada Senin sampai Jumat di minggu tersebut."""
    hol_ts = pd.to_datetime(list(holiday_dates))
    hol_mondays = {h - pd.Timedelta(days=h.weekday()) for h in hol_ts if h.weekday() < 5}
    return pd.to_datetime(week_starts).isin(hol_mondays).astype(int)


def add_forecast_features(weekly, group_col=None, holiday_dates=()):
    """Bentuk 5 fitur mingguan dan target minggu depan dari data booking mingguan."""
    df = weekly.copy()
    df["week_start"] = pd.to_datetime(df["week_start"])

    def _build_group(g):
        g = g.sort_values("week_start").copy()
        g["roll4_bookings"] = g["bookings"].rolling(4).mean()
        g["roll8_bookings"] = g["bookings"].rolling(8).mean()
        g["ratio_last_week"] = np.log1p(g["bookings"]) - np.log1p(g["roll4_bookings"])
        g["ratio_trend_4v8"] = np.log1p(g["roll4_bookings"]) - np.log1p(g["roll8_bookings"])

        maint_4 = g["maintenance_bookings"].rolling(4).sum()
        book_4 = g["bookings"].rolling(4).sum()
        g["maintenance_share_4w"] = np.where(book_4 > 0, maint_4 / book_4, 0.0)

        g["holiday_this_week"] = holiday_week_flags(g["week_start"], holiday_dates)
        g["target_week_start"] = g["week_start"] + pd.Timedelta(days=7)
        g["holiday_next_week"] = holiday_week_flags(g["target_week_start"], holiday_dates)

        g["target_bookings"] = g["bookings"].shift(-1)
        g["target_log_ratio"] = np.log1p(g["target_bookings"]) - np.log1p(g["roll4_bookings"])
        return g.dropna(subset=["roll8_bookings", "target_bookings"])

    if group_col:
        parts = [_build_group(grp) for _, grp in df.groupby(group_col, sort=True)]
        res = pd.concat(parts, ignore_index=True)
    else:
        res = _build_group(df).reset_index(drop=True)

    res["holiday_this_week"] = res["holiday_this_week"].astype(int)
    res["holiday_next_week"] = res["holiday_next_week"].astype(int)
    res["target_bookings"] = res["target_bookings"].astype(int)
    return res


def wape(y_true, y_pred):
    """Hitung Weighted Absolute Percentage Error sebagai proporsi (0 sampai 1)."""
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)
    total = np.sum(np.abs(y_true))
    if total == 0:
        return np.nan
    return float(np.sum(np.abs(y_true - y_pred)) / total)
