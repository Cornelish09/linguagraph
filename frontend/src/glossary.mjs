// Shared scientific glossary, adaptive module labels, and optional guided exploration rail.
// Single source of truth so terminology never contradicts across Discover and Explore.

export const glossary = {
  node: {
    term: "Node (titik)",
    short: "Satu varietas bahasa yang direpresentasikan sebagai titik dalam graf.",
    detail:
      "Dalam eksperimen linguagraph-v1-001 terdapat 445 node yang masing-masing mewakili satu daftar kata ASJP per Glottocode unik.",
  },
  edge: {
    term: "Edge (garis hubungan)",
    short: "Garis yang menghubungkan dua bahasa berdasarkan aturan graf kNN.",
    detail:
      "Edge dibentuk dari pasangan valid dengan jarak LDND terkecil. Ketiadaan edge bukan berarti dua bahasa tidak punya kemiripan kosakata, melainkan keduanya tidak masuk tetangga k terdekat.",
  },
  knn: {
    term: "kNN (tetangga terdekat)",
    short: "Cara membangun graf dengan memilih k bahasa berjarak leksikal paling dekat.",
    detail:
      "Aturan union menghubungkan dua bahasa jika salah satu memilih yang lain; aturan mutual mewajibkan keduanya saling memilih. Graf riset memakai union k = 5.",
  },
  ldn: {
    term: "LDN",
    short: "Rata-rata perbedaan simbol kata pada konsep yang sama antara dua bahasa.",
    detail:
      "Levenshtein Distance Normalized: jumlah operasi edit (ganti, sisip, hapus) dibagi panjang kata terpanjang, lalu dirata-ratakan pada seluruh konsep bersama. Nilai lebih kecil berarti lebih dekat.",
  },
  ldnd: {
    term: "LDND",
    short: "Jarak leksikal yang menormalkan LDN terhadap kemiripan kebetulan lintas makna.",
    detail:
      "Levenshtein Distance Normalized Divided: LDN dibagi rata-rata jarak antar konsep berbeda. Nilai lebih kecil berarti lebih dekat, bukan persentase kemiripan, dan secara matematis dapat melebihi 1.",
  },
  bobot: {
    term: "Bobot Gaussian",
    short: "Nilai 0 sampai 1 untuk memberi kekuatan relatif pada garis graf.",
    detail:
      "Dihitung dengan exp(−(d/σ)²) memakai skala σ dari median jarak tetangga ke-k. Bobot bukan persentase kemiripan bahasa.",
  },
  embedding: {
    term: "Embedding",
    short: "Ringkasan numerik suatu bahasa dalam bentuk daftar angka (vektor).",
    detail:
      "Model pembelajaran mesin merangkum ciri kosakata dan posisi graf ke vektor berdimensi tetap (misalnya 64 angka) agar komputer dapat mengukur kedekatan dan membentuk kelompok.",
  },
  pca: {
    term: "PCA",
    short: "Cara memproyeksikan vektor berdimensi tinggi ke layar 2D atau 3D.",
    detail:
      "Principal Component Analysis memilih sumbu dengan sebaran terbesar untuk tampilan visual. Proyeksi ini hanya menangkap sebagian varians sehingga jarak di layar tidak selalu sama persis dengan jarak asli.",
  },
  klaster: {
    term: "Klaster (kelompok)",
    short: "Kelompok bahasa dengan pola representasi numerik yang serupa menurut algoritma.",
    detail:
      "Klaster dibentuk secara tanpa label (unsupervised) dari embedding atau LDND. Klaster algoritma bukan klasifikasi silsilah atau kekerabatan resmi.",
  },
  lof: {
    term: "LOF (Local Outlier Factor)",
    short: "Metode yang mencari titik yang lebih renggang dibandingkan tetangga dekatnya.",
    detail:
      "Membandingkan kepadatan lokal suatu bahasa terhadap kepadatan 20 tetangga Euclidean terdekat di ruang embedding. Skor lebih tinggi berarti lebih terpencil, bukan probabilitas atau penilaian keaslian bahasa.",
  },
  iforest: {
    term: "Isolation Forest",
    short: "Metode yang mengukur seberapa cepat suatu titik dapat dipisahkan dengan pembagian acak.",
    detail:
      "Menggunakan 150 pohon partisi acak pada ruang embedding. Hasilnya sensitif terhadap seed acak sehingga perlu dibaca bersama stabilitas antar-seed.",
  },
  auc: {
    term: "AUC rekonstruksi edge",
    short: "Kemampuan model membedakan pasangan yang terhubung di graf dari yang tidak terhubung.",
    detail:
      "Area Under ROC Curve pada split uji seimbang (edge vs non-edge valid). AUC mengukur rekonstruksi graf turunan, bukan akurasi kemiripan bahasa secara umum.",
  },
  ap: {
    term: "Average Precision (AP)",
    short: "Ketepatan peringkat model saat memprioritaskan pasangan yang memang terhubung di graf.",
    detail:
      "Dihitung pada pasangan uji seimbang yang sama dengan AUC. Nilai lebih tinggi berarti peringkat rekonstruksi edge lebih presisi.",
  },
  ari: {
    term: "ARI (Adjusted Rand Index)",
    short: "Ukuran kesesuaian dua pengelompokan setelah memperhitungkan kecocokan kebetulan.",
    detail:
      "Dipakai untuk membandingkan klaster model terhadap grup referensi Glottolog kedalaman d3 (evaluasi pasca-pembekuan) maupun konsistensi antar-seed. ARI bukan akurasi klasifikasi.",
  },
  nmi: {
    term: "NMI",
    short: "Seberapa banyak informasi yang sama antara klaster model dan grup referensi.",
    detail:
      "Normalized Mutual Information pada grup Glottolog d3 yang memenuhi syarat minimal 5 anggota. Dihitung setelah prediksi dibekukan.",
  },
  silhouette: {
    term: "Silhouette",
    short: "Seberapa rapat titik dalam satu klaster dibanding jaraknya ke klaster lain.",
    detail:
      "Berkisar dari −1 sampai 1. Karena bergantung pada geometri ruang tiap model, Silhouette saja tidak cukup untuk menentukan pemenang lintas metode.",
  },
  db: {
    term: "Davies–Bouldin",
    short: "Rasio sebaran dalam klaster terhadap jarak antar-klaster (lebih rendah lebih baik).",
    detail:
      "Nilai yang makin kecil menandakan klaster lebih rapat dan saling terpisah dalam ruang embedding model tersebut.",
  },
  ch: {
    term: "Calinski–Harabasz",
    short: "Perbandingan pemisahan antar-klaster terhadap sebaran di dalam klaster.",
    detail:
      "Nilai lebih tinggi berarti rasio varians antar-klaster terhadap dalam-klaster lebih besar pada ruang model terkait.",
  },
  glottocode: {
    term: "Glottocode",
    short: "Kode identitas baku untuk satu varietas atau bahasa di katalog Glottolog.",
    detail:
      "Contoh: achi1257 untuk Aceh. Dipakai untuk memastikan setiap varietas unik dan menelusuri metadata referensi tanpa masuk ke fitur pelatihan.",
  },
  asjpcode: {
    term: "ASJPcode",
    short: "Sistem transkripsi fonetik ringkas berbasis karakter ASCII untuk membandingkan bunyi kata.",
    detail:
      "Peka huruf besar/kecil (misalnya N dan n melambangkan bunyi berbeda). Ini bukan ejaan resmi bahasa dan bukan rekaman suara.",
  },
  counterfactual: {
    term: "Simulasi counterfactual",
    short: "Uji 'bagaimana jika' dengan mengubah bobot α atau β tanpa melatih ulang model.",
    detail:
      "Memakai fitur dan bobot GraphSAGE terlatih yang sudah ada agar pengguna melihat pengaruh tetangga secara langsung. Nilai α = β = 1 merekonstruksi vektor riset aktual.",
  },
  cakupan: {
    term: "Cakupan konsep",
    short: "Jumlah konsep dari 40 kata dasar yang tercatat untuk suatu varietas.",
    detail:
      "Data yang belum lengkap dapat memengaruhi jarak dan peringkat pencilan, sehingga cakupan perlu selalu diperiksa sebelum menarik kesimpulan.",
  },
};

