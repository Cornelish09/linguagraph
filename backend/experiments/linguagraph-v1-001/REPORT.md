# Klaster dan kandidat pencilan leksikal pada graf varietas Austronesia

**LinguaGraph v1.0** · Machine Learning pada Graf · 17 Desember 2026 · `linguagraph-v1-001` · eksperimen lokal

[Konfigurasi](config.json) · [Sumber](provenance.json) · [Workbook](results.xlsx) · [Reproduksi](../../README.md) · [Rujukan dan pertanyaan riset](../../docs/RESEARCH_GAP.md)

## Ringkasan

Apakah pembelajaran agregasi tetangga memberi manfaat tambahan di atas fitur leksikal dan agregasi tetap? Pada 445 varietas, GraphSAGE memperoleh AUC rekonstruksi 0,958 dan ARI eksternal 0,395. Kedua nilai lebih tinggi dibanding kontrol terlatih tanpa pesan tetangga. Agregasi tetap menghasilkan AUC tertinggi (0,9665). GraRep menghasilkan partisi paling konsisten di antara model yang dilatih berulang (ARI antar-seed 0,995). Pada delapan konsep yang disisihkan, korelasi jarak GraphSAGE jauh di bawah LDND langsung. Hasil mendukung penggunaan beberapa pembanding dan pengujian stabilitas sebelum meninjau contoh linguistik.

## Data, ruang lingkup dan rekonstruksi

