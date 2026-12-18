# LinguaGraph — Project Beyond Connections

**Backend Penelitian v1.0 (`linguagraph-v1-001`) · Frontend Interaktif 3D v2.2 (*Human Intelligence Experience*)**

> **Demo Web Publik (GitHub Pages):** https://cornelish09.github.io/linguagraph/

LinguaGraph adalah proyek riset *Data Science* dan *Machine Learning pada Graf* yang meneliti kemiripan leksikal, struktur pengelompokan (*clustering*), dan kandidat pencilan (*anomaly detection*) tanpa label pada **445 varietas bahasa Austronesia** di kawasan Nusantara dan sekitarnya menggunakan data terbuka **ASJP v21** (**40 konsep dasar**, **1.623 edge berbobot**).

---

> [!IMPORTANT]
> **Panduan Cepat Navigasi — Jangan Keliru Membuka Notebook Historis!**
>
> - **Penelitian terbaru (dengan Spatial GNN / GraphSAGE)** berada di **`backend/src/`** dan **`backend/experiments/linguagraph-v1-001/`**.
> - Notebook [`backend/Topik5_Graph_Embedding_plus_Analisis_Kata.ipynb`](backend/Topik5_Graph_Embedding_plus_Analisis_Kata.ipynb) adalah **arsip penelitian historis awal milik Devika** (`38` konsep, `453` varietas, hanya `Node2Vec`, `GraRep`, dan `SDNE` — **belum memuat GraphSAGE**).
> - Arsip Devika dipertahankan **read-only** sebagai baseline pembanding dan bukti asal-usul riset. **Jangan menjalankan *Run All*** pada notebook tersebut karena menulis ke jalur lama.

---

## Navigasi Cepat Penelitian Terbaru (`linguagraph-v1-001`)

| Tujuan | Lokasi / Tautan Langsung |
| --- | --- |
| **Laporan hasil lengkap** | [`backend/experiments/linguagraph-v1-001/REPORT.md`](backend/experiments/linguagraph-v1-001/REPORT.md) |
| **Implementasi Spatial GNN (GraphSAGE Mean)** | [`backend/src/neural.py`](backend/src/neural.py) |
| **Pipeline pelatihan, split & model pembanding** | [`backend/src/learn.py`](backend/src/learn.py) |
| **Riwayat pelatihan GraphSAGE (3 seed)** | [`Seed 0`](backend/experiments/linguagraph-v1-001/learn/main/GraphSAGE-0/train/history.json) · [`Seed 1`](backend/experiments/linguagraph-v1-001/learn/main/GraphSAGE-1/train/history.json) · [`Seed 2`](backend/experiments/linguagraph-v1-001/learn/main/GraphSAGE-2/train/history.json) |
| **Tabel benchmark seluruh model** | [`backend/experiments/linguagraph-v1-001/analysis/benchmark.csv`](backend/experiments/linguagraph-v1-001/analysis/benchmark.csv) |
| **Kontrak data statis frontend (schema v2)** | [`manifest.json`](backend/experiments/linguagraph-v1-001/export/manifest.json) · [`schema.json`](backend/experiments/linguagraph-v1-001/export/schema.json) |
| **Platform web interaktif (Frontend v2.2)** | [`frontend/README.md`](frontend/README.md) · [`frontend/PROGRESS.md`](frontend/PROGRESS.md) |
| **Status audit, progres & dasar ilmiah backend** | [`backend/README.md`](backend/README.md) · [`backend/docs/PROGRESS.md`](backend/docs/PROGRESS.md) · [`backend/docs/RESEARCH_GAP.md`](backend/docs/RESEARCH_GAP.md) |

---

## Pemisahan Penelitian Historis Devika vs. Penelitian Terbaru

Monorepo ini sengaja memisahkan arsip historis dan eksperimen terbaru secara ketat agar setiap peningkatan metode dapat diaudit secara transparan:

