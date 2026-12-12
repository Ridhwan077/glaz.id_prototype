"""Konfigurasi aplikasi. Semua nilai bisa diubah lewat environment variable atau file .env."""
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

RAIZ = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Lokasi artefak model (hasil ekspor notebook training)
    artifacts_dir: Path = RAIZ / "artifacts"

    # Autentikasi: daftar API key dipisah koma. Kosong = autentikasi mati (hanya untuk dev).
    api_keys: str = ""

    # CORS: daftar origin dipisah koma, mis. "https://app.contoh.id,http://localhost:3000"
    cors_origins: str = ""

    # Zona waktu untuk menentukan "hari ini" (tanggal_hitung di metadata)
    timezone: str = "Asia/Jakarta"

    # Ringkasan LLM (Gemini)
    llm_enabled: bool = True
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    llm_timeout_ms: int = 10_000
    llm_max_attempts: int = 2
    llm_temperature: float = 0.2
    summary_cache_size: int = 256

    @property
    def daftar_api_key(self) -> List[str]:
        return [k.strip() for k in self.api_keys.split(",") if k.strip()]

    @property
    def daftar_cors(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
