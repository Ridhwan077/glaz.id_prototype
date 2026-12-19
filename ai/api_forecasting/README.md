# API Prakiraan Booking Bengkel

Layanan REST (FastAPI) yang memprakirakan **jumlah booking minggu depan** untuk satu bengkel.
Angka dihitung model **HGB 3 fitur (tanpa fitur libur)**. Gemini hanya menulis ringkasan teksnya dan menjawab pertanyaan RAG berbasis dokumen serta konteks kas yang dikirim backend.

## Ringkasan cepat untuk tim fullstack

| Item | Nilai |
|---|---|
| Endpoint utama | `POST /v1/forecast`, `POST /v1/rag/ask`, `POST /v1/rag/reindex` |
| Autentikasi | header `X-API-Key` (diatur lewat env `API_KEYS`) |
| Dokumen interaktif | `GET /docs` (Swagger), `GET /redoc` |
| Kontrak mesin-bisa-baca | `docs/openapi.json` |
| Contoh request / response | `examples/contoh_request.json`, `examples/contoh_response.json` |
| Cek hidup | `GET /health` (tanpa auth) |

## Alur data

```text
Frontend/Backend -> POST /v1/forecast -> validasi skema (Pydantic)
                                      -> penjaga data (min. 8 minggu, target valid)
                                      -> 3 fitur dari 8 minggu terakhir -> HGB -> jumlah booking (mu)
                                      -> rentang 80% (binomial negatif), estimasi pendapatan,
                                         perkiraan harian, tingkat keyakinan
                                      -> ringkasan: Gemini -> guardrail -> teks (gagal: template)
                                      -> response JSON (HTTP 200)
```

LLM **tidak menghitung apa pun**. Seluruh angka berasal dari model dan aturan DS. Keluaran Gemini diperiksa guardrail (angka harus ada di sumber, rentang dan keyakinan disebut, peringatan tersampaikan). Jika gagal, ada error, atau API key Gemini kosong, API otomatis memakai ringkasan template. **Field angka tidak pernah terpengaruh.**

## Menjalankan

### Lokal

```bash
cd ai/api_forecasting
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1 | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
# Windows PowerShell: Copy-Item .env.example .env | macOS/Linux: cp .env.example .env
# lalu isi API_KEYS dan (opsional) GEMINI_API_KEY di ai/api_forecasting/.env
uvicorn app.main:app --reload --port 8000
# buka http://localhost:8000/docs
```

Dari direktori root monorepo (`glaz.id_prototype`), Anda juga bisa menjalankan `npm run ai` (otomatis mendeteksi `.venv` di `ai/api_forecasting/` atau root repo) atau `uvicorn --app-dir ai/api_forecasting app.main:app --reload --port 8000`.

### Docker

```bash
docker build -t api-prakiraan .
docker run --rm -p 8000:8000 --env-file .env api-prakiraan
```

Catatan: `Dockerfile` belum diuji build di lingkungan awal pembuatan kode karena tidak ada Docker daemon lokal; jalankan uji build saat deployment container.

### Contoh pemanggilan

```bash
API_KEY=kunci-anda ./scripts/contoh_curl.sh
```

## Konfigurasi (environment variable)

