# LinguaGraph v2.0 · catatan verifikasi frontend

18 Desember 2026, WIB · Lingkup pengujian lokal · [Menjalankan aplikasi dan mereproduksi QA](README.md)

## Tahap pengembangan

- **A dan B** · Kontrak v2 dikunci ke `linguagraph-v1-001`. Pratinjau v1 dipertahankan terpisah. Identitas visual memakai Manrope, latar hitam, aksen biru dan warna analitis khusus klaster.
- **C sampai E** · Satu kanvas Discover menghubungkan delapan bab lewat gulir bawaan browser. Kamera, node, busur, shader dan kendali gerakan memakai mesin bersama di `src/engine.mjs` serta `src/render.mjs`. Pilihan bab, jeda, layar penuh dan navigasi langsung tersedia.
- **F dan G** · Dua belas modul Explore berbagi pilihan varietas. Tujuh ekspor sumber dan turunan tercatat di katalog. Posisi graf, PCA dan animasi menjelaskan data. Kontrol α dan β hanya memengaruhi simulasi. Lab kNN menghitung graf terpisah di worker. Data penelitian, checkpoint dan aset Devika tetap di backend. Tidak ada pelatihan ulang.
- **H dan I** · Pemuatan awal memprioritaskan font dan data pembuka. Matriks dan data analitis dimuat saat diperlukan. Tersedia lima tingkat kualitas termasuk 2D, navigasi papan ketik, jeda dan pengurangan gerak. Inspeksi dilakukan di Chrome lokal melalui Playwright.
- **J** · Build statis, tes otomatis, pengujian browser, inspeksi visual dan rekaman disimpan terpisah. Hanya isi `dist/` yang menjadi kandidat rilis. Belum ada publikasi atau deployment.

## Inspeksi visual

| Bagian | Referensi | Hasil browser dan keputusan |
| --- | --- | --- |
| Komposisi | [Konsep Discover](qa/concept-discover.png) | [Pembuka](qa/hero.png) mempertahankan judul tiga baris di kiri, globe besar di kanan, dua tindakan utama dan ruang gelap di belakang teks. |
| Navigasi | Bagian atas dan bawah Discover | Logo simpul, penanda navigasi aktif, delapan penanda bab dan kontrol kamera tetap terlihat. [Layar 320 px](qa/compact.png) memindahkan navigasi ke menu. |
| Globe dan tipografi | Palet hitam, putih dan biru es | Setelah mengoreksi mask daratan dan jarak label, relief dan titik mengikuti koordinat. Nama MALANG mengikuti record java1254. [Peta](qa/geographic.png) menunjukkan lokasi representatif. |
| Penjelasan gerak | Peralihan kamera dan susunan token | [Bab 3](qa/chapter-3.png) memperlihatkan perubahan simbol. [Bab 5](qa/chapter-5.png) memusatkan tetangga. Sampel rekaman memperlihatkan transisi dari peta ke graf, PCA, lalu Explore. |
| Studio | [Konsep Studio](qa/concept-studio.png) | [Implementasi](qa/gnn.png) memakai navigasi kiri, graf fokus di tengah, pemutar di bawah dan parameter di kanan. Tetangga, fitur dan bobot mengikuti artefak. Jumlah serta susunan titik menyesuaikan pilihan. |
| Analisis | [Klaster](qa/cluster.png) dan [benchmark](qa/benchmark.png) | Warna klaster diperbaiki dan posisi batang dijauhkan dari judul. Lebar transisi panel kNN dikoreksi setelah ditemukan overflow satu piksel. [Atlas ponsel](qa/mobile-atlas.png) memindahkan rincian ke bawah. |

Konsep adalah referensi desain awal. Screenshot diambil dari aplikasi berjalan. Inspeksi mencakup keadaan utama dan sampel rekaman, dengan keterbatasan pada kepadatan titik atlas di layar kecil. Zoom dan daftar varietas membantu membedakan lokasi yang berdekatan.

## Walkthrough pemahaman internal

