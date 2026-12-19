// Choreographed Audio-Driven Ghost Director timeline synced to public/audio/story.mp3
// Measured duration: 185.23s (03:05.23) — calibrated to exact ffmpeg speech boundaries.

export const STORY_AUDIO_SRC = "./audio/story.mp3";
export const STORY_DURATION = 185.23;

export const storyChapters = [
  { id: "intro", num: 1, title: "Pembuka", route: "overview", start: 0.0, end: 21.2 },
  { id: "atlas", num: 2, title: "Peta", route: "atlas", start: 21.2, end: 42.8 },
  { id: "lexical", num: 3, title: "Kosakata", route: "lexical", start: 42.8, end: 65.7 },
  { id: "knn", num: 4, title: "Tetangga", route: "knn", start: 65.7, end: 86.9 },
  { id: "gnn", num: 5, title: "GraphSAGE", route: "gnn", start: 86.9, end: 111.2 },
  { id: "cluster", num: 6, title: "Kelompok", route: "cluster", start: 111.2, end: 131.1 },
  { id: "anomaly", num: 7, title: "Pencilan", route: "anomaly", start: 131.1, end: 155.3 },
  { id: "benchmark", num: 8, title: "Perbandingan", route: "benchmark", start: 155.3, end: 185.23 },
];

export const storySubtitles = [
  { start: 0.0, end: 8.1, text: "Pernah kepikiran nggak, di Nusantara ini ada ratusan bahasa daerah, tapi kok banyak kata yang terdengar mirip ya?" },
  { start: 8.4, end: 13.1, text: "Nah, lewat LinguaGraph, kita coba jawab itu pakai data." },
  { start: 13.4, end: 20.9, text: "Di peta ini ada 445 ragam bahasa yang kita hubungkan murni dari kemiripan kosakatanya." },

  { start: 21.2, end: 31.1, text: "Datanya kita ambil dari basis data terbuka ASJP, berisi 40 kata dasar sehari-hari — kayak air, mata, atau hidung." },
  { start: 31.3, end: 38.0, text: "Tapi uniknya nih, dua tempat yang letaknya sebelahan di peta, belum tentu lho kosakatanya mirip." },
  { start: 38.2, end: 42.6, text: "Sebaliknya, yang dipisah laut bisa aja malah nyambung." },

  { start: 42.8, end: 47.0, text: "Terus, gimana cara komputer ngukur mirip atau nggaknya dua kata?" },
  { start: 47.2, end: 55.5, text: "Coba lihat contoh Minangkabau dan Melayu ini. Untuk kata “mata”, Minang nyebutnya “mato” — cuma beda satu bunyi di ujung." },
  { start: 55.8, end: 58.4, text: "Di kata “hidung” pun polanya masih dekat." },
  { start: 58.6, end: 65.4, text: "Dari puluhan kata kayak gini, komputer ngitung skor jarak kata yang disebut LDND." },

  { start: 65.7, end: 73.0, text: "Begitu semua jarak kata dihitung, tiap bahasa kita suruh memilih 5 tetangga yang kosakatanya paling mirip." },
  { start: 73.2, end: 79.2, text: "Hasilnya, terbentuklah 1.623 garis jaringan kayak gini!" },
  { start: 79.4, end: 86.6, text: "Kalau aturannya kita perketat jadi harus saling pilih, lihat deh — jaringannya langsung terpecah-pecah." },

  { start: 86.9, end: 92.3, text: "Nah, di sinilah mesin pembelajarannya bekerja, namanya GraphSAGE." },
  { start: 92.5, end: 99.4, text: "Tanpa kita kasih bocoran silsilah bahasa sama sekali, tiap titik belajar mengenali dirinya lewat tetangga." },
  { start: 99.6, end: 105.9, text: "Lihat pulsa cahaya yang bergerak ke tengah itu — komputer lagi mengumpulkan ciri kata dari para tetangga," },
  { start: 106.0, end: 111.0, text: "merata-ratakannya, lalu merangkumnya jadi 64 angka." },

  { start: 111.2, end: 116.8, text: "Dari ringkasan angka tadi, komputer otomatis mengelompokkan bahasa yang polanya mirip." },
  { start: 117.0, end: 124.2, text: "Misalnya di kelompok ini, Minangkabau berkumpul bareng Melayu, Banjar, sampai Melayu Ambon." },
  { start: 124.4, end: 130.8, text: "Padahal sekali lagi, komputer cuma baca kemiripan bunyi kata, tanpa tahu lokasi pulaunya." },

  { start: 131.1, end: 137.7, text: "Kita juga mencari bahasa yang polanya paling menonjol sendiri — contohnya Mentawai di peringkat 1 ini." },
  { start: 137.9, end: 142.8, text: "Walaupun dekat Sumatra, kosakatanya cukup beda dari tetangganya." },
  { start: 143.0, end: 154.1, text: "Tapi kita nggak boleh asal menyimpulkan lho, karena di sini tercatat datanya baru 28 dari 40 kata. Jadi, kelengkapan data tetap wajib dicek." },

  { start: 155.3, end: 159.4, text: "Terakhir, kita uji secara adil lawan metode lain." },
  { start: 159.6, end: 167.1, text: "Hasilnya, belajar lewat tetangga di GraphSAGE terbukti mengalahkan model yang cuma baca kata sendiri." },
  { start: 167.4, end: 175.4, text: "Tapi riset yang jujur nggak boleh pilih kasih: untuk urusan menebak garis, FixedMean masih tipis di atas," },
  { start: 175.6, end: 180.1, text: "dan untuk kestabilan kelompok, GraRep paling konsisten." },
  { start: 181.0, end: 185.23, text: "Sekarang giliran kamu — coba cari bahasa daerahmu sendiri!" },
];