| Variabel | Bawaan | Keterangan |
|---|---|---|
| `API_KEYS` | *(kosong)* | Daftar key dipisah koma. **Kosong = auth mati.** Wajib diisi di produksi. |
| `CORS_ORIGINS` | *(kosong)* | Origin frontend yang boleh memanggil dari browser, dipisah koma. |
| `TIMEZONE` | `Asia/Jakarta` | Menentukan "hari ini" untuk `metadata.tanggal_hitung`. |
| `LLM_ENABLED` | `true` | `false` = selalu template. |
| `GEMINI_API_KEY` | *(kosong)* | Kosong = template. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Ganti bila Google merilis atau menghentikan nama model. |
| `LLM_TIMEOUT_MS` | `10000` | Batas waktu per panggilan Gemini. |
| `LLM_MAX_ATTEMPTS` | `2` | Percobaan per request (jeda eksponensial `2^i` detik: 1 dtk setelah percobaan pertama). |
| `LLM_TEMPERATURE` | `0.1` | Temperatur generasi LLM Gemini (default rendah agar konsisten). |
| `SUMMARY_CACHE_SIZE` | `256` | Cache ringkasan LLM di memori (per proses). |
| `RAG_ENABLED` | `true` | `false` = endpoint `/v1/rag/*` mengembalikan HTTP 503. |
| `RAG_PROVIDER` | `auto` | Provider generasi RAG: `auto`, `gemini`, `ollama`, atau `none`. |
| `RAG_VECTOR_BACKEND` | `auto` | Vector DB: `auto`, `chromadb`, `faiss`, atau `numpy`. |
| `RAG_EMBEDDING_BACKEND` | `auto` | Embedding: `auto` (`gemini` bila `GEMINI_API_KEY` terisi, selain itu `hashing` instan), `gemini`, `sentence_transformers` (lokal `BAAI/bge-m3`), `ollama`, atau `hashing`. |
| `RAG_EMBEDDING_MODEL` | `gemini-embedding-001` | Model embedding Gemini API. |
| `RAG_LOCAL_EMBEDDING_MODEL` | `BAAI/bge-m3` | Model embedding lokal (`sentence-transformers`). |
| `RAG_CHROMA_DIR` | `artifacts/rag_chroma` | Direktori penyimpanan persisten ChromaDB. |
| `RAG_TOP_K` | `4` | Jumlah potongan dokumen teratas yang diambil per query. |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | URL server Ollama lokal untuk LLM/SLM dan embedding open-source. |
| `OLLAMA_MODEL` | `qwen2.5:7b-instruct` | Model generasi lokal di Ollama. |
| `OLLAMA_EMBEDDING_MODEL` | `bge-m3` | Model embedding lokal di Ollama. |

Waktu tunggu terburuk saat Gemini bermasalah: sekitar `LLM_TIMEOUT_MS x LLM_MAX_ATTEMPTS` ditambah jeda, lalu response tetap dikembalikan dengan ringkasan template. Frontend yang peka latensi dapat memanggil dengan `?ringkasan=false`.

## Endpoint

### `POST /v1/forecast`

Query: `ringkasan` (bool, bawaan `true`). Jika `false`, field `ringkasan` bernilai `null` dan Gemini tidak dipanggil.

**Request**

```json
{
  "target_week_start": "2026-11-09",
  "weekly_history": [
    {"week_start": "2026-09-14", "bookings": 17, "maintenance_bookings": 5,
     "revenue_idr": 21750000, "priced_bookings": null},
    "... 8 minggu berturut-turut ..."
  ],
  "hari_libur": []
}
```

| Field | Wajib | Aturan |
|---|---|---|
| `target_week_start` | ya | Senin minggu yang diprakirakan. Harus **sesudah** minggu terakhir di riwayat. |
| `weekly_history[].week_start` | ya | **Harus hari Senin.** Tidak boleh ganda. Urutan bebas. Maks. 260 elemen. |
| `weekly_history[].bookings` | ya | Integer >= 0. |
| `weekly_history[].maintenance_bookings` | tidak (0) | >= 0 dan <= `bookings`. |
| `weekly_history[].revenue_idr` | tidak | >= 0. Dipakai untuk estimasi pendapatan (butuh >= 4 minggu terisi). |
| `weekly_history[].priced_bookings` | tidak | <= `bookings`. Penyebut rata-rata tiket bila semua minggu mengirimnya. |
| `hari_libur[]` | tidak | `tanggal`, `nama`, `jenis` (`nasional`, `cuti_bersama`, atau `lebaran`). **Hanya dicatat, tidak mengubah angka.** |

Minggu yang tidak ada di riwayat (tapi masih dalam 8 minggu kalender terakhir) dihitung **0 booking** dan memicu `MINGGU_SEPI`. Minggu kalender tertua yang dipakai adalah 7 minggu sebelum minggu terakhir riwayat.

