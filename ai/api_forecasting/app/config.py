"""Konfigurasi aplikasi. Semua nilai bisa diubah lewat environment variable atau file .env."""
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

RAIZ = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(RAIZ / ".env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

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

    # RAG (Retrieval-Augmented Generation)
    rag_enabled: bool = True
    rag_provider: str = "auto"  # "auto" | "gemini" | "ollama" | "none"
    rag_vector_backend: str = "auto"  # "auto" | "chromadb" | "faiss" | "numpy"
    rag_embedding_backend: str = "auto"  # "auto" | "gemini" | "sentence_transformers" | "ollama" | "hashing"
    rag_embedding_model: str = "gemini-embedding-001"
    rag_local_embedding_model: str = "BAAI/bge-m3"
    rag_chroma_dir: Path = RAIZ / "artifacts" / "rag_chroma"
    rag_top_k: int = 4
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:7b-instruct"
    ollama_embedding_model: str = "bge-m3"

    @property
    def daftar_api_key(self) -> List[str]:
        return [k.strip() for k in self.api_keys.split(",") if k.strip()]

    @property
    def daftar_cors(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