[ASJP v21](https://doi.org/10.5281/zenodo.16736409) dari Wichmann, Holman, Brown, Dryer & Ran (2025) menyediakan daftar kata. Tiga CSV sumber cocok dengan blob Git [commit terpilih](https://github.com/lexibank/asjp/tree/012795349540ba0dabfdcf2be16f2e77622f62d6/cldf) sesudah normalisasi akhir baris di memori. [Glottolog 5.4](https://zenodo.org/records/24104033) dari Hammarström, Forkel, Haspelmath & Bank menyediakan kandidat Newick. Kedua sumber berlisensi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Seleksi, tokenisasi, penghitungan jarak, pelatihan dan peringkasan merupakan pengolahan LinguaGraph. Notebook dan baseline berasal dari Devika.

[Rekonstruksi](legacy/reconstruction.json) mempertahankan pendekatan 38 konsep, maksimum tiga sinonim, jarak minimum pada konsep yang sama, sepuluh pergeseran penyebut, union k=15 dan evaluasi historis tersendiri. Urutan 453 node, jalur klasifikasi dan himpunan 5.115 edge cocok. Hasil margin referensi berubah dari 43 menjadi 44 kandidat. Ada satu pasangan negatif tidak valid pada split rekonstruksi. [Selisih absolut maksimum](legacy/delta_vs_historical.csv) mencapai 0,001297 AUC, 0,001632 AP, 0,005821 silhouette, 0,007820 NMI d3 dan 0,049964 ARI d3. Nomor klaster dapat dipermutasi sehingga kecocokan nomor mentah tidak mengukur stabilitas.

Newick historis dan lingkungan persisnya belum tersedia. Waktu rerata historis Node2Vec, GraRep dan SDNE sekitar 11,3 / 0,3 / 14,6 detik pada CSV dan 13,0 / 0,2 / 14,9 pada notebook dan workbook. Enam waktu fit penuh Node2Vec dan GraRep rekonstruksi tidak tercatat setelah proses dilanjutkan dari cache. Kolom itu dibiarkan kosong. Waktu SDNE tersedia di [tabel rekonstruksi](legacy/metrik_per_seed.csv). Seluruh ukuran kinerja utama di bawah menggunakan data dan protokol baru.

### Seleksi dan perubahan terkontrol

Jendela koordinat 11,5° LS hingga 7° LU dan 94,5° hingga 141,5° BT mencakup Nusantara dan sekitarnya. Seleksi mencakup keturunan aust1307 yang memiliki koordinat dan nama tanpa PROTO (628). Kedua flag kepunahan harus bernilai False (614), dengan sedikitnya 28 konsep setelah pembersihan (591). Pilih entri terlengkap per Glottocode, pecahkan seri dengan urutan ID ASJP dan urutkan kembali hasil menurut ID. Status sumber tidak menjamin keserentakan tanggal pengumpulan. Sampel ini tidak mewakili seluruh bahasa Indonesia.

| [Varian](data/comparison.csv) | Varietas | Konsep | Bentuk | Sel terisi | Cakupan | Pasangan ≥20 |
|---|---:|---:|---:|---:|---:|---:|
| legacy38 |453|38|17.214|15.568|90,44%|102.354|
| mapping40 |453|40|17.906|16.167|89,22%|102.366|
| clean40 |453|40|17.645|16.165|89,21%|102.366|
| main |445|40|17.307|15.867|89,14%|98.754|

[Mapping](data/mapping.csv) harus tepat 40 dan sesuai Concepticon, termasuk 2 *you* dan 34 *horn*. Penambahan 599 sel memperbesar penyebut cakupan. Pada 453 varietas tetap, pembersihan menambah 39 ID bentuk dan mengeluarkan 300. Seleksi baru memasukkan delapan varietas dan mengeluarkan 16, menyisakan 437 yang sama. Lihat [daftar perubahan](data/audit.json), [seleksi](data/selection.csv) dan [jejak bentuk](data/form_audit.csv).

ASJPcode peka kapitalisasi. Bentuk na dan Nan dipertahankan (39 baris termasuk variasi kapitalisasi). Sesuai [konvensi ASJP](https://asjp.clld.org/help), tanda ~ dan $ mengikat dua dan tiga komponen sebelumnya, tanda * dan tanda kutip ganda melekat pada posisi sebelumnya. Implementasi mempertahankan tanda dalam token, memproses kata secara terpisah lalu mengabaikan spasi dalam jarak. Ada 500 baris bermodifier dan 220 frasa. Paling banyak dua sinonim unik berdasarkan token dipertahankan menurut urutan CSV setelah membuang Loan=true. Ketiadaan penanda tidak membuktikan asal-usul kata. Sebanyak 428 kunci Source unik cocok dengan [bibliografi](../../data/asjp/v21-reference/sources.bib). Untuk 620 baris tanpa Source, penelusuran berhenti pada ID CLDF.

## Jarak dan graf

Mengikuti kerangka [Wichmann dkk. (2010)](https://doi.org/10.1016/j.physa.2010.05.011), untuk pasangan dengan m konsep bersama, definisikan C(i,j) sebagai rata-rata edit Levenshtein token dibagi panjang maksimum **per pasangan bentuk** pada produk Kartesius sinonim konsep i dan j. LDN = Σ C(i,i)/m. LDND = LDN dibagi [Σ C(i,j)/(m(m−1))] untuk seluruh i ≠ j terurut dalam irisan yang sama. Kebijakan token dan sinonim ini eksplisit. Kesetaraan bit dengan asjp62 belum diuji.

[Matriks](distance/main.npz) menyimpan ldn, distance, valid, shared dan denominator. Diagonal jarak nol dikecualikan dari evaluasi. Jika m < 20 atau penyebut tidak positif dan berhingga, jarak antarnode tidak tersedia. Pada 98.790 pasangan, 36 tidak valid. Median LDND 0,8357, maksimum 1,0470 dan 409 nilai melebihi satu. Empat pasangan per varian termasuk maksimum diperiksa dengan algoritma edit dinamis independen, toleransi absolut 10⁻¹¹. [Validasi utama](distance/main_validation.json) dan [distribusi](distance/distribution.csv).

| [Perbandingan](distance/comparison.csv) | Selisih absolut rerata | Spearman | Tetangga pertama berubah |
|---|---:|---:|---:|
| Aproksimasi lama → mesin baru pada 38 |0,01821|0,97254|99|
| 38 → 40 dengan pembersihan lama |0,00587|0,99716|41|
| Pembersihan baru pada 40 tetap |0,00399|0,99763|35|
| Aproksimasi lama → clean40 |0,02188|0,96703|111|
| Main → hanya sinonim pertama |0,00680|0,99396|50|
| Main → izinkan loan |0,00098|0,99956|13|
| Main → 32 konsep |0,01436|0,98235|73|
| Main → hapus acak dengan peluang 10% |0,01700|0,97425|108|

RIKOU–LOLE berubah dari 0 pada aproksimasi lama menjadi 0,06120 pada mesin baru dengan 38 konsep, 0,07642 setelah mapping dan 0,06895 setelah pembersihan. Komparasi jarak memakai pasangan valid bersama dan ruang tetangga pada irisan varietas.

[Penapisan](graph/screen.csv) mengevaluasi union dan mutual kNN pada k=5,10,15,20,25,30 dengan dan tanpa penghubung komponen dari pasangan valid terpendek. Seri dipecahkan dengan ID ASJP. Syarat utama ialah terhubung alami, derajat minimum 5 dan densitas ≤0,06. Maksimalkan Jaccard edge setelah mengeluarkan setiap konsep kelima, lalu utamakan edge lebih sedikit dan k lebih kecil. [Pilihan](graph/choice.json) union k=5 memiliki Jaccard 0,7121, 1.623 edge, tanpa isolat atau tambahan jembatan, densitas 0,01643, derajat min/median/maks 5/6/32 dan rasio maksimum terhadap rerata 4,39. Bobot max(10⁻¹², exp(−(d/σ)²)) memakai median jarak tetangga ke-5 σ=0,5730. Bobot tidak menyatakan persentase kesamaan.

## Representasi dan evaluasi

- [Fitur](learn/main/vocabulary.json) terdiri atas 12.123 unigram dan bigram token berindeks konsep, termasuk batas pada bigram. Frekuensi dinormalisasi L1 per bentuk, dirata-ratakan per konsep, lalu L2 per varietas. Konsep kosong tidak menyumbang fitur. Mask disimpan terpisah. SVD acak 128 dimensi dengan seed 42 diikuti L2. Identitas, geografi, jalur dan skor referensi tidak masuk fitur.
- [GraphSAGE](https://arxiv.org/abs/1706.02216) satu lapisan memakai tanh(X Ws + mean(tetangga) Wn + b), lalu L2 per baris, dimensi 64. Rata-rata tetangga tanpa bobot. Optimasi BCE pada 5 kali hasil kali dalam embedding, satu non-edge valid per edge, sampel tetap. Adam 0,006, penalti setengah L2 kuadrat berbobot 10⁻⁴ pada matriks, maksimal 100 epoch, patience 12. Loss validasi memilih epoch 12/11/9. Fit graf penuh terpisah memakai anggaran epoch tersebut. [Riwayat contoh](learn/main/GraphSAGE-0/train/history.json).
- FeatureOnly mempertahankan kapasitas dan objektif dengan |X| sebagai kanal kedua. FixedMean menjumlahkan 64 komponen pertama ternormalisasi dengan rerata tetangga lalu menormalisasi lagi. Lexical memakai koordinat dari matriks Gram fitur mentah yang mempertahankan geometri hingga galat numerik. Isolation Forest dapat berubah akibat rotasi sumbu.
- Node2Vec memakai walk berbobot orde dua (p=1, q=0,5), skip-gram dan satu worker. GraRep menggabungkan empat hop log-ratio positif, masing-masing 16 dimensi. SDNE memakai autoencoder 512/128/64 dan decoder simetris, 300 epoch, regularisasi ½·10⁻⁵Σ‖W‖². Galat absolut maksimum pada 484 turunan numerik 2,62×10⁻⁹. SDNE memasker pasangan tidak valid. Target rekonstruksi adjacency memperlakukan semua posisi valid yang tak terlihat sebagai nol, termasuk edge tersembunyi. Ini berbeda dari sampling BCE dan dapat merugikan SDNE.
- Seed model 0/1/2 dipasangkan dengan split 42/43/44. Lindungi maximum spanning tree, bagi 1.218/162/243 edge latih/validasi/uji dan jumlah non-edge valid sama, saling lepas. Encoder evaluasi memakai graf latih. Common Neighbors dan Adamic-Adar memakai adjacency latih biner. AUC dan AP dihitung atas 486 pasangan per split dengan proporsi positif 50%. Non-edge hanya berarti pasangan tidak terpilih. Semua node, skala graf, pemilihan topologi dan fitur leksikal berasal dari cohort yang sama. Evaluasi transduktif ini mengukur rekonstruksi graf turunan, tanpa validasi independen kekerabatan.
- Ward pada embedding penuh ternormalisasi memilih silhouette maksimum K=4–60, diperluas hingga 120 atau turun ke 2 bila menyentuh batas. Lexical tetap di batas 120 sehingga optimum global belum diketahui. UPGMA memakai rata-rata antarpasangan teramati pada LDND dan silhouette teramati, tanpa imputasi. DB dan CH tidak diterapkan pada matriks ini. [Kurva K](analysis/sweep.csv).
- [Prediksi](analysis/predictions.csv) dan [hash](analysis/freeze.json) disimpan sebelum evaluasi Glottolog. Jalur harus lebih panjang dari kedalaman d dan grup harus memiliki ≥5 anggota. Pada d3, 422 varietas dalam 16 grup memenuhi syarat. Pada d4 dan d5, masing-masing 381/24 dan 297/26. [Evaluasi eksternal](analysis/external.csv) menggunakan populasi berbeda antarkedalaman.

## Hasil utama

| Model | AUC ± SD | AP | Silhouette | NMI d3 | ARI d3 | ARI antar-seed | Detik penuh |
|---|---:|---:|---:|---:|---:|---:|---:|
| GraphSAGE |0,9581 ± 0,0062|0,9602|0,2901|0,7707|0,3951|0,7214|0,080|
| FeatureOnly |0,9490 ± 0,0082|0,9541|0,2261|0,6967|0,1614|0,6727|0,197|
| FixedMean |0,9665 ± 0,0057|0,9644|0,4119|0,7686|0,3767|—|0,009|
| Lexical |0,9228 ± 0,0097|0,9280|0,1155|0,7074|0,1821|—|0,048|
| Node2Vec |0,9485 ± 0,0044|0,9537|0,3570|0,7810|0,3843|0,8625|5,857|
| GraRep |0,9437 ± 0,0063|0,9472|0,5856|0,7647|0,5056|0,9951|0,089|
| SDNE |0,8829 ± 0,0269|0,8853|0,3931|0,7557|0,3465|0,6839|8,850|
| UPGMA |—|—|0,1311|0,7014|0,3588|—|—|
| Common Neighbors |0,8682 ± 0,0056|0,8618|—|—|—|—|—|
| Adamic-Adar |0,8700 ± 0,0054|0,8711|—|—|—|—|—|

[Per split](learn/link.csv) · [Klaster per seed, DB dan CH](analysis/clustering.csv) · [Rerata dan SD sampel](analysis/benchmark.csv) · [Diagnostik](learn/diagnostics.csv)

Tanda — menunjukkan ukuran yang tidak diterapkan atau tidak dicatat. Semua skor internal utama memakai 445 varietas. Tiga seed untuk lima model stokastik, satu partisi penuh untuk tiap kontrol deterministik, tiga split untuk seluruh metode rekonstruksi. GraphSAGE menghasilkan 47/40/59 klaster, DB rerata 1,432 dan CH 20,264. ARI d3 0,3951 ± 0,0807 dan AP 0,9602 ± 0,0092. Silhouette dari ruang berbeda tidak dapat dipakai sendiri untuk menentukan pemenang. Tiga pengulangan berpasangan belum memisahkan pengaruh seed dari split atau memberi kepastian statistik.

[Mesin](environment.json) Windows 11, Intel x64, 14 prosesor logis, RAM 31,5 GiB, satu thread BLAS. Detik penuh merupakan rerata waktu encode beserta diagnostik, di luar persiapan fitur bersama, klaster dan evaluasi. [Pilot](learn/pilot.json) GraphSAGE seed 0 mencatat 0,091 detik, RSS proses sekitar 162 MiB, rank numerik 64, total varians 0,977, korelasi derajat dengan kosinus lokal 0,031. Kosinus rata-rata tetangga naik dari 0,685 ke 0,773 pada dua lapisan. Tidak tampak keruntuhan representasi pada pengukuran ini. Peningkatan kosinus tetap perlu diawasi.

![Benchmark](export/benchmark.png)

## Pencilan dan ketahanan hasil

LOF (20 tetangga Euclidean) dan Isolation Forest (150 pohon) menghasilkan skor kontinu terpisah, dengan arah dibalik agar nilai besar berarti makin terpencil. Ikatan skor mengikuti urutan tetap. Ambang 5% dibulatkan ke atas menjadi 23, diuji pula 1% dan 10%. [Sensitivitas](analysis/thresholds.csv) mencatat ambang, korelasi terhadap derajat dan cakupan. Untuk LOF GraphSAGE seed 0, cakupan kandidat 85,00% dibanding 89,14% keseluruhan dan korelasi skor terhadap derajat −0,266. Periksa kelengkapan daftar kata sebelum menafsirkan peringkat.

Pada [tiga pasangan seed](export/seed_stability.csv), Spearman LOF/IF sebesar 0,693/0,210 dan Jaccard 23 teratas 0,438/0,023. Hanya satu varietas masuk kedua daftar pada seed 0. Dari 97 varietas yang pernah terpilih, 12 konsisten di LOF dan nol konsisten di IF. Seed IF ikut berubah bersama embedding. Tidak tersedia label kebenaran pencilan. [Margin centroid](analysis/reference_only.csv) memakai grup d3 yang memenuhi syarat dan mengeluarkan titik sendiri sebelum menghitung centroid. Lima persen terbawah merupakan analisis selisih terhadap referensi yang terpisah.

**Contoh penelusuran.** ACEH (achi1257) memiliki 37 konsep dan peringkat LOF 12/9/10. Tetangga terdekat ORANG_SELETAR berbagi 30 konsep, LDND 0,68050. Untuk konsep 1, bentuk lon (ACEH-1-1, Source 59) dan kima (ORANG_SELETAR-1-1, Source 8052) menghasilkan edit ternormalisasi 1. [Kartu bukti](export/evidence.json) menyimpan seluruh tetangga dan rincian 40 konsep untuk tiga terdekat, terhubung ke [bentuk](export/forms.json). Contoh ini deskriptif. Ia tidak mengatribusikan skor model ke satu kata ataupun membuktikan kontak atau peminjaman.

[Modus](export/modes.csv) menghitung dukungan per varietas teramati, mencatat semua pemenang seri (599 dari 1.880 baris) dan membiarkan proporsi kosong bila tidak ada data. Modus tidak mengukur keawetan temporal.

![Klaster dan dua detektor pada seed yang sama](export/clusters.png)

| Perubahan tunggal vs GraphSAGE seed 0 | ARI partisi | ρ LOF | Jaccard LOF | ρ IF | Jaccard IF |
|---|---:|---:|---:|---:|---:|
| k=10 |0,802|0,694|0,353|0,365|0,150|
| Penghapusan acak 10% |0,784|0,569|0,278|0,192|0,022|
| 32 konsep |0,631|0,619|0,484|0,294|0,045|
| LDN |0,853|0,722|0,533|0,507|0,122|
| Dua lapisan |0,773|0,683|0,484|0,318|0,022|

[Perbandingan lengkap](analysis/stability.csv) memakai satu pengulangan tiap perubahan, 445 varietas tetap dan Jaccard 23 teratas. Penghapusan acak seed 42 menurunkan cakupan ke 80,40% dan pasangan valid ke 95.614. Pada 32 konsep, cakupan relatif 91,16% dan 97.620 pasangan valid. Pengujian ini hanya mengukur sensitivitas lokal.

![Stabilitas](export/stability.png)

### Uji delapan konsep dan simpulan

ID 12, 23, 34, 44, 54, 72, 85 dan 100 dikeluarkan dari fitur dan graf varian 32 konsep. Pada delapan konsep itu, ambang empat konsep bersama memberi 94.982 pasangan valid. [Irisan evaluasi](analysis/held.json) mencakup 93.925 pasangan dari 443 varietas. Spearman terhadap LDND delapan konsep sebesar 0,118 untuk jarak kosinus GraphSAGE dan 0,586 untuk LDND langsung 32 konsep. Pemilihan cohort dan penapisan topologi sudah melibatkan seluruh konsep. Angka ini eksploratif dan pasangan tidak independen.

Dengan demikian pembelajaran pesan memberi sinyal tambahan terhadap kontrol FeatureOnly pada beberapa ukuran, tetapi belum ada dasar untuk memilih GraphSAGE sebagai metode unggul universal. Prioritas penelitian berikutnya ialah pembagian konsep berulang dengan seleksi terpisah, pemisahan seed detektor dari seed encoder, serta telaah linguistik independen untuk kandidat konsisten. Hasil ini tidak menetapkan silsilah, sejarah migrasi atau validitas suatu bahasa.