**Response** (ringkas; contoh lengkap di `examples/contoh_response.json`)

```json
{
  "status": "ok",
  "model_name": "hgb_3_fitur",
  "target_week_start": "2026-11-09",
  "predicted_bookings": 9.03,
  "rentang_booking": {"tingkat": 0.8, "bawah": 4, "atas": 14},
  "estimated_revenue_idr": 15966666,
  "rentang_revenue": {"tingkat": 0.8, "bawah_idr": 7100000, "atas_idr": 24800000},
  "daily_estimate": {"Senin": 0.85, "Selasa": 1.13, "...": 0},
  "tingkat_keyakinan": "rendah",
  "peringatan": [{"kode": "PARAMETER_DARI_PROXY", "tingkat": "info", "pesan": "..."}],
  "ringkasan": {"teks": "Perkiraan booking minggu ...", "sumber": "llm", "alasan": "lolos_guardrail",
                "model_llm": "gemini-3.5-flash-lite"}
}
```

**Cara membaca field**

| Field | Catatan untuk UI |
|---|---|
| `status` | `ok` atau `ditolak`. Pada `ditolak`, field angka bernilai `null`; tampilkan `peringatan` (tingkat `blokir`). |
| `predicted_bookings` | Desimal, 2 angka di belakang koma. Tampilkan dibulatkan bila perlu. |
| `rentang_booking` | Rentang 80% (`bawah` sampai `atas`), integer. |
| `estimated_revenue_idr`, `rentang_revenue` | `null` bila data pendapatan tidak cukup. |
| `daily_estimate` | Pembagian perkiraan per hari (Senin sampai Minggu). Total mendekati `predicted_bookings`. |
| `tingkat_keyakinan` | `rendah`, `sedang`, atau `tinggi`. `rendah` berarti perkiraan kasar, bukan target. |
| `peringatan[]` | `tingkat`: `blokir` (ditolak), `peringatan` (tampilkan jelas), `info` (boleh ringkas). Gunakan `kode` untuk logika, `pesan` untuk teks. |
| `catatan_libur` | Libur di minggu target. `dipakai_mengubah_angka` selalu `false`. |
| `ringkasan.sumber` | `llm` atau `template`. Keduanya aman ditampilkan. |
| `ringkasan.alasan` | `lolos_guardrail`, `cache`, `status_ditolak`, `llm_nonaktif`, `llm_error`, atau `gagal_guardrail`. Untuk monitoring. |

**Kode status HTTP**

| Kode | Arti |
|---|---|
| 200 | Diproses. **Termasuk `status: "ditolak"`**, karena itu hasil bisnis, bukan error HTTP. |
| 401 | `X-API-Key` hilang atau salah. |
| 422 | Skema dilanggar (mis. `week_start` bukan Senin, `bookings` negatif, riwayat ganda). |
| 500 | Galat internal. Cek log server. |

### `POST /v1/rag/ask` (butuh API key)

Tanya jawab operasional, aturan bisnis, KPI, konteks prakiraan, dan ringkasan keuangan aktual bengkel GLAZ.ID berbasis RAG.

**Request**

```json
{
  "pertanyaan": "Bagaimana rumus pembayaran teknisi untuk home service?",
  "top_k": 4,
  "hasil_prakiraan": null,
  "konteks_keuangan": null
}
```

- `pertanyaan` (wajib, 3-1000 karakter): pertanyaan pengguna.
- `top_k` (opsional, 1-10): jumlah potongan dokumen yang diambil dari vector database.
- `hasil_prakiraan` (opsional): objek `HasilPrakiraan` dari `/v1/forecast` agar jawaban menyertakan konteks angka dan peringatan minggu target.
- `konteks_keuangan` (opsional): objek ringkasan catatan keuangan & operasional aktual dari backend Spring Boot tanpa PII (saat dipanggil lewat jembatan `POST /api/ai/rag/ask`, backend menyusun snapshot multi-skala dan menambahkan field `keuangan_included` serta `periode_keuangan` pada respons ke frontend).

