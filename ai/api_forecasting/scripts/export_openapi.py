"""Ekspor docs/openapi.json (untuk generate klien/tipe TypeScript oleh tim fullstack).
Jalankan dari root proyek:  python scripts/export_openapi.py"""
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402

app = create_app(Settings(_env_file=None, api_keys="", gemini_api_key=""))
tujuan = RAIZ / "docs" / "openapi.json"
tujuan.write_text(json.dumps(app.openapi(), ensure_ascii=False, indent=2), encoding="utf-8")
print("Ditulis:", tujuan)