// Precision zero-scroll Cinema cues — every visual beat locked to spoken audio!
export const storyCues = [
  // --- SCENE 1: PEMBUKA (0.0 – 21.2s) ---
  {
    id: "s1-open",
    at: 0.0,
    chapter: 0,
    variety: "MINANGKABAU",
    other: "MALAY",
    model: "GraphSAGE",
    seed: 0,
    s1Beat: 0,
    hideCursor: true,
  },
  {
    id: "s1-data",
    at: 8.5,
    chapter: 0,
    s1Beat: 1,
    hideCursor: true,
  },
  {
    id: "s1-kpis",
    at: 13.4,
    chapter: 0,
    s1Beat: 2,
    hideCursor: true,
  },

  // --- SCENE 2: PETA ASJP (21.2 – 42.8s) ---
  {
    id: "s2-open",
    at: 21.2,
    chapter: 1,
    variety: "MINANGKABAU",
    mapMode: "corpus",
    wordBeat: -1,
    hideCursor: true,
  },
  {
    id: "s2-w-air",
    at: 28.0,
    chapter: 1,
    mapMode: "corpus",
    wordBeat: 0,
    hideCursor: true,
  },
  {
    id: "s2-w-mata",
    at: 28.9,
    chapter: 1,
    mapMode: "corpus",
    wordBeat: 1,
    hideCursor: true,
  },
  {
    id: "s2-w-hidung",
    at: 29.8,
    chapter: 1,
    mapMode: "corpus",
    wordBeat: 2,
    hideCursor: true,
  },
  {
    id: "s2-contrast",
    at: 31.4,
    chapter: 1,
    variety: "MENTAWAI",
    other: "MINANGKABAU",
    mapMode: "contrast",
    wordBeat: -1,
    label: "Sebelahan · beda kata",
    target: '[data-cinema="s2-contrast"]',
    anchor: [0.88, 0.72],
    click: true,
  },
  {
    id: "s2-bridge",
    at: 38.3,
    chapter: 1,
    variety: "MALAY",
    other: "MALAY_PAPUAN",
    mapMode: "bridge",
    label: "4.100 km · nyambung",
    target: '[data-cinema="s2-bridge"]',
    anchor: [0.88, 0.72],
    click: true,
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
    hideCursor: true,
  },
  {
    id: "s3-mata",
    at: 50.2,
    chapter: 2,
    concept: "mata",
    replayAlign: true,
    label: "mata → mato",
    target: '[data-cinema="s3-mata"]',
    anchor: [0.86, 0.76],
    click: true,
  },
  {
    id: "s3-hidung",
    at: 55.9,
    chapter: 2,
    concept: "hidung",
    replayAlign: true,
    label: "hidung",
    target: '[data-cinema="s3-hidung"]',
    anchor: [0.86, 0.76],
    click: true,
  },
  {
    id: "s3-ldnd",
    at: 58.6,
    chapter: 2,
    showLdnd: true,
    hideCursor: true,
  },

  // --- SCENE 4: TETANGGA / kNN (65.7 – 86.9s) ---
  {
    id: "s4-pick5",
    at: 65.7,
    chapter: 3,
    variety: "MINANGKABAU",
    knnView: "star",
    knnMode: "union",
    knnK: 5,
    hideCursor: true,
  },
  {
    id: "s4-full",
    at: 73.3,
    chapter: 3,
    knnView: "network",
    knnMode: "union",
    knnK: 5,
    label: "1.623 garis",
    target: '[data-cinema="s4-union"]',
    anchor: [0.86, 0.72],
    click: true,
  },
  {
    id: "s4-mutual",
    at: 81.2,
    chapter: 3,
    knnView: "network",
    knnMode: "mutual",
    knnK: 3,
    label: "Saling pilih",
    target: '[data-cinema="s4-mutual"]',
    anchor: [0.86, 0.72],
    click: true,
  },

  // --- SCENE 5: GRAPHSAGE NEURAL PULSE (86.9 – 111.2s) ---
  {
    id: "s5-step0",
    at: 86.9,
    chapter: 4,
    variety: "MINANGKABAU",
    model: "GraphSAGE",
    seed: 0,
    gnnStep: 0,
    target: '[data-cinema="s5-step-0"]',
    anchor: [0.92, 0.6],
    click: true,
  },
  {
    id: "s5-step1",
    at: 92.5,
    chapter: 4,
    gnnStep: 1,
    target: '[data-cinema="s5-step-1"]',
    anchor: [0.92, 0.6],
    click: true,
  },
  {
    id: "s5-step2",
    at: 96.4,
    chapter: 4,
    gnnStep: 2,
    target: '[data-cinema="s5-step-2"]',
    anchor: [0.92, 0.6],
    click: true,
  },
  {
    id: "s5-pulse",
    at: 99.7,
    chapter: 4,
    gnnStep: 3,
    label: "Pulsa cahaya",
    target: '[data-cinema="s5-step-3"]',
    anchor: [0.92, 0.6],
    click: true,
  },
  {
    id: "s5-mean",
    at: 106.1,
    chapter: 4,
    gnnStep: 4,
    label: "Rata-rata",
    target: '[data-cinema="s5-step-4"]',
    anchor: [0.92, 0.6],
    click: true,
  },
  {
    id: "s5-transform",
    at: 108.0,
    chapter: 4,
    gnnStep: 5,
    target: '[data-cinema="s5-step-5"]',
    anchor: [0.92, 0.6],
    click: true,
  },
  {
    id: "s5-embed",
    at: 109.2,
    chapter: 4,
    gnnStep: 6,
    label: "64 angka",
    target: '[data-cinema="s5-step-6"]',
    anchor: [0.92, 0.6],
    click: true,
  },

  // --- SCENE 6: KELOMPOK (111.2 – 131.1s) ---
  {
    id: "s6-galaxy",
    at: 111.2,
    chapter: 5,
    variety: "MINANGKABAU",
    model: "GraphSAGE",
    seed: 0,
    clusterView: "all",
    hideCursor: true,
  },
  {
    id: "s6-isolate",
    at: 117.0,
    chapter: 5,
    variety: "MINANGKABAU",
    clusterView: "focus",
    hideCursor: true,
  },
  {
    id: "s6-minang",
    at: 118.7,
    chapter: 5,
    variety: "MINANGKABAU",
    clusterView: "focus",
    target: '[data-cinema="s6-peer-MINANGKABAU"]',
    anchor: [0.92, 0.65],
    click: true,
  },
  {
    id: "s6-malay",
    at: 120.2,
    chapter: 5,
    variety: "MALAY",
    clusterView: "focus",
    target: '[data-cinema="s6-peer-MALAY"]',
    anchor: [0.92, 0.65],
    click: true,
  },
  {
    id: "s6-banjar",
    at: 121.3,
    chapter: 5,
    variety: "BANJARESE_MALAY",
    clusterView: "focus",
    target: '[data-cinema="s6-peer-BANJARESE_MALAY"]',
    anchor: [0.92, 0.65],
    click: true,
  },
  {
    id: "s6-ambon",
    at: 122.4,
    chapter: 5,
    variety: "AMBON_MALEIS",
    clusterView: "focus",
    target: '[data-cinema="s6-peer-AMBON_MALEIS"]',
    anchor: [0.92, 0.65],
    click: true,
  },
  {
    id: "s6-nolabel",
    at: 124.5,
    chapter: 5,
    variety: "MINANGKABAU",
    clusterView: "focus",
    hideCursor: true,
    focusEl: '[data-cinema="s6-badge"]',
  },

  // --- SCENE 7: PENCILAN (131.1 – 155.3s) ---
  {
    id: "s7-open",
    at: 131.1,
    chapter: 6,
    variety: "MENTAWAI",
    model: "GraphSAGE",
    seed: 0,
    anomBeat: 0,
    hideCursor: true,
  },
  {
    id: "s7-diff",
    at: 137.9,
    chapter: 6,
    variety: "MENTAWAI",
    anomBeat: 1,
    hideCursor: true,
  },
  {
    id: "s7-coverage",
    at: 146.2,
    chapter: 6,
    variety: "MENTAWAI",
    anomBeat: 2,
    hideCursor: true,
  },

  // --- SCENE 8: PERBANDINGAN & FINALE (155.3 – 185.23s) ---
  {
    id: "s8-open",
    at: 155.3,
    chapter: 7,
    benchMetric: "auc",
    benchFocus: null,
    finale: false,
    hideCursor: true,
  },
  {
    id: "s8-sage",
    at: 159.6,
    chapter: 7,
    benchMetric: "auc",
    benchFocus: "sage-vs-feat",
    finale: false,
    hideCursor: true,
  },
  {
    id: "s8-fixed",
    at: 171.3,
    chapter: 7,
    benchMetric: "auc",
    benchFocus: "fixed",
    finale: false,
    hideCursor: true,
  },
  {
    id: "s8-grarep",
    at: 175.6,
    chapter: 7,
    benchMetric: "pair",
    benchFocus: "grarep",
    finale: false,
    label: "Stabilitas ARI",
    target: '[data-cinema="s8-tab-pair"]',
    anchor: [0.88, 0.72],
    click: true,
  },
  {
    id: "s8-finale",
    at: 181.0,
    chapter: 7,
    finale: true,
    variety: "MINANGKABAU",
    hideCursor: true,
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
    if (time >= s.start && time <= s.end + 0.3) return s;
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

// Compute exact accumulated scene state for any timestamp in ONE synchronous pass
export function stateAtTime(time) {
  const idx = activeCueIndexAt(time);
  const ch = activeChapterAt(time);
  const acc = {
    chapter: ch,
    cueIndex: idx,
    cue: idx >= 0 ? storyCues[idx] : storyCues[0],
    variety: "MINANGKABAU",
    other: "MALAY",
    model: "GraphSAGE",
    seed: 0,
    s1Beat: 0,
    mapMode: "corpus",
    wordBeat: -1,
    concept: "mata",
    showLdnd: false,
    knnView: "star",
    knnMode: "union",
    knnK: 5,
    gnnStep: 0,
    clusterView: "all",
    anomBeat: 0,
    benchMetric: "auc",
    benchFocus: null,
    finale: false,
  };
  for (let k = 0; k <= idx; k++) {
    const c = storyCues[k];
    if (c.variety !== undefined) acc.variety = c.variety;
    if (c.other !== undefined) acc.other = c.other;
    if (c.model !== undefined) acc.model = c.model;
    if (c.seed !== undefined) acc.seed = c.seed;
    if (c.s1Beat !== undefined) acc.s1Beat = c.s1Beat;
    if (c.mapMode !== undefined) acc.mapMode = c.mapMode;
    if (c.wordBeat !== undefined) acc.wordBeat = c.wordBeat;
    if (c.concept !== undefined) acc.concept = c.concept;
    if (c.showLdnd !== undefined) acc.showLdnd = c.showLdnd;
    if (c.knnView !== undefined) acc.knnView = c.knnView;
    if (c.knnMode !== undefined) acc.knnMode = c.knnMode;
    if (c.knnK !== undefined) acc.knnK = c.knnK;
    if (c.gnnStep !== undefined) acc.gnnStep = c.gnnStep;
    if (c.clusterView !== undefined) acc.clusterView = c.clusterView;
    if (c.anomBeat !== undefined) acc.anomBeat = c.anomBeat;
    if (c.benchMetric !== undefined) acc.benchMetric = c.benchMetric;
    if (c.benchFocus !== undefined) acc.benchFocus = c.benchFocus;
    if (c.finale !== undefined) acc.finale = c.finale;
  }
  return acc;
}

export function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}