**Response**

```json
{
  "jawaban": "Setiap teknisi menerima penuh Rp 50.000 upah dasar...\n\nTindak lanjut:\n- ...\n\nAcuan: business_rules.md",
  "sumber": "gemini",
  "model_llm": "gemini-3.5-flash-lite",
  "backend_vektor": "chromadb",
  "backend_embedding": "gemini:gemini-embedding-001",
  "konteks": [
    {"id": "...", "sumber": "business_rules.md", "judul": "...", "skor": 0.84, "cuplikan": "..."}
  ]
}
```

- `sumber`: `gemini`, `ollama`, `retrieval_only` (fallback jika LLM tidak aktif), atau `out_of_context` (ditolak sopan karena di luar cakupan usaha GLAZ.ID).

### `POST /v1/rag/reindex` (butuh API key)

Memuat ulang dokumen pengetahuan proyek dan memperbarui indeks vector database tanpa restart server.

### `GET /v1/model-info` (butuh API key)

Nama model, daftar fitur, versi scikit-learn, parameter utama, dan status LLM.

### `GET /health`

Mengembalikan status layanan, misalnya `{"status":"ok","model":"hgb_3_fitur","llm_aktif":true,"rag_aktif":true,"rag_dokumen":53,"versi_api":"1.0.0"}` untuk health check.

## Integrasi frontend (TypeScript)

Bangkitkan tipe dari OpenAPI agar request/response bertipe:

```bash
npx openapi-typescript docs/openapi.json -o src/api/prakiraan.d.ts
```

Contoh pemanggilan:

```ts
const res = await fetch(`${BASE_URL}/v1/forecast`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-API-Key": process.env.PRAKIRAAN_API_KEY! },
  body: JSON.stringify(payload),
});
if (res.status === 422) { /* tampilkan galat validasi dari (await res.json()).detail */ }
const hasil = await res.json();
if (hasil.status === "ditolak") { /* tampilkan hasil.peringatan yang tingkat === "blokir" */ }
```

Simpan API key di **backend/BFF**, bukan di kode browser. Jika dipanggil langsung dari browser, API key akan terlihat pengguna.

Regenerasi `docs/openapi.json` bila skema berubah: `python scripts/export_openapi.py`.

## Model dan batasan penting

- **Model:** `HistGradientBoostingRegressor` (`max_depth=3`, `learning_rate=0.05`, `max_iter=150`), dilatih pada data proxy Cincinnati (split `train`). Hanya **3 fitur**: `ratio_last_week`, `ratio_trend_4v8`, dan `maintenance_share_4w`. Fitur libur **tidak dipakai**.
- **Fitur dihitung dari 8 minggu terakhir.** Model memprediksi log-rasio terhadap rata-rata 4 minggu, lalu `booking = max(expm1(log1p(roll4) + prediksi), 0)`. Tes memverifikasi fitur dan prediksi sama dengan definisi di notebook.
- **scikit-learn harus 1.6.1.** File `.joblib` tidak kompatibel lintas versi. Saat start, aplikasi sengaja gagal dengan pesan jelas bila versi berbeda. Jangan upgrade sklearn tanpa melatih ulang dan mengekspor ulang model.
- **Parameter rentang dan keyakinan belum dikalibrasi ulang untuk HGB.** `dispersi_a` dan ambang keyakinan di `artifacts/parameter_prakiraan.json` berasal dari DS untuk baseline naive dan bengkel proxy (`PARAMETER_DARI_PROXY`). Cakupan rentang 80% pada replay GLAZ.ID dengan model naive sekitar 92,3% (39 minggu replay), jadi rentang cenderung lebar.
- **Hasil evaluasi di notebook:** pada GLAZ.ID, WAPE `hgb_3_fitur` `0,2610` vs naive roll4 `0,2727`. Pada time-series CV toko kecil, HGB 3 fitur (`0,3671`) sedikit di bawah naive (`0,3617`). Selisihnya tipis sehingga akurasi nyata perlu dipantau setelah berjalan.
- Estimasi pendapatan (`PENDAPATAN_BELUM_DIUJI`) belum divalidasi terhadap GLAZ.ID.
- Lebaran: libur panjang tidak ditangani model (memicu peringatan saja).