| Pertanyaan | Jalur dan jawaban yang dapat diperiksa |
| --- | --- |
| Apa yang diteliti? | Pembuka → Ringkasan. Kemiripan kosakata, kelompok dan kandidat pencilan leksikal. |
| Dari mana data berasal? | Metodologi → ASJP dan metadata Glottolog. 445 varietas dan 40 konsep dalam eksperimen ini. Glottolog 5.4 masih berstatus kandidat rekonstruksi. |
| Mengapa ada koneksi? | Bab 4 → [Lab kNN](qa/knn.png). Jarak LDND dan pasangan valid menentukan urutan tetangga. Aturan union atau mutual memengaruhi koneksi. |
| Bagaimana GNN bekerja? | Studio GNN → Simulasi → Putar. Pesan tetangga dirata-ratakan lalu digabung dengan informasi diri. Pulihkan α dan β ke satu untuk memeriksa vektor tersimpan. |
| Apa arti warna? | [Embedding](qa/embedding.png) → Klaster. Warna menunjukkan keanggotaan untuk model dan seed aktif. Bandingkan anggota dengan overlap. |
| Apa arti pencilan? | [Pencilan](qa/anomaly.png) → LOF atau Isolation Forest. Peringkat statistik harus dibaca bersama cakupan dan stabilitas. |
| Bagaimana membandingkan dua varietas? | [Graf](qa/graph.png) → pilih edge → [Kosakata](qa/lexical.png). Periksa bentuk, perbedaan token dan konsep bersama. |
| Model apa yang unggul? | Benchmark → rerata AUC rekonstruksi edge menempatkan FixedMean di atas. Ganti ke ARI d3 untuk melihat keunggulan GraRep. |
| Apa batas kesimpulan? | Metodologi dan uji konsep tertahan. Evaluasi graf bersifat transduktif. Kesamaan leksikal saja tidak menetapkan keturunan atau kontak historis. |
| Di mana buktinya? | Pencilan → kandidat → bukti kosakata. Tinjau konsep, bentuk dan pembanding. Gunakan penjelajah kata untuk memeriksa variasi lintas varietas. |

Walkthrough ini menilai ketersediaan informasi dan alur interaksi. Pemahaman peserta manusia belum diuji.

## Bukti teknis

- [Tes ilmiah](tests/science.test.mjs) dan tes data lama mencakup schema, checksum, ID, mask, perhitungan kNN, penyelarasan, bukti kata, reproduksi vektor GraphSAGE, proyeksi dan metrik. Hasil terakhir 12/12 lulus.
- [Skenario browser](tests/browser.mjs) menguji jalur statis `/LinguaGraph/`, tautan bab, gulir dua arah, riwayat browser, pemilihan, orbit, zoom, layar penuh, pencarian, pergantian model dan seed, simulasi, unduhan, kualitas dan pemulihan. Manifest cacat disuntikkan ke respons browser selama pengujian.
- [Hasil terstruktur](qa/results.json) · [Rekaman perjalanan](qa/walkthrough.mp4) · [Tampilan 375 px](qa/mobile.png). Video direkam pada 12 fps untuk meninjau urutan interaksi. Pengukuran rendering dilakukan terpisah.

**PASS untuk build dan QA lokal.** Run terakhir mencatat 98 pemeriksaan tampilan, termasuk 12 modul dan pembuka di lebar 320, 375, 768, 1024, 1440 dan 1920 px. Tidak ada error atau peringatan konsol, overflow horizontal halaman atau lebih dari satu kanvas pada titik pemeriksaan. Ada 16 screenshot aplikasi serta rekaman 20,17 detik. Build berisi 46 file dengan total 18,84 MB.

Pemulihan WebGL → 2D → WebGL berhasil setelah kehilangan konteks yang dipicu oleh pengujian. Pembersihan kini memeriksa status konteks lebih dulu. Setelah jeda dan setelah tiga putaran Atlas → Kosakata, tidak ada callback animasi yang menunggu pada titik uji. Sampel JS heap berkisar 10,12–52,04 MB. Pengamatan singkat ini belum menyingkirkan kemungkinan kebocoran memori atau listener dalam sesi panjang.

