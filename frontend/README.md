# LinguaGraph · Discover / Explore

Situs statis v2.2 (*Human Intelligence Experience*) dalam bahasa Indonesia — peningkatan inkremental dari v2.0 dan v2.1 tanpa membangun ulang aplikasi. [Progres dan bukti QA](PROGRESS.md) mencatat baseline v2.0, penyempurnaan v2.1, peningkatan komunikasi ilmiah v2.2, bukti sebelum–sesudah, protokol pengujian pengguna (`qa/v2.2/USABILITY_PROTOCOL.md`), dan batas verifikasi. Backend v1.0 tetap sepenuhnya read-only dan dapat digunakan tanpa frontend.

## Mode Panduan & Mode Riset

- **Mode Panduan** (bawaan pengguna baru): menyajikan penjelasan bahasa Indonesia yang natural dan visual-first lebih dahulu, label menu yang dekat dengan tujuan eksplorasi, alur panduan 8 langkah yang opsional dan dapat disembunyikan, contoh kosakata sorotan (identik / paling dekat / paling berbeda / kosong), serta rincian teknis yang tetap dapat dibuka langsung dari halaman tanpa berpindah mode.
- **Mode Riset**: menampilkan seluruh angka eksak, konfigurasi model, rumus GraphSAGE terbuka, tabel metrik lengkap, cakupan, dan provenans sejak awal.
- Perpindahan mode tersedia di header (`Panduan` / `Riset`) dan menu perangkat kecil, tersimpan di `localStorage` (`linguagraph:viewMode`), dan tidak memuat ulang halaman maupun membangun ulang kanvas 3D — pilihan varietas, pasangan pembanding, model, seed, filter, klaster, detektor, kamera, dan tahap simulasi tetap terjaga.
- **Scientific Insight Engine** (`src/insights.mjs`): mesin interpretasi deterministik berbasis aturan murni (tanpa LLM atau API eksternal) yang menghitung penjelasan dinamis dari artefak riset aktual dan state aktif di 12 modul Explore, disertai glosarium bersama (`src/glossary.mjs`) dengan tooltip definisi langsung di istilah kunci.

## Menjalankan

Gunakan Node 24 dan npm 11 dari folder ini. Bila node_modules sudah tersedia di workspace, langsung jalankan langkah kedua.

```powershell
npm ci
npm run dev -- --host 127.0.0.1
```

