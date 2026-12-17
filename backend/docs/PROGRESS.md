# Progress log
## 2026-12-17 — foundation
- Original notebook, archives, input CSVs, spreadsheets, results and visuals preserved.
- Baseline integrity and counts validated via tools/verify_baseline.py. Full model training not reproduced. Newick file missing.
- Minimal static frontend exported from existing nodes/edges; data logic tests passed. Browser end-to-end and deploy not executed.
- Initial prior-art scan identifies 2019 Indonesian lexical clustering + interactive graph as direct comparator; candidate research gap documented, not final novelty claim.
- Next: M1 provenance/reproduction, M2 mapping 40 concepts; get original Glottolog version and confirm academic title with team.

## 2026-12-17 — v1.0, checkpoint A
Persetujuan mencakup A–J lokal, tanpa publikasi. Kandidat rekonstruksi Glottolog 5.4 berada di data/glottolog/5.4, SHA-256 c790f06e107a1283c3d398bfe653512e013351fbcb052a095e681b29b44a7ae9. Identitas Newick historis tetap belum diketahui. ASJP v21 sesuai setelah normalisasi LF di memori. Protokol config.json dibekukan sebelum evaluasi eksternal baru. Jalur legacy terisolasi, fungsi Devika disalin dari sel terpilih tanpa Run All.

### Checkpoint A–D
- Import Gensim 4.3.3 + SciPy 1.12.0 berfungsi dalam Python 3.12.4 terisolasi. pip check bersih. Rekonstruksi 453 node dan 5.115 edge identik sebagai himpunan, 44 kandidat vs 43 historis. Satu negatif historis hasil rekonstruksi tidak valid. Impor math diperbaiki sebelum training SDNE. Waktu enam fit penuh Node2Vec/GraRep legacy hilang setelah restart, embedding dipakai kembali.
- Kontrak menangkap kesalahan salin Concepticon ID untuk tongue dan fire sebelum tahap B, dikoreksi ke 1205 dan 221. Mapping sekarang cocok 40/40. Cohort 445 (8 masuk, 16 keluar), 98.754 pasangan valid, 409 LDND di atas satu. Enam tes jarak dan pembanding DP per variasi lolos. Gate minimum 30 tetangga hanya berlaku untuk input graf. Evaluasi delapan konsep yang disisihkan hanya pada pasangan valid (94.982), dua varietas tanpa pasangan.
- 24 konfigurasi dinilai. Union k=5 dipilih tanpa label, satu komponen tanpa jembatan, 1.623 edge. Uji permutasi, split, determinisme walk, embedding mini, fitur dan diferensiasi melalui dua lapisan lolos.

### Checkpoint E–H · 17 Desember 2026

- CPU, tiga seed utama berpasangan dengan tiga split. Node2Vec, GraRep, SDNE, FeatureOnly dan GraphSAGE dilatih untuk graf latih serta graf penuh. Kontrol deterministik memakai satu partisi penuh. Lima gangguan terarah pada GraphSAGE seed 0. Periksa [laporan](../experiments/linguagraph-v1-001/REPORT.md) untuk parameter, populasi, metrik, definisi dan keterbatasan.
- Kriteria pemilihan berupa topologi tanpa label, loss validasi dan silhouette internal. Identitas dan taksonomi tidak masuk kanal fitur. Hash prediksi dibuat sebelum pembacaan label evaluasi. Hanya seleksi cohort, pemeriksaan konsistensi data dan evaluasi eksternal yang memerlukan klasifikasi dalam jalur baru.
- GraphSAGE mencapai AUC 0,9581, ARI d3 0,3951 dan ARI antar-seed 0,7214. Agregasi tetap memiliki AUC tertinggi. GraRep paling stabil di antara model berulang. Pengujian konsep 32/8 eksploratif menghasilkan ρ 0,1176 untuk GraphSAGE dan 0,5856 untuk LDND langsung.
- Pencilan dinilai terpisah pada setiap embedding. Ada 97 kartu bukti GraphSAGE, 12 kandidat konsisten pada LOF dan tidak ada yang konsisten di Isolation Forest. Tidak ada label kebenaran pencilan. Bukti mencakup tetangga dan ID bentuk, tanpa klaim penyebab.

### Checkpoint I–J · 17 Desember 2026

- [Riset terdahulu](RESEARCH_GAP.md) diperbarui termasuk koreksi halaman R01, metode R02, Colex2Lang, ASJP, LOF dan Isolation Forest. Status Scopus, kuartil dan kebaruan absolut belum diverifikasi.
- CLI mandiri, lock, cache dan penolakan perubahan sumber untuk tahap terputus. Sebanyak 288 berkas tahap pada tujuh checkpoint. Kontrak v2 memiliki tujuh sumber JSON relatif dengan SHA-256 dan JSON Schema. Tiga gambar dan empat lembar workbook menggunakan hasil ID yang sama. Preview v1 tetap terpisah, status dan cakupan dibaca dari data.
- [Petunjuk reproduksi](../README.md) dan [kontrak](../experiments/linguagraph-v1-001/export/manifest.json) tersedia. Belum ada pembaca v2 pada preview, pengujian browser ujung ke ujung, API, basis data atau deployment.

## Pemetaan Phase 00

Bukti relatif terhadap [linguagraph-v1-001](../experiments/linguagraph-v1-001/) kecuali jalur src/, tests/ dan tools/ yang relatif terhadap backend. Status berlaku pada jalur v1.0. Arsip historis tetap utuh.

