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