// Adaptive navigation & page labels — URL hashes never change.
export const moduleMeta = {
  overview: {
    researchLabel: "Ringkasan",
    guidedLabel: "Temuan riset",
    researchTitle: "Ringkasan riset",
    guidedTitle: "Apa yang ditemukan penelitian ini?",
  },
  languages: {
    researchLabel: "Varietas",
    guidedLabel: "Jelajahi bahasa",
    researchTitle: "Penjelajah varietas",
    guidedTitle: "Cari bahasa Nusantara",
  },
  graph: {
    researchLabel: "Graf 3D",
    guidedLabel: "Jaringan bahasa",
    researchTitle: "Jaringan bahasa",
    guidedTitle: "Jaringan kemiripan bahasa",
  },
  atlas: {
    researchLabel: "Atlas",
    guidedLabel: "Peta bahasa",
    researchTitle: "Atlas linguistik",
    guidedTitle: "Peta persebaran data",
  },
  lexical: {
    researchLabel: "Kosakata",
    guidedLabel: "Bandingkan kata",
    researchTitle: "Laboratorium kosakata",
    guidedTitle: "Bandingkan kosakata dua bahasa",
  },
  knn: {
    researchLabel: "Lab kNN",
    guidedLabel: "Lab tetangga",
    researchTitle: "Laboratorium kNN",
    guidedTitle: "Bagaimana garis hubungan terbentuk?",
  },
  gnn: {
    researchLabel: "Studio GNN",
    guidedLabel: "Cara GNN belajar",
    researchTitle: "Spatial GNN Studio",
    guidedTitle: "Cara komputer belajar dari tetangga",
  },
  embedding: {
    researchLabel: "Embedding",
    guidedLabel: "Ruang representasi",
    researchTitle: "Ruang embedding",
    guidedTitle: "Peta representasi model",
  },
  cluster: {
    researchLabel: "Klaster",
    guidedLabel: "Kelompok bahasa",
    researchTitle: "Klaster bahasa",
    guidedTitle: "Kelompok pola kosakata",
  },
  anomaly: {
    researchLabel: "Pencilan",
    guidedLabel: "Pola tidak biasa",
    researchTitle: "Observatorium pencilan",
    guidedTitle: "Bahasa berpola tidak biasa",
  },
  benchmark: {
    researchLabel: "Benchmark",
    guidedLabel: "Bandingkan metode",
    researchTitle: "Benchmark ilmiah",
    guidedTitle: "Metode mana yang bekerja lebih baik?",
  },
  method: {
    researchLabel: "Metodologi",
    guidedLabel: "Tentang riset",
    researchTitle: "Metodologi & data",
    guidedTitle: "Tentang data, metode & batasannya",
  },
};