| ID | Status | Temuan dan bukti |
|---|---|---|
| P0-01 | PARTIAL | Kandidat Newick 5.4 dan provenance.json terverifikasi, 453 jalur cocok. Identitas berkas asli masih memerlukan konfirmasi Devika. |
| P0-02 | VERIFIED | Konflik Gensim/SciPy selesai. requirements.lock, environment.json, pip check serta eksekusi Node2Vec. |
| P0-03 | FIXED | data/mapping.csv dan src/data.py menegakkan 40 ID dan Concepticon termasuk 2 dan 34. |
| P0-04 | FIXED | Kapitalisasi, na dan Nan, modifier, sinonim dan penanda loan dapat dilacak di data/form_audit.csv serta data/audit.json. |
| P0-05 | VERIFIED | Definisi LDND baru diuji dengan DP independen, distance/*_validation.json dan tests/test_distance.py. Kesetaraan dengan perangkat lunak asjp62 belum diuji. |
| P0-06 | FIXED | LOF dan Isolation Forest tanpa label di analysis/predictions.csv, margin referensi terpisah di analysis/reference_only.csv. |
| P0-07 | VERIFIED | src/neural.py dan learn/main/GraphSAGE-*/ memuat parameter terlatih, gradien, riwayat serta embedding yang cocok saat inferensi ulang. |
| P0-08 | BLOCKED | Publikasi dan distribusi kode tim memerlukan izin penulis serta tinjauan atribusi. Tidak ada perubahan lisensi atau publikasi. |
| P1-01 | FIXED | Pasangan negatif harus valid. learn/main/split_*.npz diperiksa untuk kebocoran dan disjointness. Satu kasus bermasalah di legacy tetap dicatat. |
| P1-02 | FIXED | src/distance.py memakai rerata seluruh pasangan sinonim pada kedua ruas. Simetri, seri dan data kosong diuji. |
| P1-03 | VERIFIED | graph/screen.csv, graph/choice.json, pemeriksaan invariansi urutan serta edge valid. |
| P1-04 | FIXED | Tiga split tersimpan, graf train dan full terpisah, learn/link.csv beserta kontrol sederhana. |
| P1-05 | PARTIAL | analysis/sweep.csv memperluas pencarian hingga 120. Lexical masih mencapai batas dan ditandai di analysis/clustering.csv. |
| P1-06 | VERIFIED | analysis/stability.csv menghitung ARI lintas partisi, Spearman dan Jaccard per detektor. |
| P1-07 | FIXED | src/anomaly.py memakai centroid leave-one-out, kedalaman ketat, minimal lima anggota dan pengecekan norma. |
| P1-08 | FIXED | Pencilan utama dianalisis di seluruh seed dan ambang, export/evidence.json serta analysis/thresholds.csv. |
| P1-09 | FIXED | Penalti bobot SDNE konsisten dengan gradien. learn/pilot.json dan uji 484 parameter. |
| P1-10 | PARTIAL | CSV, workbook serta visualisasi v1 direkonsiliasi. Waktu historis tidak konsisten dan enam pengukuran rekonstruksi tak tersedia. Lihat legacy/delta_vs_historical.csv. |
| P1-11 | FIXED | export/clusters.png menggunakan model utama dan seed deklaratif, matriks terurut tanpa daur ulang warna dan peringkat dua detektor untuk run yang sama. |
| P1-12 | FIXED | REPORT.md membatasi geografi, waktu dan bukti leksikal. Tidak menyimpulkan kontak, migrasi atau sifat temporal dari lokasi. |
| P1-13 | FIXED | src/data.py dan src/graph.py memecahkan seri menurut ID ASJP. Uji permutasi pada data aktual dan contoh kecil. |
| P1-14 | VERIFIED | export/schema.json, manifest.json, src/export.py dan tests/test_integrated.py memeriksa identitas, data dan metrik. Preview v1 memakai metadata snapshot. |

## Regresi akhir dan penerimaan

**PASS untuk ruang lingkup backend lokal v1.0** pada 17 Desember 2026. Kriteria 1–5 didukung hash, lock, validasi pemetaan, jarak dan graf. Kriteria 6–10 didukung pelatihan, pengujian checkpoint dan split, peninjauan aliran data, prediksi beku, evaluasi dan sensitivitas. Kriteria 11–15 didukung manifest, CLI mandiri, verifikasi kontrak, laporan dan hasil pengujian berikut.

| Perintah dari backend dengan Python .venv | Hasil aktual |
|---|---|
| python -m pip check | Tidak ada konflik dependensi. |
| python -B tools/verify_baseline.py | 22/22 cocok, 453 node, 5.115 edge. Flag verifikator hanya untuk arsip. |
| python run.py | Ketujuh tahap cached, hash keluaran dan modul sesuai, tanpa fit ulang penelitian. |
| node --check ../frontend/src/app.mjs | Lulus sintaks. |
| node --test ../frontend/src/data.test.mjs | 3/3 lulus untuk skema 1. |
| python -m unittest discover -s tests -v | 19/19 lulus dalam 24,413 detik, termasuk validasi v2, peringkat, penghitungan ulang metrik split, inferensi checkpoint, Ward, gambar dan workbook. |

Berkas laporan diperiksa untuk tautan lokal yang hilang. Keempat lembar workbook dan tiga gambar ditinjau secara visual. Belum ada reproduksi penuh di mesin kedua, autentikasi Newick historis, validasi eksternal pencilan atau persetujuan publikasi. Tindak lanjut mingguan perlu mencatat kemajuan aktual berikutnya, terutama pemisahan pengaruh seed, pengujian konsep independen, verifikasi sumber yang hilang dan konfirmasi judul serta rubrik bersama tim.