| Aspek | Arsip Historis Devika (`devika-legacy-38-concepts`) | Penelitian Terbaru LinguaGraph v1.0 (`linguagraph-v1-001`) |
| --- | --- | --- |
| **Lokasi utama** | [`Topik5_Graph_Embedding_plus_Analisis_Kata.ipynb`](backend/Topik5_Graph_Embedding_plus_Analisis_Kata.ipynb), [`backend/original/`](backend/original/sha256_manifest.json), [`backend/hasil_topik5/`](backend/hasil_topik5/) | [`backend/src/`](backend/src/), [`backend/run.py`](backend/run.py), [`backend/experiments/linguagraph-v1-001/`](backend/experiments/linguagraph-v1-001/) |
| **Data & konsep** | 453 varietas, 38 konsep, 5.115 edge (`union k = 15`), aproksimasi penyebut LDND | 445 varietas, 40 konsep tervalidasi Concepticon, 1.623 edge (`union k = 5`), LDND eksak & valid-pair mask |
| **Model representasi** | `Node2Vec`, `GraRep`, `SDNE` (bukan Spatial GNN) | **Spatial GNN (`GraphSAGE Mean`)** + pembanding `FeatureOnly`, `FixedMean`, `Lexical`, `Node2Vec`, `GraRep`, `SDNE`, `UPGMA`, `Common Neighbors`, `Adamic-Adar` |
| **Deteksi pencilan** | Margin centroid berbasis referensi | Unsupervised `LOF` & `Isolation Forest` terpisah dari analisis selisih referensi (`reference_only`) |
| **Rekonstruksi audit** | Selisih rekonstruksi dicatat terpisah di [`legacy/reconstruction.json`](backend/experiments/linguagraph-v1-001/legacy/reconstruction.json) | Provenance, konfigurasi, seed, dan hash SHA-256 dicatat di [`config.json`](backend/experiments/linguagraph-v1-001/config.json) & [`provenance.json`](backend/experiments/linguagraph-v1-001/provenance.json) |
| **Status berkas** | Read-only (22 aset asli dilindungi di [`sha256_manifest.json`](backend/original/sha256_manifest.json)) | Sumber kebenaran (*single source of truth*) untuk seluruh laporan dan antarmuka web |

---

## Spatial GNN Utama: GraphSAGE Mean & Ringkasan Temuan

Implementasi Spatial GNN utama berada di [`backend/src/neural.py`](backend/src/neural.py) dan dijalankan melalui [`backend/src/learn.py`](backend/src/learn.py):

- **Arsitektur**: GraphSAGE satu lapisan berbasis agregasi rata-rata tetangga tanpa bobot (*unweighted mean*) atas fitur unigram/bigram token leksikal berproyeksi SVD 128D → embedding 64D ternormalisasi $L_2$:
  $$h_v = \tanh(x_v W_s + \bar{m}_{\mathcal{N}(v)} W_n + b), \qquad z_v = \frac{h_v}{\|h_v\|_2}$$