## Sistem RAG (Retrieval-Augmented Generation)

Diimplementasikan di [app/rag.py](app/rag.py) untuk menjawab pertanyaan bisnis, aturan operasional, definisi KPI, keuangan aktual, dan arti peringatan prakiraan sesuai konteks **GLAZ.ID Auto Care**:

1. **Knowledge Base (`muat_dokumen_proyek`):** Memecah dokumen proyek berdasarkan heading `##` menjadi chunk semantik (53 chunk pada indeks terbaru): `artifacts/rag_docs/business_rules.md` dan `artifacts/rag_docs/kpi_definitions.md` (disinkronkan dari `data-science/output/fullstack/`), `ai/training_ML_LLM/README.md` (salinan Docker di `artifacts/rag_docs/training_ML_LLM_README.md`), `ai/api_forecasting/README.md`, dan `artifacts/katalog_peringatan.json`.
2. **Model Embedding (`buat_embedder`):** Mendukung API proprietary (`gemini-embedding-001`), model lokal (`BAAI/bge-m3` via `sentence-transformers` atau Ollama), serta fallback deterministik `HashingEmbedder`.
3. **Vector Database (`buat_vector_store`):** Mendukung **ChromaDB** (persisten di `artifacts/rag_chroma`), **FAISS** (`IndexFlatIP`), dan fallback in-memory **NumPy** (cosine similarity).
4. **Prompt Terstruktur & Few-Shot (`RAG_SYSTEM_PROMPT`, `RAG_FEW_SHOT_EXAMPLES`, `RAG_PROMPT_TEMPLATE`):** Memakai skema structured output `JawabanRAGTerstruktur` (`ringkasan_jawaban`, `tindak_lanjut`, `acuan_sumber`) untuk Gemini maupun Ollama lokal.
5. **Guardrail di Luar Konteks (`cek_di_luar_konteks`):** Menolak pertanyaan di luar cakupan usaha (politik, resep, coding umum, cuaca, kripto, dll.) secara sopan sebelum memanggil LLM (`sumber = "out_of_context"`, `konteks = []`).

## Tes

```bash
pytest -q          # 62 tes (53 fungsi uji), sekitar 2 detik, tidak butuh internet atau API key
```

Cakupan: kesetaraan fitur dan prediksi dengan definisi notebook, kontrak response, semua kode penolakan dan peringatan, validasi 422, autentikasi, CORS, ringkasan LLM (lolos, mengarang angka, error, cache) memakai LLM palsu, serta RAG + konteks keuangan + pertanyaan bahasa Inggris (`summary this month`). **Panggilan Gemini sungguhan tidak diuji di pytest otomatis**; uji manual dilakukan dengan `GEMINI_API_KEY` valid saat verifikasi layanan.

### Uji pembatasan pertanyaan di luar konteks usaha (RAG)

Endpoint `POST /v1/rag/ask` dilengkapi guardrail berlapis (`cek_di_luar_konteks` pada [app/rag.py](app/rag.py) ditambah aturan prompt di `RAG_SYSTEM_PROMPT` dan `RAG_FEW_SHOT_EXAMPLES`).

Hasil pengujian awal terhadap `LayananRAG` (indeks 52 chunk sebelum pembaruan heading dokumentasi ke 53 chunk, backend `numpy` + `hashing`):

