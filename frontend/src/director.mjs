// Choreographed Audio-Driven Ghost Director timeline synced to public/audio/story.mp3
// Measured duration: 185.23s (03:05.23) — calibrated to exact spoken syllable boundaries.

export const STORY_AUDIO_SRC = "./audio/story.mp3";
export const STORY_DURATION = 185.23;

export const storyChapters = [
  { id: "intro", num: 1, title: "Pembuka", route: "overview", start: 0.0, end: 21.1 },
  { id: "atlas", num: 2, title: "Peta", route: "atlas", start: 21.1, end: 42.8 },
  { id: "lexical", num: 3, title: "Kosakata", route: "lexical", start: 42.8, end: 65.7 },
  { id: "knn", num: 4, title: "Tetangga", route: "knn", start: 65.7, end: 86.7 },
  { id: "gnn", num: 5, title: "GraphSAGE", route: "gnn", start: 86.7, end: 111.2 },
  { id: "cluster", num: 6, title: "Kelompok", route: "cluster", start: 111.2, end: 131.0 },
  { id: "anomaly", num: 7, title: "Pencilan", route: "anomaly", start: 131.0, end: 154.6 },
  { id: "benchmark", num: 8, title: "Perbandingan", route: "benchmark", start: 154.6, end: 185.23 },
];

export const storySubtitles = [
  { start: 0.0, end: 7.9, text: "Pernah kepikiran nggak, di Nusantara ini ada ratusan bahasa daerah, tapi kok banyak kata yang terdengar mirip ya?" },
  { start: 8.2, end: 13.1, text: "Nah, lewat LinguaGraph, kita coba jawab itu pakai data." },
  { start: 13.4, end: 20.9, text: "Di peta ini ada 445 ragam bahasa yang kita hubungkan murni dari kemiripan kosakatanya." },

  { start: 21.1, end: 31.1, text: "Datanya kita ambil dari basis data terbuka ASJP, berisi 40 kata dasar sehari-hari — kayak air, mata, atau hidung." },
  { start: 31.3, end: 38.0, text: "Tapi uniknya nih, dua tempat yang letaknya sebelahan di peta, belum tentu lho kosakatanya mirip." },
  { start: 38.1, end: 42.6, text: "Sebaliknya, yang dipisah laut bisa aja malah nyambung." },

  { start: 42.8, end: 47.0, text: "Terus, gimana cara komputer ngukur mirip atau nggaknya dua kata?" },
  { start: 47.2, end: 55.2, text: "Coba lihat contoh Minangkabau dan Melayu ini. Untuk kata “mata”, Minang nyebutnya “mato” — cuma beda satu bunyi di ujung." },
  { start: 55.3, end: 58.4, text: "Di kata “hidung” pun polanya masih dekat." },
  { start: 58.6, end: 65.5, text: "Dari puluhan kata kayak gini, komputer ngitung skor jarak kata yang disebut LDND." },

  { start: 65.7, end: 72.9, text: "Begitu semua jarak kata dihitung, tiap bahasa kita suruh memilih 5 tetangga yang kosakatanya paling mirip." },
  { start: 73.0, end: 79.2, text: "Hasilnya, terbentuklah 1.623 garis jaringan kayak gini!" },
  { start: 79.3, end: 86.5, text: "Kalau aturannya kita perketat jadi harus saling pilih, lihat deh — jaringannya langsung terpecah-pecah." },

  { start: 86.7, end: 92.3, text: "Nah, di sinilah mesin pembelajarannya bekerja, namanya GraphSAGE." },
  { start: 92.4, end: 99.4, text: "Tanpa kita kasih bocoran silsilah bahasa sama sekali, tiap titik belajar mengenali dirinya lewat tetangga." },
  { start: 99.5, end: 105.5, text: "Lihat pulsa cahaya yang bergerak ke tengah itu — komputer lagi mengumpulkan ciri kata dari para tetangga," },
  { start: 105.6, end: 111.0, text: "merata-ratakannya, lalu merangkumnya jadi 64 angka." },

  { start: 111.2, end: 116.8, text: "Dari ringkasan angka tadi, komputer otomatis mengelompokkan bahasa yang polanya mirip." },
  { start: 116.9, end: 124.2, text: "Misalnya di kelompok ini, Minangkabau berkumpul bareng Melayu, Banjar, sampai Melayu Ambon." },
  { start: 124.3, end: 130.8, text: "Padahal sekali lagi, komputer cuma baca kemiripan bunyi kata, tanpa tahu lokasi pulaunya." },

  { start: 131.0, end: 137.8, text: "Kita juga mencari bahasa yang polanya paling menonjol sendiri — contohnya Mentawai di peringkat 1 ini." },
  { start: 137.9, end: 143.3, text: "Walaupun dekat Sumatra, kosakatanya cukup beda dari tetangganya." },
  { start: 143.4, end: 154.0, text: "Tapi kita nggak boleh asal menyimpulkan lho, karena tercatat datanya baru 28 dari 40 kata. Kelengkapan data tetap wajib dicek." },

  { start: 154.6, end: 159.5, text: "Terakhir, kita uji secara adil lawan metode lain." },
  { start: 159.6, end: 167.2, text: "Hasilnya, belajar lewat tetangga di GraphSAGE terbukti mengalahkan model yang cuma baca kata sendiri." },
  { start: 167.3, end: 175.4, text: "Tapi riset yang jujur nggak boleh pilih kasih: untuk menebak garis, FixedMean masih tipis di atas," },
  { start: 175.5, end: 180.2, text: "dan untuk kestabilan kelompok, GraRep paling konsisten." },
  { start: 180.5, end: 185.23, text: "Sekarang giliran kamu — coba cari bahasa daerahmu sendiri!" },
];