Buka [halaman awal](http://127.0.0.1:5173/). Di Discover, gulir atau pilih garis bab. Seret globe untuk memutar dan klik titik untuk membuka identitas varietas. Tombol jeda menghentikan gerakan otomatis. Ikon pengaturan memilih kualitas dan preferensi gerakan. Jika ingin langsung ke data, pilih Explore atau Jelajahi jaringan.

Di Explore, pilih varietas melalui pencarian atau Glottocode. Pada graf gunakan seret untuk orbit, Shift + seret untuk pan, roda untuk zoom, dan klik titik atau garis (tersedia baik di mode Jaringan maupun Tetangga). Gunakan panah kiri/kanan saat kanvas terfokus, tombol +/−, tombol `0` untuk atur ulang kamera, kontrol kamera, atau daftar varietas sebagai alternatif. Panel di bawah kanvas dapat digulir pada perangkat kecil. Kontrol kamera ada di tepi kanvas. ID pilihan dibagikan selama sesi, URL hash membuka modul dan bab. Memuat ulang mengembalikan pilihan default.

Kolom **Varietas** menampilkan pilihan aktif. Klik lalu ketik nama atau Glottocode. Enter menerima kecocokan persis atau satu hasil yang unik. Bila ada beberapa kandidat seperti `bajau`, tekan ↓ atau ↑ lalu Enter, atau klik hasil yang diinginkan. Escape, Tab dan klik di luar daftar membatalkan pencarian. Memilih hasil yang ditandai di luar filter akan membuka kembali cakupan varietas.

Di **Graf 3D**, beralih antara Jaringan dan Tetangga untuk melihat struktur keseluruhan atau lingkungan titik terpilih. Label tambahan menandai beberapa titik berderajat tinggi yang berjauhan di layar. Kamera menyesuaikan skala proyeksi ke ruang yang tersedia, dan tombol *Pusatkan pilihan* menyelaraskan titik terpilih tepat ke tengah layar di semua mode. Gunakan baris bawah untuk membuka perbandingan setelah memilih garis. Atur ulang di bagian filter mengembalikan cakupan klaster, bobot dan LDND tanpa mengganti model atau seed.

### Jalur demonstrasi

1. `#discover/3` memperlihatkan penyelarasan token berlabel Minangkabau dan Malay beserta busur edge riset aktual pada globe. Pilih konsep hidung untuk melihat penyisipan dan penghapusan.
2. `#graph` menampilkan graf utama. Cari ACEH lalu bandingkan kosakata dengan tetangga dari tabel edge atau klik garis pada mode Jaringan/Tetangga. `#atlas` memakai koordinat sumber dengan penanda klaster anti-whiteout dan lingkar biru es untuk kandidat LOF.
3. `#knn` menghitung ulang union atau mutual langsung dari LDND dan menampilkan pembanding acuan riset (`union k = 5`) beserta tombol pulihkan. `#gnn` memisahkan riwayat aktual dan simulasi 7 tahap pada graf utama. Pilih Simulasi lalu Putar atau telusuri langkah manual. Ubah α atau β untuk melihat status *Simulasi counterfactual* dan selisih L2, lalu pulihkan ke satu.
4. `#embedding`, `#cluster` dan `#anomaly` menghubungkan PCA (beserta kontribusi PC1–PC3), keanggotaan klaster, dukungan kata, filter 23 teratas / seluruh 445 varietas, peringatan cakupan kata, stabilitas peringkat dan bukti. `#benchmark` (dengan whisker galat `± SD` dan tabel ketahanan `ρ LOF`) dan `#method` (dengan tombol Buka/Tutup semua) memuat perbandingan, batas interpretasi dan sumber.

## Build dan verifikasi

```powershell
npm run build
npm test
npm run qa
npm run preview -- --host 127.0.0.1
```

QA membutuhkan Chrome lokal dan port 5291 kosong. Untuk menyimpan bukti QA v2.2 ke folder terpisah tanpa menimpa baseline v2.0/v2.1, atur `LINGUAGRAPH_QA_DIR=qa/v2.2/after` atau gunakan `node tools/runner.mjs verify-record` (membutuhkan `ffmpeg` di PATH). Pemeriksaan integritas read-only backend tersedia melalui `node tools/verify-backend.mjs before|after|final`. Host pratinjau standar Vite memakai [localhost:4173](http://127.0.0.1:4173/) (atau `4174` melalui `node tools/runner.mjs preview`). Akses melalui localhost atau HTTPS untuk Web Crypto. Membuka index.html melalui file:// tidak didukung.

Untuk GitHub Pages, hanya isi **dist/** setelah persetujuan distribusi. Base relatif dan hash routing tidak memerlukan rewrite. Jangan menyertakan backend, lingkungan virtual, arsip v1, folder QA atau node_modules. Tidak ada deploy otomatis. Situs tidak memerlukan Python di sisi pengunjung.

## Sumber dan batas data

- [Manifest](public/linguagraph-v1-001/manifest.json) dan [katalog](public/linguagraph-v1-001/catalog.json) memisahkan tujuh resource asli dan turunan. SHA-256 diperiksa saat pemuatan terhadap katalog lokal. Ini mendeteksi perubahan berkas, tanpa tanda tangan digital penerbit. JSON Schema lengkap diperiksa saat persiapan dan pengujian. Pemeriksaan runtime memvalidasi identitas, checksum dan relasi utama.
- Bila perlu menyegarkan turunan untuk **ID yang sama dan terverifikasi**, jalankan `..\backend\.venv\Scripts\python.exe -B tools\prepare.py` dari frontend. Skrip hanya membaca eksperimen, memeriksa hash tahap dan schema, menyalin resource, mengekspor LDN, referensi, fitur, bobot, embedding GraphSAGE serta riwayat. Tidak ada pelatihan. Untuk ID baru, buat jalur terpisah dan sesuaikan ID yang dipin. Data v1 di data/baseline.json tidak disalin ke dist/.
- Layout menggunakan NetworkX spring 3D berbobot dengan seed 42 dan 145 iterasi. PCA tiap embedding penuh memakai SVD terpusat, tanda ditentukan loading absolut terbesar dan skala tampilan seragam. Mode 2D memakai dua sumbu pertama. Pemilihan klaster dapat memusatkan kamera pada anggota. Tampilan fokus menggunakan tata letak cincin untuk tetangga dan meredupkan konteks.
- Lab kNN memakai Web Worker, urutan LDND lalu indeks ASJP, median radius ke-k, bobot Gaussian dan komponen union-find. Tidak menambahkan jembatan. Cerita mengilustrasikan tetangga keluar satu pusat. Pergantian k tidak mengubah model, embedding, klaster atau tabel eksperimen.
- Studio menghitung vektor pesan dari seluruh fitur tetangga, mengalikan bobot tetangga terlatih, menambahkan kontribusi diri dan bias lalu menerapkan tanh dan normalisasi L2. Dua pengali bersifat edukatif. α = β = 1 diperiksa terhadap embedding graf penuh. Data pelatihan validasi graf latih dan embedding graf penuh dibedakan.
- [ASJP v21](https://doi.org/10.5281/zenodo.16736409) dan [Glottolog 5.4](https://zenodo.org/records/24104033) menggunakan [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Atribusi lengkap dan pengolahan tersedia di Metodologi. Glottolog 5.4 merupakan kandidat rekonstruksi.
- Globe memakai [Natural Earth Shaded Relief](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-shaded-relief/) dan garis pantai world-atlas berbasis Natural Earth, [domain publik](https://www.naturalearthdata.com/about/terms-of-use/). Untuk membuat ulang tekstur, ekstrak [SR_LR.zip](https://naturalearth.s3.amazonaws.com/10m_raster/SR_LR.zip) dengan SHA-256 `e3aa47b13aff26e1b4b3792a94100d8667d3147046aeac7840be00a15f839d18` lalu jalankan `node tools/terrain.mjs path/to/SR_LR.tif`. Tidak ada permintaan jaringan ke penyedia peta saat digunakan. Lisensi font, ikon dan runtime ada di [THIRD_PARTY.txt](public/THIRD_PARTY.txt).

## Implementasi

React dan Vite mengelola rute serta state. src/store.jsx menyimpan resource per eksperimen dan memuat data berat sesuai modul. src/engine.mjs mengelola koordinat bola, proyeksi titik, kamera, interpolasi, pemilihan dan waktu. src/render.mjs mengelompokkan node dan edge menjadi draw call Three.js dengan GLSL untuk relief, atmosfer serta intensitas node. Mode kualitas mengubah resolusi, tekstur, subdivisi busur dan antialiasing. Kanvas Discover persisten sepanjang delapan bab. Pada perpindahan modul, sumber daya kanvas sebelumnya dilepas. Kehilangan konteks beralih ke Canvas 2D dengan percobaan WebGL ulang dari Pengaturan.

Browser menarik seluruh artefak dari host statis. Tidak ada API, kunci, pelatihan online, login atau telemetry eksternal.