### Pengukuran pembuka

Windows 11, Core Ultra 7 155U, Intel melalui ANGLE D3D11, Chrome headless 159.0.8154.59, Balanced, DPR 1. Vite preview lokal tanpa pembatasan jaringan atau CPU. Setiap ukuran berikut memakai konteks browser baru. Angka ini berasal dari satu run integrasi terakhir.

| Viewport | LCP | CLS teramati | Draw titik WebGL per detik |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 1.028 ms | 0 | 59,99 |
| 375 × 812, emulasi sentuh | 876 ms | 0 | 59,99 |

PerformanceObserver mengamati LCP dan perubahan tata letak saat pembukaan. Beban transfer resource yang teramati sekitar 1,20 MB. Penghitung mencatat 186 panggilan WebGL POINTS dalam sekitar 3,1 detik per ukuran, satu batch titik per frame graf. Ini mengukur pengiriman perintah gambar oleh aplikasi. FPS yang benar-benar disajikan monitor, performa perangkat seluler fisik dan INP pengguna belum diukur. Waktu muat bervariasi dengan beban mesin. Sebelum prioritas preload disesuaikan, satu pengukuran build lokal mencapai 4,004 detik.

### Batas rilis

Subpath dan refresh diuji dengan server statis lokal. Uji Safari, Firefox, ponsel fisik, pembaca layar dan jaringan publik belum dilakukan. Uji dengan peserta, konfirmasi hak distribusi seluruh data turunan dan persetujuan tim tetap diperlukan sebelum mengumumkan rilis publik. Laporan eksperimen di backend tetap menjadi acuan hasil.

---

# LinguaGraph v2.1 · penyempurnaan bedah & bukti verifikasi

18 Desember 2026, WIB · Lingkup pengujian lokal · [Log audit v2.1](qa/v2.1/AUDIT.md) · Checkpoint v2.0 dipertahankan di `qa/v2.0-checkpoint/`

## Prinsip eksekusi

Seluruh penyempurnaan v2.1 dilakukan secara inkremental dan non-destruktif tanpa membangun ulang aplikasi maupun menyentuh folder `backend/`. Identitas visual hitam–biru–putih, hero globe, 8 bab Discover, 12 modul Explore, kontrak schema v2, dan seluruh data penelitian tetap utuh.

## Perbaikan utama v2.1