- **Pelatihan tanpa label (*label-free*)**: Optimasi *Binary Cross-Entropy* pada pasangan edge dan non-edge valid (Adam `lr = 0.006`, regularisasi $L_2$, *early stopping* berbasis validasi yang memilih epoch `12 / 11 / 9` untuk seed `0 / 1 / 2` — lihat [`history.json` Seed 0](backend/experiments/linguagraph-v1-001/learn/main/GraphSAGE-0/train/history.json), [`Seed 1`](backend/experiments/linguagraph-v1-001/learn/main/GraphSAGE-1/train/history.json), [`Seed 2`](backend/experiments/linguagraph-v1-001/learn/main/GraphSAGE-2/train/history.json)). Label Glottolog, geografi, dan ID node **tidak pernah masuk** ke fitur maupun pelatihan.
- **Ringkasan hasil jujur ([`benchmark.csv`](backend/experiments/linguagraph-v1-001/analysis/benchmark.csv) & [`REPORT.md`](backend/experiments/linguagraph-v1-001/REPORT.md))**:
  - **GraphSAGE** mencapai `AUC = 0,9581 ± 0,0062`, `AP = 0,9602`, `ARI d3 = 0,3951`, dan `NMI d3 = 0,7707` — meningkat jelas dibanding kontrol terlatih tanpa pesan tetangga (**FeatureOnly**: `AUC = 0,9490`, `ARI d3 = 0,1614`).
  - **Tidak ada satu model yang unggul di seluruh ukuran**: **FixedMean** mencatat `AUC` (`0,9665`) dan `AP` (`0,9644`) tertinggi; **GraRep** mencatat `Silhouette` (`0,5856`), `ARI d3` (`0,5056`), dan stabilitas antar-seed (`0,9951`) tertinggi.
  - **Keterbatasan yang dipertahankan secara transparan**: Pada uji generalisasi 8 konsep yang disisihkan (*held-out*), korelasi jarak kosinus GraphSAGE (`ρ = 0,118`) lebih rendah daripada LDND langsung (`ρ = 0,586`). Pada deteksi pencilan tanpa ground truth, **LOF** (`ρ antar-seed = 0,693`) lebih stabil daripada **Isolation Forest** (`ρ = 0,210`). Jarak LDND dapat melebihi `1` dan bukan persentase kemiripan; hasil klaster/pencilan tidak menetapkan kekerabatan genealogis atau kesalahan suatu bahasa.

---

## Arsitektur Monorepo

```text
LinguaGraph/
├── backend/                  # Pipeline riset Python mandiri v1.0 (read-only)
│   ├── src/                  # Modul ilmiah: data, distance, graph, features, neural, learn, analysis, export
│   ├── experiments/          # Hasil eksperimen linguagraph-v1-001 (REPORT.md, benchmark, history, export)
│   ├── data/                 # Data terbuka ASJP v21 dan Glottolog 5.4
│   ├── original/             # Arsip asli Devika + manifest SHA-256 (dilindungi)
│   ├── docs/                 # PROGRESS.md, RESEARCH_GAP.md, BASELINE_CHECK.json
│   └── run.py                # CLI reprodusibilitas eksperimen
├── frontend/                 # Platform web interaktif 3D React + Vite + Three.js/GLSL (v2.2)
│   ├── src/                  # Discover (8 bab), Explore (12 modul), Insight Engine, Glossary, WebGL engine
│   ├── public/               # Artefak statis tervalidasi SHA-256 (linguagraph-v1-001) & tekstur globe
│   ├── tests/                # 22 unit/insight tests & suite regresi browser Playwright
│   ├── qa/                   # Bukti QA v2.0, v2.1, v2.2 & protokol usability (USABILITY_PROTOCOL.md)
│   └── README.md             # Panduan lengkap pengembangan, QA, dan build frontend
├── AGENTS.md                 # Aturan kerja & integritas ilmiah repositori
└── README.md                 # Dokumen ini
```

---

## Ringkasan Frontend v2.2 (*Human Intelligence Experience*)

Frontend v2.2 menyajikan artefak backend v1.0 secara statis tanpa server Python, API eksternal, maupun pelatihan palsu:

- **Discover (8 bab imersif 3D)**: Globe Nusantara berbasis WebGL/GLSL, perbandingan simbol kosakata ASJPcode, pembentukan graf kNN, animasi *Neural Pulse* Spatial GNN, proyeksi embedding, klaster, dan kandidat pencilan.
- **Explore (12 modul riset)**: Ringkasan, Penjelajah Varietas, Graf 3D Interaktif, Atlas Linguistik, Laboratorium Kosakata, Lab kNN (Web Worker), Studio Spatial GNN (simulasi 7 tahap + eksperimen counterfactual `α/β`), Embedding Explorer, Clustering Intelligence, Anomaly Observatory, Scientific Benchmark, dan Metodologi.
- **Mode Panduan & Mode Riset**: Perpindahan instan di header tanpa reload halaman dan tanpa kehilangan state, dilengkapi **Scientific Insight Engine** deterministik ([`frontend/src/insights.mjs`](frontend/src/insights.mjs)), **Glosarium Ilmiah Bersama** ([`frontend/src/glossary.mjs`](frontend/src/glossary.mjs)), alur eksplorasi 8 langkah opsional, 5 mode kualitas (`Ultra`, `High`, `Balanced`, `Low`, `2D`), serta protokol uji pemahaman pengguna ([`USABILITY_PROTOCOL.md`](frontend/qa/v2.2/USABILITY_PROTOCOL.md)).

---

## Panduan Menjalankan

### 1. Menjalankan Frontend (Web Interaktif v2.2)

Membutuhkan **Node.js 24** dan **npm 11** (atau versi LTS modern yang kompatibel):

```powershell
cd frontend
npm ci
npm run dev -- --host 127.0.0.1
```

Buka `http://127.0.0.1:5173/` di browser. Untuk menjalankan pengujian otomatis dan build produksi:

```powershell
cd frontend
npm test
npm run build
npm run preview -- --host 127.0.0.1
```

Detail lengkap QA browser, perekaman walkthrough, dan kualitas grafis tersedia di [`frontend/README.md`](frontend/README.md).

### 2. Menjalankan Backend (Pipeline Riset Python v1.0)

Membutuhkan **Python 3.12 x64** (berjalan lokal di CPU tanpa GPU):

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r requirements.lock
.\.venv\Scripts\python.exe -m pip check
```

Verifikasi snapshot historis, jalankan pipeline ter-cache, dan jalankan unit/integration tests:

```powershell
.\.venv\Scripts\python.exe -B tools\verify_baseline.py
.\.venv\Scripts\python.exe run.py
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

> Catatan: Pada salinan artefak lengkap, `run.py` akan memverifikasi hash dan melaporkan `cached` tanpa melatih ulang. Untuk eksperimen baru, gunakan `experiment_id` baru di [`backend/config.json`](backend/config.json) agar hasil `linguagraph-v1-001` dan arsip Devika tetap utuh. Panduan lengkap tersedia di [`backend/README.md`](backend/README.md).

---

## Data Sources, Citations, and Provenance

### 1. ASJP Database v21 (Sumber Daftar Kosakata)
- **Website**: https://asjp.clld.org/
- **Arsip Zenodo**: https://zenodo.org/records/16736409
- **Sitasi**: Wichmann, S., Holman, E. W., Brown, C. H., Dryer, M. S., & Ran, Q. (2025). *The ASJP Database (version 21)*. Zenodo. https://doi.org/10.5281/zenodo.16736409
- **Lisensi**: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

### 2. Glottolog 5.4 (Sumber Eksperimen Terbaru `linguagraph-v1-001`)
- **Arsip Zenodo**: https://zenodo.org/records/24104033
- **Sitasi**: Hammarström, H., Forkel, R., Haspelmath, M., & Bank, S. *Glottolog 5.4*. Max Planck Institute for Evolutionary Anthropology / Zenodo. https://zenodo.org/records/24104033
- **Lisensi**: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Penggunaan**: Digunakan sesuai provenance eksperimen terbaru (`linguagraph-v1-001`) untuk seleksi kohort Austronesia (`aust1307`) dan evaluasi eksternal pasca-pelatihan (tidak pernah digunakan dalam pelatihan embedding, clustering, maupun deteksi pencilan).

### 3. Glottolog 5.3 (Referensi Historis — Belum Terverifikasi Identitas File Aslinya)
- **Website**: https://glottolog.org/
- **Arsip Zenodo**: https://zenodo.org/records/18840967
- **Status Provenance**: Dicatat sebagai referensi historis versi Glottolog yang diinformasikan oleh Devika untuk notebook awal. Identitas berkas pohon Newick asli yang digunakan pada sesi historis tersebut belum terverifikasi bit-per-bit; rekonstruksi historis di `backend/experiments/linguagraph-v1-001/legacy/` menggunakan kandidat pohon yang tercatat di provenance.

