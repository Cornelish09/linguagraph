# Konteks akademik

**17 Desember 2026** · GraphSAGE sudah dilatih. Lihat [laporan v1.0](../experiments/linguagraph-v1-001/REPORT.md), [instalasi](../README.md) dan [status](PROGRESS.md). Uraian baseline di bawah mendokumentasikan kondisi awal.

## Scope yang dikunci
Berdasarkan catatan tugas yang dikirim: laporan akhir, open data nyata, unsupervised embedding (minimal 1 metode; metode bebas), fokus clustering dan anomaly detection, progres setiap minggu, judul fix pada minggu berikutnya menurut catatan. Deadline kalender dan rubrik lengkap belum tersedia. Spatial GNN dipilih oleh pengguna sebagai arah pengembangan agar berkesinambungan dengan tugas sebelumnya; bukan klaim bahwa dosen mewajibkan GraphSAGE. Website dan publikasi adalah target tambahan, bukan pengganti laporan.

**Usulan judul**: Analisis Klasterisasi dan Deteksi Anomali Kemiripan Leksikal Bahasa Austronesia di Kawasan Nusantara Menggunakan Unsupervised Spatial Graph Neural Network. Konfirmasi judul dengan tim dan dosen. Judul baseline adalah Unsupervised Graph Embedding pada Kosakata Bahasa Nusantara (ASJP).

Unit observasi: varietas bahasa terpilih, satu per Glottocode, bukan jumlah resmi bahasa Indonesia. Bounding box mencakup Nusantara dan sekitarnya; bukan filter administratif Indonesia. Dataset merupakan transkripsi leksikal, bukan rekaman audio. Spatial berarti ketetanggaan graf, bukan koordinat geografis.

## Baseline Devika
- Dataset: forms.csv 568.820 baris, languages.csv 11.540, parameters.csv 100; 453 node akhir, 5.115 edge undirected union kNN (k=15), 64 dimensi, Node2Vec/GraRep/SDNE.
- Notebook asli 73 sel, sumber file ZIP dan hasil disalin byte-identik; 3 Excel dan 5 gambar tersedia.
- 40 konsep ditargetkan; cell index 11 (0-based) hanya menemukan 38 karena nama `*you`, `*horn` tidak cocok dan fallback hanya aktif jika kurang dari 38. Parameter_ID 2 dan 34 perlu diverifikasi dan dimasukkan. Hasil baseline tidak boleh disebut 40 konsep.
- LDND modifikasi: min sinonim (maks 3), penyebut sampling 10 shift, min shared concepts 20. Verifikasi terhadap ASJP referensi; jangan memaksa rentang [0,1]. Audit `na`, modifier, kata pinjaman, data historis, coverage, determinisme tie.
- Evaluasi tersimpan (rata-rata seed): GraRep AUC .940, silhouette .489; Node2Vec NMI .820, ARI .511; bukan akurasi linguistik. Model evaluasi dapat memilih terbaik berbeda per metrik. Baseline menggunakan satu edge split; perlu protokol baru.
- 43 kandidat dari margin centroid Glottolog (5% per model, 433 node eligible). Ini discrepancy terhadap referensi, bukan outlier tanpa label. Jangan menyatakan bahasa salah atau membuktikan kontak bahasa.
- Blocker: `data/glottolog/tree_glottolog_newick.txt` tidak disediakan. Data CSV sudah diletakkan pada path asli. Notebook memiliki cell Google Colab dan menulis output ke `hasil_topik5`. Reproduksi hanya pada salinan/experiment ID baru. Jangan menimpa hasil lama.

## Prinsip produk
Backend mandiri untuk dosen; frontend hanya konsumen artifact backend. Publikasi setelah izin kelompok, lisensi, hasil tervalidasi, dan kajian literatur lengkap. Tidak ada angka dummy, hardcode klaim, atau tombol fake. Belum ada deployment.