- **3D WebGL & anti-whiteout klaster (`src/render.mjs`, `src/engine.mjs`)** · Menambahkan batch `markers` berbasis `CustomBlending` (`SrcAlpha/OneMinusSrcAlpha` RGB, `Zero/One` Alpha sehingga framebuffer tetap 100% opaque) dengan rim obsidian tipis agar titik klaster bertumpuk di Kalimantan/Sulawesi (Atlas desktop & mobile, Embedding, Klaster, Bab 6) tetap tajam dan terbedakan (`38.945` piksel kromatik vs `306` piksel putih terklip pada Atlas). Memisahkan `draw.sphere` eksplisit dari `draw.dot` sehingga beacon hero (`MINANGKABAU`, `MALANG`, `BALI`) tetap berpendar biru elektrik, sedangkan bola fokus 3D tampil konsisten pada desktop maupun layar 320–375 px.
- **Koreografi 7 tahap Spatial GNN & animasi khas (`src/engine.mjs`, `src/visual.jsx`)** · Mengaktifkan Neural Pulse multi-gelombang berarah (`tetangga → pusat`) pada Tahap 4 baik saat Play maupun langkah manual, membedakan efek GPU berbasis cincin/gelombang untuk seluruh 7 tahap, menambahkan penanda status `Rekonstruksi eksak · α = 1, β = 1` vs `Simulasi counterfactual · bukan training ulang`, merapikan tipografi persamaan `‖h‖₂`, serta mengizinkan tombol Putar melanjutkan status jeda ambient (tetap patuh penuh pada `prefers-reduced-motion`).
- **Kamera, inspeksi edge & tooltip (`src/engine.mjs`, `src/visual.jsx`, `src/ui.jsx`)** · Memperbaiki kalkulasi `center(i)` agar tepat ke tengah layar pada semua tampilan (termasuk auto-fit Graf 3D), memperbaiki framing cincin fokus pada layar 320 px, mengaktifkan klik/hover edge di mode `Tetangga`, melengkapi tooltip edge/node dengan nama kedua varietas, Glottocode, dan format desimal koma Indonesia beserta clamping dinamis, mereset `dt` pada `visibilitychange`, dan menambah pintasan keyboard `0` (atur ulang kamera).
- **Discover storytelling (`src/story.jsx`, `src/base.css`)** · Menambahkan label varietas per baris pada `Alignment` (`MINANGKABAU` / `MALAY` dan di Lab Kosakata) dengan animasi token lebih cepat tanpa tumpang tindih, menampilkan label dan busur edge riset aktual Minangkabau ↔ Malay (`LDND 0,386`, `bobot 0,635`) pada globe Bab 3, serta menambahkan telemetri data aktual ringkas di Bab 4, 5, 6, dan pemilih cepat kandidat LOF konsisten + radar spotlight di Bab 7.
- **Penyempurnaan 12 modul Explore (`src/visual.jsx`, `src/lexical.jsx`, `src/reports.jsx`, `src/work.css`)** · Menghilangkan flash balik ke spring layout saat berganti model PCA di Embedding & Klaster, mencegah self-comparison di Klaster saat beralih ke `GraRep`, memindahkan toolbar Overview ke kanan agar Sumatra/ACEH tidak tertutup, menambah strip 4 metrik artefak aktual di Overview, memakai `matchVarieties` + tombol atur ulang di Penjelajah Varietas, memoize alignment & tambah pil 1-klik tetangga graf di Lab Kosakata, menambah banner pembanding & pulihkan `union k = 5` di Lab kNN, menampilkan kontribusi `PC1–PC3` di Embedding, menambah filter `23 teratas (5%)` dan pengingat cakupan korpus di Observatorium Pencilan, menambah whisker galat `± SD` serta kolom `ρ LOF` pada Benchmark dan garis referensi epoch pada kurva `History`, serta tombol `Buka semua / Tutup semua` pada Metodologi.

## Verifikasi sebelum vs sesudah (v2.0 → v2.1)

Kondisi pengukuran identik: Windows 11, Intel Core Ultra 7 155U, Intel ANGLE D3D11, Chrome 159.0.8154.59, kualitas `Balanced`, DPR `1`, Vite preview lokal pada subpath `/LinguaGraph/`.

| Metrik | Baseline v2.0 (`qa/v2.1/before`) | Hasil v2.1 (`qa/v2.1/after`) |
| --- | ---: | ---: |
| Desktop 1440×900 · LCP | 1.536 ms | **1.444 ms** |
| Desktop 1440×900 · CLS | 0 | **0** |
| Desktop 1440×900 · WebGL draw/s | 58,70 | **59,35** |
| Mobile emulasi 375×812 · LCP | 972 ms | **972 ms** |
| Mobile emulasi 375×812 · CLS | 0 | **0** |
| Mobile emulasi 375×812 · WebGL draw/s | 60,00 | **59,65** |
| Beban transfer awal | 1.207.705 B | 1.211.003 B |
| Unit & regresi test (`npm test`) | 14 / 14 lulus | **16 / 16 lulus** |
| Error / peringatan konsol browser | 0 / 0 | **0 / 0** |
| Pemeriksaan 6 viewport × 13 rute | 0 overflow | **0 overflow** |
| Bukti visual & video | 16 PNG (v2.0) | **24 PNG + video 282 frame** |
| Build `dist/` | 46 file | **46 file (17,99 MB)** |

## Verifikasi integritas backend (read-only)

- Sebelum (`qa/v2.1/backend_integrity_before.json`): `15.482` file, `731.927.826` byte, `aggregate_sha256 = 44333db8c22e239eb91a338b0580f4b828c870a5a2bd6391060c1fc1d638cab2`.
- Sesudah (`qa/v2.1/backend_integrity_after.json` & `backend_integrity_diff.json`): `identical: true`, `added: []`, `removed: []`, `modified: []`.