// Precision zero-scroll Cinema cues: EVERY selector is guaranteed 100% inside the 100dvh Cinema Stage!
export const storyCues = [
  // --- SCENE 1: PEMBUKA (0.0 – 21.1s) ---
  {
    id: "s1-open",
    at: 0.0,
    chapter: 0,
    variety: "MINANGKABAU",
    other: "MALAY",
    model: "GraphSAGE",
    seed: 0,
    label: "Globe Nusantara · 445 Bahasa",
    target: ".cinemaStage canvas",
    camAction: "reset",
  },
  {
    id: "s1-data",
    at: 8.4,
    chapter: 0,
    variety: "MINANGKABAU",
    label: "Fokus: Minangkabau",
    target: '[data-cinema="s1-focus"]',
    click: true,
    highlight: '[data-cinema="s1-focus"]',
    camAction: "rotate",
  },
  {
    id: "s1-kpis",
    at: 13.5,
    chapter: 0,
    label: "445 ragam · 40 kata · 1.623 garis",
    target: '[data-cinema="s1-kpis"]',
    highlight: '[data-cinema="s1-kpis"]',
  },

  // --- SCENE 2: PETA (21.1 – 42.8s) ---
  {
    id: "s2-open",
    at: 21.1,
    chapter: 1,
    variety: "MINANGKABAU",
    label: "Peta data ASJP (40 kata)",
    target: '[data-cinema="s2-minang"]',
    click: true,
    highlight: '[data-cinema="s2-concepts"]',
    camAction: "center",
  },
  {
    id: "s2-mentawai",
    at: 31.4,
    chapter: 1,
    variety: "MENTAWAI",
    label: "Klik: Pulau sebelah (Mentawai)",
    target: '[data-cinema="s2-mentawai"]',
    click: true,
    highlight: '[data-cinema="s2-card"]',
    camAction: "center",
  },
  {
    id: "s2-ocean",
    at: 38.1,
    chapter: 1,
    variety: "MINANGKABAU",
    label: "Klik: Jaringan lintas laut",
    target: '[data-cinema="s2-minang"]',
    click: true,
    highlight: '[data-cinema="s2-card"]',
    camAction: "reset",
  },

  // --- SCENE 3: KOSAKATA (42.8 – 65.7s) ---
  {
    id: "s3-open",
    at: 42.8,
    chapter: 2,
    variety: "MINANGKABAU",
    other: "MALAY",
    concept: "mata",
    showLdnd: false,
    label: "Bandingkan: Minangkabau ↔ Melayu",
    target: '[data-cinema="s3-mata"]',
  },
  {
    id: "s3-mata",
    at: 47.4,
    chapter: 2,
    concept: "mata",
    replayAlign: true,
    label: "Klik “mata”: mato vs mata",
    target: '[data-cinema="s3-mata"]',
    click: true,
    highlight: '[data-cinema="s3-board"]',
  },
  {
    id: "s3-hidung",
    at: 55.2,
    chapter: 2,
    concept: "hidung",
    replayAlign: true,
    label: "Klik “hidung”: iduaN vs hiduN",
    target: '[data-cinema="s3-hidung"]',
    click: true,
    highlight: '[data-cinema="s3-board"]',
  },
  {
    id: "s3-ldnd",
    at: 58.7,
    chapter: 2,
    showLdnd: true,
    label: "Skor jarak kata: LDND 0,386",
    target: '[data-cinema="s3-ldnd"]',
    highlight: '[data-cinema="s3-ldnd"]',
  },

  // --- SCENE 4: TETANGGA (65.7 – 86.7s) ---
  {
    id: "s4-open",
    at: 65.7,
    chapter: 3,
    variety: "MINANGKABAU",
    knnMode: "union",
    knnK: 5,
    label: "Union · k = 5 tetangga",
    target: '[data-cinema="s4-union"]',
    click: true,
  },
  {
    id: "s4-edges",
    at: 73.0,
    chapter: 3,
    label: "1.623 garis · 1 komponen utuh",
    target: '[data-cinema="s4-edges"]',
    highlight: '[data-cinema="s4-edges"]',
    camAction: "rotate",
  },
  {
    id: "s4-mutual",
    at: 79.4,
    chapter: 3,
    knnMode: "mutual",
    knnK: 3,
    label: "Klik: Mutual k = 3 (terpecah!)",
    target: '[data-cinema="s4-mutual"]',
    click: true,
    highlight: '[data-cinema="s4-stats"]',
  },
  {
    id: "s4-restore",
    at: 85.2,
    chapter: 3,
    knnMode: "union",
    knnK: 5,
    label: "Pulihkan Union k = 5",
    target: '[data-cinema="s4-union"]',
    click: true,
  },

  // --- SCENE 5: GRAPHSAGE (86.7 – 111.2s) ---
  {
    id: "s5-step1",
    at: 86.7,
    chapter: 4,
    variety: "MINANGKABAU",
    model: "GraphSAGE",
    seed: 0,
    gnnStep: 0,
    label: "Tahap 1: Pilih pusat",
    target: '[data-cinema="s5-step-0"]',
    click: true,
  },
  {
    id: "s5-step2",
    at: 92.6,
    chapter: 4,
    gnnStep: 1,
    label: "Tahap 2: Kenali 9 tetangga",
    target: '[data-cinema="s5-step-1"]',
    click: true,
  },
  {
    id: "s5-step3",
    at: 96.4,
    chapter: 4,
    gnnStep: 2,
    label: "Tahap 3: Baca fitur 128D",
    target: '[data-cinema="s5-step-2"]',
    click: true,
    highlight: '[data-cinema="s5-bars"]',
  },
  {
    id: "s5-pulse",
    at: 99.5,
    chapter: 4,
    gnnStep: 3,
    label: "Tahap 4: Pulsa kirim pesan!",
    target: '[data-cinema="s5-step-3"]',
    click: true,
    highlight: '[data-cinema="s5-stage-pill"]',
  },
  {
    id: "s5-mean",
    at: 105.4,
    chapter: 4,
    gnnStep: 4,
    label: "Tahap 5: Merata-ratakan pesan",
    target: '[data-cinema="s5-step-4"]',
    click: true,
  },
  {
    id: "s5-transform",
    at: 107.4,
    chapter: 4,
    gnnStep: 5,
    label: "Tahap 6: Transformasi bobot",
    target: '[data-cinema="s5-step-5"]',
    click: true,
  },
  {
    id: "s5-embed",
    at: 108.9,
    chapter: 4,
    gnnStep: 6,
    label: "Tahap 7: Ringkasan 64 angka!",
    target: '[data-cinema="s5-bars"]',
    click: true,
    highlight: '[data-cinema="s5-bars"]',
  },

  // --- SCENE 6: KELOMPOK (111.2 – 131.0s) ---
  {
    id: "s6-open",
    at: 111.2,
    chapter: 5,
    variety: "MINANGKABAU",
    model: "GraphSAGE",
    seed: 0,
    label: "Kelompok #1 · Tanpa label",
    target: '[data-cinema="s6-members"]',
    camAction: "rotate",
  },
  {
    id: "s6-malay",
    at: 117.2,
    chapter: 5,
    variety: "MALAY",
    label: "Anggota: Melayu",
    target: '[data-cinema="s6-peer-MALAY"]',
    click: true,
    highlight: '[data-cinema="s6-peer-MALAY"]',
  },
  {
    id: "s6-banjar",
    at: 119.5,
    chapter: 5,
    variety: "BANJARESE_MALAY",
    label: "Anggota: Banjar",
    target: '[data-cinema="s6-peer-BANJARESE_MALAY"]',
    click: true,
    highlight: '[data-cinema="s6-peer-BANJARESE_MALAY"]',
  },
  {
    id: "s6-ambon",
    at: 121.6,
    chapter: 5,
    variety: "AMBON_MALEIS",
    label: "Anggota: Melayu Ambon",
    target: '[data-cinema="s6-peer-AMBON_MALEIS"]',
    click: true,
    highlight: '[data-cinema="s6-peer-AMBON_MALEIS"]',
  },
  {
    id: "s6-nolabel",
    at: 124.4,
    chapter: 5,
    variety: "MINANGKABAU",
    label: "0 label pulau · murni bunyi kata",
    target: '[data-cinema="s6-badge"]',
    highlight: '[data-cinema="s6-badge"]',
    camAction: "rotate",
  },

  // --- SCENE 7: PENCILAN (131.0 – 154.6s) ---
  {
    id: "s7-open",
    at: 131.0,
    chapter: 6,
    variety: "MENTAWAI",
    model: "GraphSAGE",
    seed: 0,
    label: "Peringkat #1 LOF: Mentawai",
    target: '[data-cinema="s7-rank"]',
    highlight: '[data-cinema="s7-rank"]',
  },
  {
    id: "s7-diff",
    at: 138.0,
    chapter: 6,
    variety: "MENTAWAI",
    label: "Bandingkan contoh katanya",
    target: '[data-cinema="s7-evidence"]',
    highlight: '[data-cinema="s7-evidence"]',
    camAction: "rotate",
  },
  {
    id: "s7-coverage",
    at: 143.5,
    chapter: 6,
    variety: "MENTAWAI",
    label: "Cek cakupan: 28 / 40 kata (70%)",
    target: '[data-cinema="s7-coverage"]',
    click: true,
    highlight: '[data-cinema="s7-coverage"]',
  },

  // --- SCENE 8: PERBANDINGAN & FINALE (154.6 – 185.23s) ---
  {
    id: "s8-open",
    at: 154.6,
    chapter: 7,
    benchMetric: "auc",
    finale: false,
    label: "Uji adil lintas metode (AUC)",
    target: '[data-cinema="s8-tab-auc"]',
    click: true,
  },
  {
    id: "s8-sage",
    at: 159.7,
    chapter: 7,
    benchMetric: "auc",
    finale: false,
    label: "GraphSAGE > FeatureOnly",
    target: '[data-cinema="s8-row-GraphSAGE"]',
    highlight: '[data-cinema="s8-row-GraphSAGE"]',
  },
  {
    id: "s8-fixed",
    at: 169.8,
    chapter: 7,
    benchMetric: "auc",
    finale: false,
    label: "FixedMean unggul tipis (0,9665)",
    target: '[data-cinema="s8-row-FixedMean"]',
    highlight: '[data-cinema="s8-row-FixedMean"]',
  },
  {
    id: "s8-grarep",
    at: 175.4,
    chapter: 7,
    benchMetric: "pair",
    finale: false,
    label: "Klik: Stabilitas (GraRep #1)",
    target: '[data-cinema="s8-tab-pair"]',
    click: true,
    highlight: '[data-cinema="s8-row-GraRep"]',
  },
  {
    id: "s8-finale",
    at: 180.5,
    chapter: 7,
    finale: true,
    variety: "MINANGKABAU",
    label: "Giliran kamu: cari bahasamu!",
    target: '[data-cinema="s8-finder"] input',
    highlight: '[data-cinema="s8-finder"]',
  },
];

export function activeChapterAt(time) {
  for (let k = storyChapters.length - 1; k >= 0; k--) {
    if (time >= storyChapters[k].start) return k;
  }
  return 0;
}

export function activeSubtitleAt(time) {
  for (let k = storySubtitles.length - 1; k >= 0; k--) {
    const s = storySubtitles[k];
    if (time >= s.start && time <= s.end + 0.35) return s;
  }
  return null;
}

export function activeCueIndexAt(time) {
  let idx = -1;
  for (let k = 0; k < storyCues.length; k++) {
    if (time >= storyCues[k].at) idx = k;
    else break;
  }
  return idx;
}

export function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}