### 4. Peta Relief & Garis Pantai (Visualisasi Globe 3D)
- **Natural Earth** (10m Shaded Relief & garis pantai `world-atlas`, domain publik): https://www.naturalearthdata.com/about/terms-of-use/
- Lisensi pustaka frontend pihak ketiga dicatat di [`frontend/public/THIRD_PARTY.txt`](frontend/public/THIRD_PARTY.txt).

### 5. Referensi Metodologi Utama
- Wichmann, S., Holman, E. W., Bakker, D., & Brown, C. H. (2010). *Evaluating linguistic distance measures*. Physica A, 389(17), 3632–3639. https://doi.org/10.1016/j.physa.2010.05.011
- Hamilton, W. L., Ying, R., & Leskovec, J. (2017). *Inductive Representation Learning on Large Graphs (GraphSAGE)*. NeurIPS. https://arxiv.org/abs/1706.02216
- Breunig, M. M., Kriegel, H.-P., Ng, R. T., & Sander, J. (2000). *LOF: Identifying Density-Based Local Outliers*. SIGMOD. https://doi.org/10.1145/335191.335388
- Liu, F. T., Ting, K. M., & Zhou, Z.-H. (2008). *Isolation Forest*. ICDM. https://doi.org/10.1109/ICDM.2008.17
- Nasution, A. H., & Murakami, Y. — *Pengelompokan bahasa Indonesia berbasis kemiripan leksikal*: https://repository.uir.ac.id/21150/1/J8.pdf

---

## Attribution & Research Contributions

- **Kontribusi Penelitian Awal / Baseline Historis (Devika)**: Menyusun eksplorasi awal pada notebook [`Topik5_Graph_Embedding_plus_Analisis_Kata.ipynb`](backend/Topik5_Graph_Embedding_plus_Analisis_Kata.ipynb) beserta dataset/hasil baseline 38 konsep (`Node2Vec`, `GraRep`, `SDNE`). Seluruh 22 aset asli dipertahankan utuh di [`backend/original/`](backend/original/sha256_manifest.json) sebagai titik awal dan pembanding historis.
- **Peneliti & Pengelola Dataset Terbuka**: Apresiasi penuh kepada tim peneliti **ASJP** (Wichmann dkk.), **Glottolog** (Hammarström dkk.), serta **Natural Earth** yang menyediakan data terbuka berlisensi CC BY 4.0 / domain publik sehingga riset ini dapat direproduksi secara terbuka.
- **Kontribusi Pengembangan Kelompok (LinguaGraph v1.0 & Frontend v2.2)**:
  - Merancang ulang pipeline eksperimen Python mandiri dan reprodusibel (`linguagraph-v1-001`) dengan validasi 40 konsep Concepticon, perhitungan LDND eksak, seleksi topologi graf kNN terukur, serta pemisahan ketat antara data latih tanpa label dan evaluasi eksternal.
  - Mengimplementasikan **Spatial GNN (`GraphSAGE Mean`)** pada [`backend/src/neural.py`](backend/src/neural.py) dan protokol benchmark komparatif lintas 10 metode, deteksi pencilan tanpa label (`LOF` & `Isolation Forest`), analisis stabilitas/sensitivitas, serta uji generalisasi konsep tertahan.
  - Membangun kontrak data statis tervalidasi SHA-256 (schema v2) dan platform eksplorasi web 3D interaktif (**Frontend v2.2**) dengan **Mode Panduan & Mode Riset**, **Scientific Insight Engine** deterministik, glosarium ilmiah, simulasi interaktif 7 tahap Spatial GNN, serta suite pengujian otomatis dan dokumentasi terbuka.