## Keterbatasan verifikasi v2.1

Pengujian lintas browser Firefox/WebKit, perangkat ponsel fisik, pembaca layar NVDA/VoiceOver, serta uji kegunaan bersama peserta manusia belum dilakukan dalam sesi lokal ini. Publikasi dan deployment GitHub Pages tetap menunggu persetujuan tim.

---

# LinguaGraph v2.2 · Human Intelligence Experience & bukti verifikasi

18 Desember 2026, WIB · Lingkup pengujian lokal · Checkpoint v2.1 dipertahankan di `qa/v2.1-checkpoint/` · [Protokol uji pemahaman pengguna](qa/v2.2/USABILITY_PROTOCOL.md)

## Prinsip eksekusi

Seluruh upgrade v2.2 mempertahankan secara utuh arsitektur v2.1, hero globe 3D, palet hitam–biru–putih, 8 bab Discover, 12 modul Explore, mesin WebGL/GLSL, 5 tingkat kualitas (`Ultra/High/Balanced/Low/2D`), serta perlindungan read-only penuh terhadap folder `backend/`. Fokus v2.2 adalah komunikasi ilmiah yang manusiawi, adaptif, dan tetap jujur terhadap data penelitian.

## Peningkatan utama v2.2

- **Mode Panduan & Mode Riset (`src/main.jsx`, `src/ui.jsx`, `src/glossary.mjs`)** · Segmented switch `Panduan` / `Riset` di header dan menu perangkat kecil dengan persistensi `localStorage` (`linguagraph:viewMode`), pergantian instan tanpa reload halaman dan tanpa rebuild scene WebGL, mempertahankan varietas, pasangan, model, seed, filter, klaster, kamera, dan tahap simulasi. Label menu sidebar dan judul modul beradaptasi per mode sambil mempertahankan seluruh URL hash rute yang sama.
- **Scientific Insight Engine (`src/insights.mjs`)** · Mesin interpretasi deterministik murni (tanpa LLM/API eksternal) dengan struktur `takeaway`, `evidence`, `context`, `limitation`, `action`, dan `source` yang bereaksi real-time terhadap state aktif di seluruh 12 modul Explore. Dilengkapi cache distribusi pasangan `98.754` valid pairs (`WeakMap` + binary search persentil), arah metrik benar (`Davies-Bouldin` lebih kecil lebih baik), deteksi seri pemimpin metrik, dan penjagaan stale/loading.
- **Glosarium ilmiah bersama & tooltip `<Term>` (`src/glossary.mjs`, `src/ui.jsx`, `src/reports.jsx`)** · 22 definisi istilah inti (`node`, `edge`, `knn`, `ldn`, `ldnd`, `bobot`, `embedding`, `pca`, `klaster`, `lof`, `iforest`, `auc`, `ap`, `ari`, `nmi`, `silhouette`, `db`, `ch`, `glottocode`, `asjpcode`, `counterfactual`, `cakupan`) tersedia sebagai popover interaktif (keyboard + `Escape`) serta direktori lengkap di Metodologi.
- **Lab Kosakata flagship (`src/lexical.jsx`, `src/work.css`)** · Memperbaiki jarak `.quickPeers` yang sebelumnya berhimpitan dengan dropdown varietas, menambahkan `InsightBox` berpersentil distribusi aktual, sorotan klik langsung berbasis data (`Bentuk identik jarak 0`, `Paling dekat namun berbeda simbol`, `Paling berbeda`, dan tombol konsep kosong), legenda warna penyelarasan simbol, penjelasan progresif di Mode Panduan, serta rincian metrik lengkap di Mode Riset.
- **Studio Spatial GNN 3 lapis (`src/visual.jsx`)** · Menambahkan panel `.gnnExplain` yang sinkron dengan seluruh 7 tahap Neural Pulse (`Apa yang terjadi`, `Mengapa perlu`, dan `Detail hitungan & rumus` yang terbuka otomatis di Mode Riset) beserta penjelasan perubahan counterfactual `α/β` dibanding rekonstruksi eksak.
- **Discover Storytelling 2.0 & Alur Eksplorasi Panduan (`src/story.jsx`, `src/ui.jsx`)** · Memperjelas legenda 3 lapis di Bab 2 (`Titik varietas ASJP`, `Hubungan leksikal`, `Tekstur relief dekoratif`), catatan ASJPcode di Bab 3, perbedaan `k` vs derajat union di Bab 4, alur 3 langkah GNN di Bab 5, contoh anggota klaster aktual di Bab 6, narasi netral pencilan di Bab 7, jalan masuk konkret di Bab 8, serta strip `<GuidedTrail>` 8 langkah yang opsional, non-intrusif, dan dapat disembunyikan/dibuka ulang tanpa pop-up wajib.
- **Benchmark berbasis pertanyaan (`src/reports.jsx`)** · Menambahkan 5 tombol pertanyaan riset di Benchmark yang langsung memilih metrik sesuai dan menjelaskan pemimpin berdasarkan data aktual secara jujur (termasuk keunggulan FixedMean pada AUC/AP dan GraRep pada ARI d3).

