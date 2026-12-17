# Protokol Pengujian Pemahaman Pengguna Awam — LinguaGraph v2.2

> **Status**: Template protokol siap pakai (belum dijalankan bersama peserta manusia). Jangan melaporkan angka keberhasilan peserta sebelum sesi pengujian aktual dilaksanakan.

## 1. Tujuan Pengujian
Mengukur apakah pengguna tanpa latar belakang Data Science, Machine Learning, Graph Theory, atau linguistik komputasional dapat memahami penelitian LinguaGraph melalui **Mode Panduan** dan berpindah ke **Mode Riset** bila dibutuhkan.

## 2. Profil & Jumlah Peserta yang Disarankan
- **Jumlah**: 5–8 peserta (mahasiswa non-ilmu komputer, masyarakat umum, atau jurnalis/pendidik).
- **Durasi**: 20–30 menit per sesi (*think-aloud moderated session*).
- **Perangkat**: Campuran laptop (1366–1440 px) dan ponsel fisik (375–412 px).

## 3. Kesan Pertama (10 Detik Awal)
Buka halaman utama (`#discover/1`) tanpa penjelasan awal dari fasilitator. Tanyakan:
1. Menurutmu, website ini membahas apa?
2. Apa makna titik dan garis biru pada bola dunia di layar?
3. Apa yang akan kamu klik pertama kali?

## 4. Skenario Tugas Inti (Tanpa Bantuan Fasilitator)

| No | Tugas | Rute Target | Indikator Keberhasilan |
|---|---|---|---|
| T1 | Temukan satu bahasa daerah yang kamu kenal dan sebutkan kelengkapan kosakatanya | `#languages` | Peserta menemukan varietas lewat pencarian dan membaca cakupan `/ 40` |
| T2 | Bandingkan bahasa tersebut dengan salah satu tetangga grafnya | `#lexical` | Peserta memakai pil tetangga atau pemilih bahasa dan melihat ringkasan perbandingan |
| T3 | Tunjukkan satu contoh kata yang sama persis dan satu contoh yang berbeda | `#lexical` | Peserta menunjuk sorotan bentuk identik dan penyelarasan token |
| T4 | Jelaskan mengapa dua bahasa dihubungkan garis pada Graf 3D | `#graph` | Peserta mengaitkan garis dengan jarak LDND & aturan tetangga terdekat |
| T5 | Ubah jumlah tetangga `k` atau ganti Union → Mutual, lalu jelaskan perubahannya | `#knn` | Peserta melihat perubahan jumlah edge/komponen dan sadar model GNN tidak dilatih ulang |
| T6 | Jalankan simulasi 7 tahap di Studio GNN dan coba geser `α` atau `β` | `#gnn` | Peserta memahami pesan tetangga dirata-ratakan lalu digabung dengan fitur diri, serta membedakan simulasi counterfactual dari hasil riset |
| T7 | Cek kelompok bahasa pilihanmu dan sebutkan contoh anggotanya | `#cluster` | Peserta melihat anggota kelompok dan sadar ini kelompok algoritma, bukan silsilah resmi |
| T8 | Pilih satu kandidat pola tidak biasa dan periksa bukti kosakatanya | `#anomaly` | Peserta membuka perbandingan kata dan memperhatikan catatan cakupan |
| T9 | Cari tahu metode mana yang memimpin rekonstruksi edge vs keselarasan referensi | `#benchmark` | Peserta menggunakan tombol pertanyaan dan membedakan pemimpin tiap metrik |
| T10 | Beralih ke Mode Riset dan temukan sumber data + batasan penelitian | `#method` | Peserta menemukan toggle Panduan/Riset, atribusi ASJP/Glottolog, dan keterbatasan |

## 5. Cek Miskonsepsi Ilmiah (Wajib Ditanyakan di Akhir Sesi)

| Pertanyaan Verifikasi | Jawaban Benar (Harapan) | Miskonsepsi yang Diwaspadai |
|---|---|---|
| Jika tertulis "36 dari 40 konsep tersedia pada kedua bahasa", apakah artinya ada 36 kata yang sama? | Tidak — artinya 36 konsep tercatat di kedua sisi dan dapat dibandingkan. | Mengira konsep bersama = kata identik. |
| Jika LDND bernilai `0,72` atau `1,04`, apakah itu persentase kemiripan? | Bukan — itu ukuran jarak (lebih kecil lebih dekat) yang bisa melebihi 1. | Mengira LDND = 72% mirip. |
| Jika AUC FixedMean adalah `0,9665`, apakah artinya akurasi kemiripan bahasa 96,65%? | Tidak — AUC mengukur kemampuan memulihkan edge graf uji, bukan akurasi umum. | Mengira AUC = akurasi bahasa. |
| Jika Aceh atau Mentawai masuk peringkat atas LOF, apakah bahasanya salah atau tidak asli? | Tidak — hanya menandai pola vektor yang kurang umum dibanding tetangga dekatnya. | Mengira pencilan = bahasa rusak/salah. |
| Apakah GraphSAGE adalah model terbaik di semua ukuran? | Tidak — FixedMean unggul di AUC/AP, GraRep unggul di ARI d3 & stabilitas. | Mengira GNN selalu terbaik. |

## 6. Lembar Pencatatan Observasi (Kosong — Diisi Saat Pengujian Nyata)

| ID Peserta | Perangkat | Tugas Selesai Mandiri (x/10) | Miskonsepsi Terhindari (x/5) | Titik Kebingungan Utama | Catatan Perbaikan |
|---|---|---|---|---|---|
| P01 | | | | | |
| P02 | | | | | |
| P03 | | | | | |
| P04 | | | | | |
| P05 | | | | | |
