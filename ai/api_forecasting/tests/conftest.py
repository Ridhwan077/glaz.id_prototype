import json
import tempfile
from copy import deepcopy
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

RAIZ = Path(__file__).resolve().parent.parent


def settings_uji(**kw) -> Settings:
    dasar = dict(
        _env_file=None,
        api_keys="",
        gemini_api_key="",
        llm_enabled=True,
        cors_origins="",
        rag_chroma_dir=Path(tempfile.mkdtemp(prefix="glaz_rag_test_")),
    )
    dasar.update(kw)
    return Settings(**dasar)


@pytest.fixture(scope="session")
def contoh_request() -> dict:
    return json.loads((RAIZ / "examples" / "contoh_request.json").read_text(encoding="utf-8"))


@pytest.fixture
def req(contoh_request):
    return deepcopy(contoh_request)


@pytest.fixture(scope="session")
def client():
    """Klien tanpa API key dan tanpa Gemini (ringkasan memakai template)."""
    with TestClient(create_app(settings_uji())) as c:
        yield c


def klien_dengan(**kw):
    """Buat klien baru dengan pengaturan/generator khusus. Pakai: with klien_dengan(...) as c."""
    generator = kw.pop("summary_generator", None)
    rag_generator = kw.pop("rag_generator", None)
    return TestClient(create_app(settings_uji(**kw), summary_generator=generator, rag_generator=rag_generator))