export const explorationSteps = [
  {
    id: "languages",
    short: "Pilih bahasa",
    prompt: "Cari satu bahasa yang kamu kenal untuk mulai menelusuri datanya.",
  },
  {
    id: "graph",
    short: "Lihat jaringan",
    prompt: "Lihat posisi bahasa pilihanmu dan siapa saja tetangga grafnya.",
  },
  {
    id: "lexical",
    short: "Bandingkan kata",
    prompt: "Periksa contoh kosakata yang sama, mirip, dan berbeda antarbahasa.",
  },
  {
    id: "knn",
    short: "Uji tetangga",
    prompt: "Coba ubah jumlah tetangga (k) dan lihat bagaimana jaringan berubah.",
  },
  {
    id: "gnn",
    short: "Cara GNN belajar",
    prompt: "Ikuti 7 tahap saat GraphSAGE merangkum informasi dari tetangga.",
  },
  {
    id: "cluster",
    short: "Lihat kelompok",
    prompt: "Periksa bahasa lain yang berada satu kelompok dengan pilihanmu.",
  },
  {
    id: "anomaly",
    short: "Pola tidak biasa",
    prompt: "Tinjau kandidat pencilan beserta bukti kosakata dan kelengkapannya.",
  },
  {
    id: "benchmark",
    short: "Bandingkan metode",
    prompt: "Pilih pertanyaan riset untuk membandingkan kinerja tiap metode.",
  },
];

export const benchmarkQuestions = [
  {
    id: "reconstruct",
    label: "Rekonstruksi hubungan graf",
    question: "Metode mana yang paling baik memulihkan garis hubungan graf?",
    metric: "auc",
  },
  {
    id: "separate",
    label: "Keterpisahan kelompok",
    question: "Metode mana yang menghasilkan kelompok paling terpisah?",
    metric: "silhouette",
  },
  {
    id: "reference",
    label: "Kesesuaian referensi",
    question: "Metode mana yang paling selaras dengan klasifikasi referensi?",
    metric: "ari",
  },
  {
    id: "stability",
    label: "Stabilitas antar-seed",
    question: "Seberapa konsisten hasil pengelompokan ketika diulang?",
    metric: "pair",
  },
  {
    id: "outlier_stability",
    label: "Stabilitas pencilan LOF",
    question: "Seberapa konsisten kandidat pencilan LOF antar pengulangan?",
    metric: "lof_j5",
  },
];
