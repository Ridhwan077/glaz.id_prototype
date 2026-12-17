"""API Prakiraan Booking Mingguan Bengkel.

Jalankan:  uvicorn app.main:app --host 0.0.0.0 --port 8000
Dokumen interaktif: /docs   |   OpenAPI: /openapi.json
"""
import json
import logging
import secrets
import time
from contextlib import asynccontextmanager
from typing import Optional

import sklearn
from fastapi import Body, Depends, FastAPI, HTTPException, Query, Request, Security
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import APIKeyHeader

from .config import RAIZ, Settings, get_settings
from .forecast import MesinPrakiraan, muat_katalog, muat_parameter
from .predictor import FITUR, HGBPredictor
from .rag import LayananRAG, RAGGenerator
from .schemas import PermintaanPrakiraan, PermintaanRAG, ResponsPrakiraan, ResponsRAG
from .summary import Generator, LayananRingkasan

VERSI_API = "1.0.0"
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("prakiraan.api")

DESKRIPSI = """
Prakiraan jumlah booking **minggu depan** untuk satu bengkel, memakai model **HGB 3 fitur** (tanpa fitur libur),
lengkap dengan rentang 80%, estimasi pendapatan, perkiraan harian, tingkat keyakinan, dan ringkasan teks.

* Status `ditolak` (riwayat kurang, target tidak valid, dll.) dikembalikan dengan **HTTP 200** dan `status: "ditolak"`,
  bukan error HTTP. Cek field `status` dan `peringatan`.
* Input yang melanggar skema (mis. `week_start` bukan Senin) dibalas **HTTP 422**.
* Hari libur hanya dicatat di `catatan_libur`; tidak dipakai mengubah angka.
"""


def _contoh_request() -> dict:
    try:
        with open(RAIZ / "examples" / "contoh_request.json", encoding="utf-8") as fh:
            return json.load(fh)
    except OSError:
        return {}


def create_app(
    settings: Optional[Settings] = None,
    summary_generator: Optional[Generator] = None,
    rag_generator: Optional[RAGGenerator] = None,
) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        predictor = HGBPredictor(settings.artifacts_dir)
        parameter = muat_parameter(settings.artifacts_dir, predictor.nama)
        katalog = muat_katalog(settings.artifacts_dir)
        app.state.predictor = predictor
        app.state.parameter = parameter
        app.state.mesin = MesinPrakiraan(parameter, katalog, predictor, settings.timezone)
        app.state.ringkasan = LayananRingkasan(settings, summary_generator)
        app.state.rag = LayananRAG(settings, generator=rag_generator) if settings.rag_enabled else None
        if not settings.daftar_api_key:
            log.warning("API_KEYS kosong: autentikasi MATI. Jangan dipakai di produksi.")
        log.info(
            "Siap. Model=%s | LLM aktif=%s | RAG=%s",
            predictor.nama,
            app.state.ringkasan.aktif,
            None if app.state.rag is None else f"{app.state.rag.backend_vektor} ({app.state.rag.jumlah_dokumen} dok)",
        )
        yield

    app = FastAPI(
        title="API Prakiraan Booking Bengkel",
        version=VERSI_API,
        description=DESKRIPSI,
        lifespan=lifespan,
    )

    if settings.daftar_cors:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.daftar_cors,
            allow_methods=["GET", "POST"],
            allow_headers=["*"],
        )

    # ------------------------------------------------------------- autentikasi
    skema_key = APIKeyHeader(name="X-API-Key", auto_error=False, description="API key layanan")

    def wajib_key(key: Optional[str] = Security(skema_key)) -> None:
        daftar = settings.daftar_api_key
        if not daftar:
            return  # auth mati (dev)
        if not key or not any(secrets.compare_digest(key, k) for k in daftar):
            raise HTTPException(status_code=401, detail="API key tidak valid atau tidak ada")

    @app.exception_handler(Exception)
    async def galat_tak_terduga(request: Request, exc: Exception):
        log.exception("Galat tak terduga pada %s", request.url.path)
        return JSONResponse(status_code=500, content={"detail": "Terjadi kesalahan internal"})

    # ------------------------------------------------------------- endpoint
    @app.get("/health", tags=["sistem"], summary="Cek layanan hidup")
    def health(request: Request):
        rag = request.app.state.rag
        return {
            "status": "ok",
            "model": request.app.state.predictor.nama,
            "llm_aktif": request.app.state.ringkasan.aktif,
            "rag_aktif": rag is not None,
            "rag_dokumen": 0 if rag is None else rag.jumlah_dokumen,
            "versi_api": VERSI_API,
        }

    @app.get("/v1/model-info", tags=["sistem"], summary="Info model dan parameter", dependencies=[Depends(wajib_key)])
    def model_info(request: Request):
        P = request.app.state.parameter
        return {
            "model_name": request.app.state.predictor.nama,
            "fitur": FITUR,
            "memakai_fitur_libur": False,
            "versi_sklearn": sklearn.__version__,
            "versi_kontrak": P["versi_kontrak"],
            "sumber_parameter": P["sumber_parameter"],
            "min_riwayat_minggu": P["min_riwayat_minggu"],
            "level_rentang": P["level_rentang"],
            "llm_aktif": request.app.state.ringkasan.aktif,
            "llm_model": settings.gemini_model if request.app.state.ringkasan.aktif else None,
        }

    @app.post(
        "/v1/forecast",
        response_model=ResponsPrakiraan,
        tags=["prakiraan"],
        summary="Prakiraan booking minggu depan",
        dependencies=[Depends(wajib_key)],
    )
    def forecast(
        request: Request,
        req: PermintaanPrakiraan = Body(..., openapi_examples={"contoh": {"summary": "8 minggu riwayat", "value": _contoh_request()}}),
        ringkasan: bool = Query(True, description="Sertakan ringkasan teks (LLM dengan fallback template)"),
    ):
        mulai = time.perf_counter()
        hasil = request.app.state.mesin.prakiraan(req)
        out = ResponsPrakiraan(**dict(hasil))
        if ringkasan:
            out.ringkasan = request.app.state.ringkasan.buat(hasil)
        log.info(
            "forecast status=%s target=%s ringkasan=%s %.0fms",
            out.status, out.target_week_start, None if out.ringkasan is None else out.ringkasan.sumber,
            (time.perf_counter() - mulai) * 1000,
        )
        return out

    @app.post(
        "/v1/rag/ask",
        response_model=ResponsRAG,
        tags=["rag"],
        summary="Tanya jawab bisnis, KPI, dan konteks prakiraan berbasis RAG",
        dependencies=[Depends(wajib_key)],
    )
    def rag_ask(request: Request, req: PermintaanRAG):
        rag = request.app.state.rag
        if rag is None:
            raise HTTPException(status_code=503, detail="Layanan RAG sedang dinonaktifkan")
        return rag.tanya(req)

    @app.post(
        "/v1/rag/reindex",
        tags=["rag"],
        summary="Muat ulang dan indeks ulang dokumen proyek untuk RAG",
        dependencies=[Depends(wajib_key)],
    )
    def rag_reindex(request: Request):
        rag = request.app.state.rag
        if rag is None:
            raise HTTPException(status_code=503, detail="Layanan RAG sedang dinonaktifkan")
        total = rag.reindex()
        return {
            "status": "ok",
            "jumlah_dokumen": total,
            "backend_vektor": rag.backend_vektor,
            "backend_embedding": rag.backend_embedding,
        }

    return app


app = create_app()
