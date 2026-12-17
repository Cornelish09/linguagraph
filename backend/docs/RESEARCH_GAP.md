# Literatur dan pertanyaan riset LinguaGraph v1.0

Penelusuran terarah diperbarui pada 17 Desember 2026. Status artikel di Scopus dan kuartil seluruh venue **UNVERIFIED**. Penelusuran ini belum sistematis. Jika sumber tidak menyajikan DOI artikel, gunakan tautan arsip resmi.

## Studi paling dekat (wajib dibaca dahulu)
| ID | Publikasi dan sumber | Yang sudah dilakukan | Implikasi/gap yang perlu diuji pada project |
|---|---|---|---|
| R01 | Nasution, A. H., & Murakami, Y. (2019). Visualizing Language Lexical Similarity Clusters: A Case Study of Indonesian Ethnic Languages. JDSA 2(2), 49–59. [PDF jurnal](https://repository.uir.ac.id/21150/1/J8.pdf). DOI tercetak 10.34818/JDSA.2019.2.23, registrasi Crossref belum terkonfirmasi (404). | Graf tak berarah dari matriks kemiripan ASJP, connected components dengan threshold, website eksplorasi dinamis, contoh 119 bahasa. | Ini prior art langsung. Graf bahasa, clustering dan website interaktif BUKAN kebaruan sendiri. Uji manfaat embedding spasial dan stabilitas anomali tanpa label, bukan sekadar jumlah node lebih besar. |
| R02 | Nasution, A. H., Murakami, Y., & Ishida, T. (2019). Generating similarity cluster of Indonesian languages with semi-supervised clustering. IJECE 9(1), 531–538. https://doi.org/10.11591/ijece.v9i1.pp531-538 | [Naskah](https://repository.uir.ac.id/21141/1/J2.pdf) menggunakan hierarki dan k-means semi-supervised untuk mengevaluasi kestabilan klaster. | Pembanding penting untuk klaim clustering. Kita mempertahankan training/penentuan klaster tanpa label dan menguji stabilitas antar seed/parameter/konsep. |
| R03 | Wichmann, Holman, Bakker & Brown (2010). Evaluating linguistic distance measures. Physica A. https://doi.org/10.1016/j.physa.2010.05.011 | Membandingkan LDN dan LDND dengan mempertimbangkan kemiripan kebetulan dan kelengkapan data. | Gunakan sebagai landasan validasi jarak; uji dampak pilihan sinonim, penyebut, dan missingness sebelum memaknai anomali. |
| R04 | Jäger (2018). Global-scale phylogenetic linguistic inference from lexical resources. Scientific Data 5, 180189. https://doi.org/10.1038/sdata.2018.189 | Matriks jarak/karakter dan analisis filogenetik pada 6.892 varietas ASJP; juga cognate clustering dengan supervised classifier. | Kemiripan leksikal tidak membuktikan kekerabatan; tujuan kita exploratory embedding dan outlier, bukan rekonstruksi pohon historis. |
| R05 | Gray, Drummond & Greenhill (2009). Language phylogenies reveal expansion pulses and pauses in Pacific settlement. Science 323, 479–483. https://doi.org/10.1126/science.1166858 | Filogeni Bayesian 400 bahasa Austronesia dari data leksikal. | Referensi linguistik historis, bukan pembanding performa langsung. Jangan menafsirkan graf kedekatan sebagai sejarah migrasi. |
| R06 | Greenhill, Blust & Gray (2008). The Austronesian Basic Vocabulary Database: From Bioinformatics to Lexomics. Evolutionary Bioinformatics. https://doi.org/10.4137/EBO.S893 | Dataset kosakata Austronesia terkurasi. | Kandidat validasi eksternal setelah harmonisasi konsep/Glottocode dan pemeriksaan data yang tumpang tindih. Jangan gabungkan otomatis. |
| R07 | List et al. (2022). Lexibank, a public repository of standardized wordlists with computed phonological and lexical features. Scientific Data 9, 316. https://doi.org/10.1038/s41597-022-01432-0 | Standardisasi transkripsi dan ekstraksi fitur fonologis/leksikal. | Landasan fitur node linguistik; tidak perlu menambah data sekarang. |
| R08 | Blum et al. (2025). Lexibank 2: pre-computed features for large-scale lexical data. Open Research Europe 5, 126, v2. https://doi.org/10.12688/openreseurope.20216.2 | Standardisasi fonetik, referensi konsep, provenance bentuk kata, pemilihan satu varietas representatif. | Desain fitur dan traceability per bentuk kata; referensi terbaru. |
| R09 | Törö, Suni & Šimko. Neighbors and relatives: How do speech embeddings reflect linguistic connections across the world? (2025). PLOS ONE. https://doi.org/10.1371/journal.pone.0330755 | Clustering bahasa dari embedding rekaman suara; analisis hubungan linguistik dan visualisasi jaringan. | Jangan mengklaim embedding bahasa belum pernah diteliti. Modalitas kita transkripsi leksikal, bukan audio. |
| R10 | Nasution, Fitri, Saian, Monika & Badruddin. Determining Intermediary Closely Related Languages to Find a Mediator for Intertribal Conflict Resolution (2022). Information 13(12), 557. https://doi.org/10.3390/info13120557 | Knowledge graph kemiripan bahasa dan pathfinding untuk bahasa perantara. | Aplikasi graf bahasa nyata sudah ada; tidak boleh mengklaim first language graph platform. Tujuan kita eksplorasi ilmiah, bukan rekomendasi mediator. |

## Metode Graph Machine Learning
| ID | Referensi | Pemakaian |
|---|---|---|
| R11 | Grover & Leskovec (2016), node2vec: Scalable Feature Learning for Networks, KDD. https://doi.org/10.1145/2939672.2939754 | Baseline random walk dan skip-gram. |
| R12 | Cao, Lu & Xu (2015), GraRep: Learning Graph Representations with Global Structural Information, CIKM. https://doi.org/10.1145/2806416.2806512 | Baseline faktorisasi multi-hop. |
| R13 | Wang, Cui & Zhu (2016), Structural Deep Network Embedding, KDD. https://doi.org/10.1145/2939672.2939753 | Baseline deep autoencoder struktur graf. |
| R14 | Hamilton, Ying & Leskovec (2017), Inductive Representation Learning on Large Graphs, NeurIPS. https://papers.nips.cc/paper/2017/hash/5dd9db5e033da9c6fb5ba83c7a7ebea9-Abstract.html | Model utama GraphSAGE mean dengan objective unsupervised; hubungan langsung dengan materi Spatial GNN. |
| R15 | Veličković et al. (2019), Deep Graph Infomax, ICLR. https://arxiv.org/abs/1809.10341 | Alternatif contrastive unsupervised, bukan wajib ditambahkan. |
| R16 | Kim, Lee, Shin & Lim. Graph Anomaly Detection With Graph Neural Networks: Current Status and Challenges (2022), IEEE Access. https://doi.org/10.1109/ACCESS.2022.3211306 | Landasan taksonomi dan interpretasi anomali graf. |
| R17 | Ma, Wu, Xue, Yang, Zhou, Sheng, Xiong & Akoglu. A Comprehensive Survey on Graph Anomaly Detection With Deep Learning (online 2021; issue 2023), IEEE TKDE. https://doi.org/10.1109/TKDE.2021.3118815 | Definisi masalah, ancaman validitas dan arah evaluasi anomali. |
| R18 | Song, Niu & Lei. A Brief Survey on Graph Anomaly Detection (2024), Procedia Computer Science 242, 1263–1270. https://doi.org/10.1016/j.procs.2024.08.145 | Tinjauan terbaru metode deteksi graf; bukan klaim bukti efektivitas untuk bahasa. |

## Sumber metode dan pembanding tambahan

- R19 · Chen, Biswas & Bjerva (2023), [Colex2Lang: Language Embeddings from Semantic Typology](https://aclanthology.org/2023.nodalida-1.67/), NoDaLiDa, 673–684. DOI tidak tercantum pada ACL Anthology. Ko-leksifikasi sudah digunakan untuk representasi bahasa. Di sini inputnya urutan simbol per konsep dan graf LDND.
- R20 · Brown, Holman, Wichmann & Velupillai (2008), [Automated classification of the world’s languages: a description of the method and preliminary results](https://doi.org/10.1524/stuf.2008.0026), STUF. Lihat pula [konvensi ASJPcode](https://asjp.clld.org/help).
- R21 · Holman dkk. (2011), [Automated Dating of the World’s Language Families Based on Lexical Similarity](https://doi.org/10.1086/662127), International Journal of American Linguistics. R03, R20 dan R21 memberi konteks perhitungan jarak. Eksperimen ini tidak menaksir usia pemisahan bahasa.
- R22 · Breunig, Kriegel, Ng & Sander (2000), [LOF: Identifying Density-Based Local Outliers](https://doi.org/10.1145/335191.335388), ACM SIGMOD Record. Kepadatan lokal di ruang embedding.
- R23 · Liu, Ting & Zhou (2008), [Isolation Forest](https://doi.org/10.1109/ICDM.2008.17), IEEE ICDM. Isolasi melalui partisi acak. Kedua detektor digunakan pada embedding dan dievaluasi secara terpisah.
- R14 memiliki [versi arXiv](https://arxiv.org/abs/1706.02216). Gunakan prosiding untuk sitasi GraphSAGE. R15 juga menggunakan sumber konferensi. DOI prosiding kedua artikel tidak dikonfirmasi.

## Pertanyaan dan hasil yang mempersempit gap

R01 dan R02 sudah membahas graf, klaster bahasa Indonesia, visualisasi dan stabilitas. R09 dan R19 membahas representasi bahasa dengan modalitas berbeda. R14 dan R16–R18 menyediakan landasan metode. Dalam cakupan ini, kontribusi yang dapat diuji ialah pemisahan manfaat agregasi tetangga dari fitur dan objektif, disertai pengukuran stabilitas peringkat pencilan serta bukti kata yang dapat diperiksa.

1. **Berapa tambahan manfaat agregasi terlatih?** Dalam [benchmark](../experiments/linguagraph-v1-001/analysis/benchmark.csv), GraphSAGE mengungguli FeatureOnly secara deskriptif untuk AUC dan ARI eksternal. Agregasi tetap memberi AUC lebih besar dan GraRep memberi ARI eksternal serta stabilitas partisi lebih besar. Tiga seed belum membuktikan keunggulan umum.
2. **Apakah sinyal berpindah ke konsep lain?** Pada [pemisahan 32/8](../experiments/linguagraph-v1-001/analysis/held.json), korelasi GraphSAGE lebih rendah daripada jarak langsung. Cohort dan pemilihan k menggunakan informasi dari keseluruhan konsep. Uji lanjutan memerlukan beberapa pembagian luar dengan seleksi di dalam setiap pembagian.
3. **Apakah kandidat dapat diperiksa kembali?** [Stabilitas](../experiments/linguagraph-v1-001/export/seed_stability.csv) LOF lebih tinggi daripada Isolation Forest pada GraphSAGE. Kandidat dapat ditelusuri ke ID bentuk ASJP. Belum ada validasi oleh ahli bahasa atau bukti sebab historis.

Kebaruan absolut, generalisasi ke varietas baru dan efektivitas untuk deteksi kontak belum terbukti. Perlu pemeriksaan sitasi maju dan mundur serta replikasi independen.

## Protokol pencarian lanjutan (untuk Scopus)
Gunakan TITLE-ABS-KEY dengan kombinasi berikut; catat tanggal, jumlah hasil, database, DOI, deduplikasi, inclusion/exclusion, metode, jenis data, baseline, evaluasi, keterbatasan. Jangan mengarang jumlah hasil.
- `(ASJP OR "lexical distance" OR "lexical similarity") AND (Austronesian OR Indonesia* OR Nusantara) AND (graph OR cluster*)`
- `("graph neural network" OR GraphSAGE OR "graph embedding") AND ("language similarity" OR "linguistic distance" OR "lexical similarity")`
- `(unsupervised OR "self-supervised") AND ("graph anomaly detection" OR "node anomaly") AND (linguistic* OR lexical OR phonetic*)`
- `(ASJP OR Lexibank) AND (missing* OR robust* OR bootstrap OR stability OR "language contact")`
Prioritaskan 2021–2026 untuk perkembangan terkini, tetapi pertahankan karya seminal dan penelitian paling dekat 2019. Evaluasi abstract/full text sebelum menyatakan gap final. Tidak ada akses pencarian Scopus berlangganan dalam tahap ini; verifikasi kuartil dan novelty masih pekerjaan berikutnya.

## Atribusi data

Wichmann, Holman, Brown, Dryer & Ran (ed., 2025), [ASJP v21](https://doi.org/10.5281/zenodo.16736409), [CLDF](https://github.com/lexibank/asjp/tree/v21). Hammarström, Forkel, Haspelmath & Bank, [Glottolog 5.4](https://zenodo.org/records/24104033). Keduanya [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Data disaring, diberi token, diselaraskan dan diturunkan menjadi fitur, jarak, graf dan analisis. Lihat [manifest sumber](../experiments/linguagraph-v1-001/provenance.json) dan [referensi bentuk](../data/asjp/v21-reference/sources.bib). Identitas berkas Glottolog yang digunakan Devika tetap terbuka.
