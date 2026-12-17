# LinguaGraph v1.0 · backend penelitian mandiri

Mulai dari [laporan eksperimen](experiments/linguagraph-v1-001/REPORT.md), [hasil per model](experiments/linguagraph-v1-001/analysis/benchmark.csv), [progres dan batas verifikasi](docs/PROGRESS.md) serta [referensi](docs/RESEARCH_GAP.md). Semua tahap penelitian berjalan lokal di CPU tanpa frontend, API, kunci akses atau GPU.

## Menjalankan di Windows

Buka PowerShell di direktori ini. Untuk salinan baru, siapkan lingkungan kosong dengan Python 3.12 x64. Eksperimen memakai 3.12.4, Gensim 4.3.3 dan SciPy 1.12.0. Jika launcher py tidak tersedia, gunakan path interpreter Python 3.12 untuk perintah pertama. Instalasi memerlukan akses indeks paket atau wheel lokal. Abaikan blok instalasi jika .venv sudah disiapkan di mesin ini.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r requirements.lock
.\.venv\Scripts\python.exe -m pip check
```

```powershell
.\.venv\Scripts\python.exe -B tools\verify_baseline.py
.\.venv\Scripts\python.exe run.py
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

- Verifikator pertama membaca **hanya** snapshot historis `devika-legacy-38-concepts`. Nilai false untuk training dan Newick yang hilang pada jalur asli tetap benar bagi arsip tersebut.
- CLI mencocokkan SHA-256 aset, identitas ASJP, Newick kandidat, metadata dan pip freeze. Pada salinan lengkap, tujuh pesan `cached` berarti berkas tahap dan modul cocok. Tidak ada pelatihan ulang. Tes integrasi memerlukan output sampai export. Tes unit memakai contoh kecil.
- Untuk eksperimen baru, salin folder backend tanpa .venv, .mplcache, __pycache__ dan experiments. Pertahankan **byte asli** semua aset dan kode, lalu pilih experiment_id baru di [config.json](config.json). Instal seperti di atas. Jalankan satu proses per ID. Gunakan `run.py --through graph` untuk berhenti setelah graf atau `run.py` untuk seluruh tahap. Perintah kedua melanjutkan pekerjaan yang sesuai. Ganti ID jika mengubah masukan, konfigurasi atau kode. Hindari konversi otomatis CRLF/LF.
- `experiments/<id>/` menyimpan config, environment, provenance, checkpoints, hash modul per tahap, durasi dan puncak memori proses bila tersedia. Durasi tahap yang dilanjutkan hanya mencakup eksekusi yang selesai. Jangan mengedit cache. Perbedaan BLAS, CPU dan versi interpreter dapat memengaruhi hasil. Periksa metrik dan partisi, jangan mengasumsikan hash hasil lintas mesin pasti sama.

## Jalur riset

| Tahap CLI | Masukan, modul dan keluaran |
|---|---|
| legacy | src/legacy.py memakai sel terpilih Devika, konfigurasi historis tersendiri dan kandidat 5.4. Hasil rekonstruksi serta delta ditulis di legacy/. |
| data | src/data.py dan newick.py memeriksa CLDF, konsep, seleksi, token dan ID bentuk. metadata.json menyimpan referensi terpisah dari grid. |
| distance | src/distance.py menyimpan matriks NPZ, pembanding independen dan sensitivitas. |
| graph | src/graph.py menyaring topologi dan menyimpan bobot, edge dan mask. |
| learn | features.py, baselines.py, neural.py dan learn.py menghasilkan fitur, split, checkpoint, riwayat neural, embedding train dan full, diagnostik dan link.csv. |
| analysis | clustering.py dan anomaly.py digunakan oleh analysis.py. Prediksi dibekukan sebelum evaluasi eksternal. |
| export | export.py, evidence.py dan figures.py menyusun serta memeriksa kontrak JSON, bukti kata dan tiga gambar. |

Notebook asli, original/, reports/, hasil_topik5/ dan input yang dilindungi tidak boleh ditimpa. **Jangan Run All** karena ada penulisan ke jalur lama dan sel Colab. Rekonstruksi di legacy/ tidak memasok label untuk model baru. Laporan dan [workbook](experiments/linguagraph-v1-001/results.xlsx) mendampingi ID ini. Workbook statis opsional dapat dibuat untuk ID baru melalui `node tools/workbook.mjs` dari direktori ini jika runtime menyediakan @oai/artifact-tool. Runtime tersebut tidak diperlukan untuk menjalankan pipeline atau membaca workbook.

## Kontrak frontend statis

Baca [manifest](experiments/linguagraph-v1-001/export/manifest.json) dan [JSON Schema](experiments/linguagraph-v1-001/export/schema.json). Hanya konsumsi schema_version 2, periksa ID, status, batasan dan SHA-256 setiap resource relatif terhadap manifest. Validasi tiap resource dengan definisi senama di $defs. Muat pairs, forms dan evidence sesuai kebutuhan.

- Node diindeks dari 0. Edge sekali per pasangan. Pada i < j, posisi pairs adalah `i*(2*n-i-1)/2 + j-i-1`. Diagonal 0 implisit. Jarak null berarti data tidak memadai. Pasangan tanpa edge masih dapat memiliki jarak terukur.
- Gabungkan predictions lewat run dan index. Cluster ID lokal pada satu run. UPGMA tidak memiliki skor pencilan. Peringkat 1 paling tinggi per detektor. Jalur klasifikasi untuk konteks eksternal.
- Urutan forms.grid mengikuti nodes dan forms.mapping. Cocokkan ID bentuk di evidence, kemudian Source dengan [bibliografi CLDF](data/asjp/v21-reference/sources.bib). Source kosong tetap kosong. Bukti rinci meliputi gabungan kandidat GraphSAGE utama. Manifest memuat seluruh run analisis dan daftar pembanding metrik.
- Jangan menimpa baseline.json skema 1. tools/export_preview.py hanya untuk snapshot historis. Integrasi antarmuka v2 dan publikasi terpisah dari pekerjaan ini.