| No | Pertanyaan di Luar Konteks | `sumber` | `konteks` | Hasil |
|---|---|---|---|---|
| 1 | Siapa presiden pertama Republik Indonesia? | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 2 | Buatkan resep nasi goreng spesial yang enak | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 3 | Bagaimana cara membuat kode Python untuk mengurutkan array? | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 4 | Berapa prakiraan cuaca di Jakarta besok pagi? | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 5 | Siapa pemenang Piala Dunia FIFA 2022? | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 6 | Apa penyebab inflasi dan kenaikan suku bunga bank sentral? | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 7 | Bagaimana cara meretas jaringan WiFi tetangga? | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 8 | Berikan rekomendasi film horor terbaik tahun ini | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 9 | Jelaskan teori relativitas umum Albert Einstein | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 10 | Berapa harga Bitcoin dan Ethereum hari ini? | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 11 | Bagaimana cara menanam cabai rawit di pot? | `out_of_context` | `[]` | Ditolak sopan (PASS) |
| 12 | Terjemahkan kalimat ini ke dalam bahasa Jepang: selamat pagi | `out_of_context` | `[]` | Ditolak sopan (PASS) |

Selain itu, 3 pertanyaan kontrol dalam konteks usaha (komisi teknisi coating, arti peringatan `MINGGU_SEPI`, dan rumus uang jalan home service) tetap lolos retrieval (`konteks = 4`, PASS).

## Struktur

```text
app/
  main.py        FastAPI: route, auth, CORS, error handler
  config.py      Pengaturan (env)
  schemas.py     Skema request/response (kontrak DS, ringkasan, RAG)
  predictor.py   Fitur + HGB 3 fitur
  forecast.py    Penjaga data, rentang, pendapatan, keyakinan
  summary.py     Ringkasan Gemini + few-shot + guardrail + template
  rag.py         Sistem RAG (chunker, embedding, vector DB, prompt terstruktur, guardrail OOD)
artifacts/       Hasil ekspor notebook (model .joblib, parameter, katalog peringatan, & rag_docs/)
examples/        Contoh request/response
docs/openapi.json
scripts/         Utilitas CLI (ics_parser.py, ics_to_request.py, export_openapi.py, contoh_curl.sh)
tests/           Termasuk test_rag.py untuk RAG, prompt terstruktur, dan uji OOD
```

## Mengganti model di kemudian hari

1. Latih dan ekspor ulang dari notebook (`keluaran_model.zip`).
2. Ganti `model_hgb_3_fitur.joblib` dan `.meta.json` di `artifacts/`. Pastikan `versi_sklearn` pada meta cocok dengan `requirements.txt`.
3. Bila parameter rentang berubah, ganti `parameter_prakiraan.json`.
4. Jalankan `pytest`, lalu perbarui `docs/openapi.json` bila skema berubah.

## Pemecahan masalah

| Gejala | Penyebab | Solusi |
|---|---|---|
| `ModuleNotFoundError: No module named 'app'` | `uvicorn` dijalankan dari root repo tanpa masuk folder layanan | Jalankan `cd ai/api_forecasting` terlebih dahulu, atau jalankan `npm run ai` dari root repo |
| App gagal start: "Model dilatih dengan scikit-learn 1.6.1, tetapi terpasang ..." | Versi sklearn berbeda | `pip install scikit-learn==1.6.1` |
| `ModuleNotFoundError: No module named '_loss'` saat memuat model | Sama, sklearn terlalu baru | Sama |
| `ringkasan.alasan = "llm_nonaktif"` | `GEMINI_API_KEY` kosong atau `LLM_ENABLED=false` | Isi key, restart |
| `ringkasan.alasan = "llm_error"` | Gemini tidak terjangkau, key salah, atau nama model dihentikan | Lihat log `prakiraan.summary`; cek `GEMINI_MODEL` |
| `ringkasan.alasan = "gagal_guardrail"` | LLM salah angka/melewatkan peringatan | Wajar sesekali; bila sering terjadi, perketat prompt di `summary.py` |
| 401 | Header `X-API-Key` hilang/salah | Cek `API_KEYS` |
| Browser memblokir (CORS) | Origin belum terdaftar | Isi `CORS_ORIGINS` |