## Verifikasi sebelum vs sesudah (v2.1 → v2.2)

Kondisi pengukuran identik: Windows 11, Intel Core Ultra 7 155U, Intel ANGLE D3D11, Chrome 159.0.8154.59, kualitas `Balanced`, DPR `1`, Vite preview lokal pada subpath `/LinguaGraph/`.

| Metrik | Baseline v2.1 (`qa/v2.1/after`) | Hasil v2.2 (`qa/v2.2/after`) |
| --- | ---: | ---: |
| Desktop 1440×900 · LCP | 1.444 ms | **1.384 ms** |
| Desktop 1440×900 · CLS | 0 | **0** |
| Desktop 1440×900 · WebGL draw/s | 59,35 | **59,98** |
| Mobile emulasi 375×812 · LCP | 972 ms | **1.140 ms** (run awal 980 ms; fluktuasi lokal) |
| Mobile emulasi 375×812 · CLS | 0 | **0** |
| Mobile emulasi 375×812 · WebGL draw/s | 59,65 | **57,41** (run awal 59,97) |
| Beban transfer awal | 1.211.003 B | **1.218.486 B** (+7,3 KB) |
| Unit & insight tests (`npm test`) | 16 / 16 lulus | **22 / 22 lulus** |
| Error / peringatan konsol browser | 0 / 0 | **0 / 0** |
| Pemeriksaan 6 viewport × 13 rute | 0 overflow | **0 overflow** |
| Atlas anti-whiteout chroma | 38.945 vs 306 px | **34.796 vs 277 px** (`125,6×`) |
| Bukti visual & video | 24 PNG + 282 frame | **26 PNG + 11 smoke PNG + video 277 frame** |
| Build `dist/` | 46 file (17,99 MB) | **46 file (18,05 MB)** |

## Verifikasi integritas backend (read-only)

- Acuan awal (`qa/v2.1/backend_integrity_before.json`): `15.482` file, `731.927.826` byte, `aggregate_sha256 = 44333db8c22e239eb91a338b0580f4b828c870a5a2bd6391060c1fc1d638cab2`.
- Verifikasi akhir v2.2 (`qa/v2.2/backend_integrity_after.json` & `qa/v2.2/backend_integrity_diff.json`): `identical: true`, `added: []`, `removed: []`, `modified: []`.

## Keterbatasan verifikasi v2.2

Pengujian lintas browser Firefox/WebKit, perangkat mobile fisik, pembaca layar NVDA/VoiceOver, serta pengujian pemahaman terhadap 5–8 peserta awam nyata belum dilakukan dalam sesi lokal ini. Protokol pengujian peserta manusia tersedia di `qa/v2.2/USABILITY_PROTOCOL.md`. Publikasi dan deployment GitHub Pages tetap menunggu persetujuan tim.
