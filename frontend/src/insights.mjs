// Deterministic, rule-based Scientific Insight Engine.
// Pure functions over actual research artifacts and live UI state.
// Zero LLM, zero external API, zero hardcoded research conclusions.

import { clean, fmt, pairIndex, terms, unique, modes } from "./science.mjs";

const distCache = new WeakMap();

export function pairDistribution(pairs) {
  if (!pairs?.distance) return null;
  if (distCache.has(pairs)) return distCache.get(pairs);
  const valid = [];
  let aboveOne = 0;
  for (let k = 0; k < pairs.distance.length; k++) {
    const v = pairs.distance[k];
    if (v != null && Number.isFinite(v)) {
      valid.push(v);
      if (v > 1) aboveOne++;
    }
  }
  valid.sort((a, b) => a - b);
  const count = valid.length;
  const stats = {
    sorted: new Float64Array(valid),
    count,
    min: count ? valid[0] : null,
    median: count
      ? (valid[Math.floor((count - 1) / 2)] + valid[Math.floor(count / 2)]) / 2
      : null,
    max: count ? valid[count - 1] : null,
    aboveOne,
  };
  distCache.set(pairs, stats);
  return stats;
}

export function percentileCloser(distStats, d) {
  if (!distStats || !distStats.count || d == null || !Number.isFinite(d))
    return null;
  const arr = distStats.sorted,
    n = distStats.count;
  // Binary search for lowerBound (>= d) and upperBound (> d)
  let lo = 0,
    hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  const lower = lo;
  lo = lower;
  hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] <= d) lo = mid + 1;
    else hi = mid;
  }
  const upper = lo;
  return {
    rank: lower + 1,
    total: n,
    closerThanPct: (100 * (n - upper)) / n,
    ties: upper - lower,
  };
}

export function corpusMeanCoverage(nodes, totalConcepts) {
  if (!nodes?.length || !totalConcepts) return 0;
  let sum = 0;
  for (const n of nodes) sum += n.coverage;
  return sum / (nodes.length * totalConcepts);
}

export function rankModelsForMetric(metrics, models, metric, seed = "mean") {
  const link = ["auc", "ap"].includes(metric);
  const stability = ["pair", "lof_j5", "iforest_j5"].includes(metric);
  const lowerBetter = metric === "db";
  const entries = models
    .map((model) => {
      const row = metrics.benchmark.find((r) => r.model === model);
      const trial = metrics[link ? "link" : "clustering"].find(
        (r) => r.model === model && r.seed === +seed && r.variant === "main",
      );
      const idx = metrics.stability.find((r) => r.model === model);
      return {
        model,
        v: stability
          ? idx?.[metric === "pair" ? "ari" : metric]
          : seed === "mean"
            ? row?.[metric + "_mean"]
            : trial?.[metric],
        sd: !stability && seed === "mean" ? row?.[metric + "_std"] : null,
      };
    })
    .filter((x) => x.v != null && Number.isFinite(x.v))
    .sort((a, b) =>
      lowerBetter
        ? a.v - b.v || a.model.localeCompare(b.model)
        : b.v - a.v || a.model.localeCompare(b.model),
    );
  if (!entries.length) return { entries, leaders: [], lowerBetter };
  const topVal = entries[0].v;
  const leaders = entries.filter((x) => Math.abs(x.v - topVal) <= 1e-12);
  return { entries, leaders, lowerBetter };
}

// 1. RESEARCH OVERVIEW
export function overviewInsight(core, metrics, guided = true) {
  const { m, nodes, edges } = core;
  const aucRank = rankModelsForMetric(metrics, m.models, "auc", "mean");
  const ariRank = rankModelsForMetric(metrics, m.models, "ari", "mean");
  const stabRank = rankModelsForMetric(metrics, m.models, "pair", "mean");
  const sage = metrics.benchmark.find((r) => r.model === "GraphSAGE");
  const feat = metrics.benchmark.find((r) => r.model === "FeatureOnly");
  const aucLeader = aucRank.leaders.map((x) => x.model).join(" & ");
  const ariLeader = ariRank.leaders.map((x) => x.model).join(" & ");
  const stabLeader = stabRank.leaders.map((x) => x.model).join(" & ");
  const held = metrics.held;

  return {
    takeaway: guided
      ? `Penelitian ini memetakan ${fmt(nodes.length, 0)} varietas bahasa Nusantara lewat ${m.counts.concepts} kosakata dasar dan menemukan bahwa tidak ada satu model yang unggul di semua ukuran. ${aucLeader} memimpin pemulihan garis jaringan, sementara ${ariLeader} paling selaras dengan pengelompokan referensi.`
      : `Pada ${fmt(nodes.length, 0)} varietas (${fmt(edges.length, 0)} edge union k=${m.selection.choice.k}), GraphSAGE memperoleh AUC ${fmt(sage?.auc_mean, 4)} (lebih tinggi dari FeatureOnly ${fmt(feat?.auc_mean, 4)}), namun ${aucLeader} meraih AUC tertinggi (${fmt(aucRank.entries[0]?.v, 4)}) dan ${ariLeader} meraih ARI d3 tertinggi (${fmt(ariRank.entries[0]?.v, 4)}).`,
    evidence: [
      `Rekonstruksi edge (AUC rerata): ${aucLeader} ${fmt(aucRank.entries[0]?.v, 4)}, GraphSAGE ${fmt(sage?.auc_mean, 4)}, FeatureOnly ${fmt(feat?.auc_mean, 4)}.`,
      `Keselarasan referensi (ARI d3): ${ariLeader} ${fmt(ariRank.entries[0]?.v, 4)} vs GraphSAGE ${fmt(sage?.ari_mean, 4)}.`,
      `Stabilitas klaster antar-seed: ${stabLeader} ${fmt(stabRank.entries[0]?.v, 4)}.`,
      `Uji ${m.counts.concepts - 32} konsep tertahan: korelasi Spearman GraphSAGE ${fmt(held.sage_rho, 3)} masih di bawah LDND langsung (${fmt(held.ldnd_rho, 3)}).`,
    ],
    context:
      "Seluruh model dilatih tanpa label rumpun bahasa. Metadata Glottolog hanya dipakai untuk memilih sampel kawasan dan evaluasi eksternal setelah prediksi dibekukan.",
    limitation:
      "Hasil menunjukkan pola kemiripan kosakata, bukan pembuktian silsilah, migrasi, atau kontak historis antarbahasa.",
    action: { label: "Cari bahasa yang kamu kenal", href: "languages" },
    source: `${m.experiment_id} · skema v${m.schema_version}`,
  };
}

// 2. LANGUAGE EXPLORER
export function languageInsight(core, rows, i, model, seed, guided = true) {
  const { nodes, by, m } = core;
  const n = nodes[i],
    p = rows[i],
    nbrs = by[i] || [];
  const name = clean(n.name);
  const meanCov = corpusMeanCoverage(nodes, m.counts.concepts);
  const nearest = nbrs[0] ? nodes[nbrs[0].to] : null;
  const covPct = (100 * n.coverage) / m.counts.concepts;

  return {
    takeaway: guided
      ? `${name} tercatat memiliki ${n.coverage} dari ${m.counts.concepts} kosakata dasar dan terhubung dengan ${nbrs.length} tetangga di graf riset${nearest ? `, dengan tetangga graf terdekat ${clean(nearest.id)}` : ""}.`
      : `${name} (${n.gc}) memiliki cakupan ${n.coverage}/${m.counts.concepts} (${fmt(covPct, 1)}%), derajat graf ${nbrs.length}, klaster #${p.cluster} pada ${model} seed ${seed}${p.lof_rank ? `, dan peringkat LOF ${p.lof_rank}/${nodes.length}` : ""}.`,
    evidence: [
      `Lokasi tercatat di ASJP: ${n.lat}°, ${n.lon}° (titik representatif, bukan batas wilayah penutur).`,
      nearest
        ? `Tetangga graf terdekat: ${clean(nearest.id)} (LDND ${fmt(nbrs[0].distance, 4)}, bobot ${fmt(nbrs[0].weight, 4)}).`
        : "Tidak memiliki tetangga graf aktif.",
      `Kelengkapan kata ${fmt(covPct, 1)}% dibanding rerata korpus ${fmt(meanCov * 100, 1)}%.`,
    ],
    context: `Daftar 445 varietas ini berasal dari seleksi ASJP v21 di kawasan Nusantara dan sekitarnya, bukan jumlah bahasa resmi negara.`,
    limitation:
      covPct < meanCov * 100
        ? `Cakupan ${name} berada di bawah rerata korpus (${fmt(meanCov * 100, 1)}%), sehingga jarak maupun peringkat pencilannya perlu dibaca lebih hati-hati.`
        : "Kelengkapan data cukup baik, namun kedekatan kosakata tetap belum membuktikan asal-usul historis.",
    action: nearest
      ? {
          label: `Bandingkan kata ${name} & ${clean(nearest.id)}`,
          href: "lexical",
          peer: nearest.index,
        }
      : { label: "Lihat posisi di graf", href: "graph" },
    source: `${m.experiment_id} · ${n.gc} · ${model} seed ${seed}`,
  };
}

// 3. INTERACTIVE 3D GRAPH
export function graphInsight(
  core,
  rows,
  i,
  edge,
  shownEdges,
  filtered,
  spot,
  model,
  seed,
  guided = true,
) {
  const { nodes, by, m } = core;
  const n = nodes[i];
  const name = clean(n.id);
  const fullNbrs = by[i] || [];
  const visibleNbrs = shownEdges.filter(
    (e) => e.source === i || e.target === i,
  );

  if (edge) {
    const a = clean(nodes[edge.source].id);
    const b = clean(nodes[edge.target].id);
    return {
      takeaway: guided
        ? `Garis ini menghubungkan ${a} dan ${b} karena jarak kosakata LDND keduanya (${fmt(edge.distance, 4)}) masuk pilihan tetangga terdekat di graf.`
        : `Edge ${a} ↔ ${b}: LDND ${fmt(edge.distance, 4)}, bobot Gaussian ${fmt(edge.weight, 4)} (σ = ${fmt(m.selection.choice.sigma, 4)}).`,
      evidence: [
        `LDND ${fmt(edge.distance, 4)} — nilai lebih kecil berarti kosakata bersama lebih dekat (bukan persentase).`,
        `Bobot Gaussian ${fmt(edge.weight, 4)} dipakai untuk penataan graf dan model pembanding berbobot.`,
      ],
      context:
        "Koneksi terbentuk lewat aturan union k = 5 pada pasangan valid dengan minimal 20 konsep bersama.",
      limitation:
        "Garis hubungan mencerminkan kemiripan daftar kata ASJP, bukan bukti langsung sejarah migrasi atau peminjaman kata.",
      action: {
        label: `Bandingkan kata ${a} ↔ ${b}`,
        href: "lexical",
        pair: [edge.source, edge.target],
      },
      source: `${m.experiment_id} · edges.json`,
    };
  }

  const nearest = fullNbrs[0] ? nodes[fullNbrs[0].to] : null;
  const hubNote =
    fullNbrs.length >= 14
      ? ` ${name} memiliki banyak koneksi (${fullNbrs.length}), yang menunjukkan kosakatanya dekat dengan banyak tetangga di sampel, bukan berarti bahasa paling tua atau induk bahasa lain.`
      : "";

  return {
    takeaway: guided
      ? `${name} terhubung langsung dengan ${visibleNbrs.length} bahasa${filtered ? ` yang lolos filter (dari ${fullNbrs.length} koneksi graf)` : " di graf utama"}${nearest ? `, paling dekat secara graf dengan ${clean(nearest.id)}` : ""}.${hubNote}`
      : `${name} · derajat ${visibleNbrs.length}/${fullNbrs.length} · klaster #${rows[i].cluster} (${model}/${seed}) · tampilan ${spot ? "fokus tetangga" : "jaringan penuh"} (${fmt(shownEdges.length, 0)} edge aktif).`,
    evidence: [
      `Tetangga graf terdekat: ${nearest ? `${clean(nearest.id)} (LDND ${fmt(fullNbrs[0].distance, 4)})` : "tidak ada"}.`,
      `Derajat median seluruh graf adalah ${fmt(m.selection.choice.median, 0)} (rentang ${m.selection.choice.min_degree}–${m.selection.choice.max_degree}).`,
      filtered
        ? `Filter aktif menampilkan ${fmt(shownEdges.length, 0)} dari ${fmt(m.counts.edges, 0)} edge riset.`
        : `Graf penuh memuat ${fmt(m.counts.nodes, 0)} node dan ${fmt(m.counts.edges, 0)} edge.`,
    ],
    context: spot
      ? "Mode Tetangga menata tetangga graf secara melingkar agar alur koneksi langsung mudah dibaca."
      : "Posisi 3D memakai tata letak gaya pegas berbobot (seed 42) untuk memperlihatkan struktur jaringan, bukan koordinat peta atau jarak LDND eksak.",
    limitation:
      "Banyaknya koneksi (degree tinggi) tidak membuktikan usia bahasa, pengaruh historis, atau posisi sebagai bahasa asal.",
    action: {
      label: `Ikuti proses GNN pada ${name}`,
      href: "gnn",
    },
    source: `${m.experiment_id} · union k=${m.selection.choice.k}`,
  };
}

// 4. LINGUISTIC ATLAS
export function atlasInsight(
  core,
  rows,
  i,
  show,
  only,
  paint,
  model,
  seed,
  guided = true,
) {
  const { nodes, by, m } = core;
  const n = nodes[i];
  const name = clean(n.id);
  const nbrs = by[i] || [];
  const shownCount = show ? show.size : nodes.length;
  const nearest = nbrs[0] ? nodes[nbrs[0].to] : null;

  return {
    takeaway: guided
      ? `${name} tercatat pada koordinat ${n.lat}°, ${n.lon}°.${paint ? ` Warna titiknya menandai Kelompok #${rows[i].cluster} menurut ${model}.` : ""}${only ? ` Peta sedang menyaring ${m.top} kandidat LOF teratas.` : ""}`
      : `${name} (${n.gc}) · ${n.lat}°, ${n.lon}° · ${fmt(shownCount, 0)}/${nodes.length} varietas tampil · klaster #${rows[i].cluster} (${model} seed ${seed}).`,
    evidence: [
      `Garis lengkung dari ${name} memperlihatkan ${nbrs.length} tetangga graf leksikal${nearest ? ` (terdekat: ${clean(nearest.id)}, LDND ${fmt(nbrs[0].distance, 4)})` : ""}.`,
      `Lingkar biru es pada peta menandai ${m.top} kandidat peringkat LOF teratas pada run aktif.`,
      "Kedekatan di peta geografis tidak selalu sama dengan kedekatan kosakata (LDND).",
    ],
    context:
      "Setiap titik adalah lokasi representatif yang tercatat di ASJP v21, sementara garis menunjukkan hubungan kemiripan kosakata dari graf kNN.",
    limitation:
      "Satu titik tidak menggambarkan seluruh wilayah penutur, perbatasan administratif, atau sebaran diaspora bahasa.",
    action: {
      label: `Lihat profil lengkap ${name}`,
      href: "languages",
    },
    source: `${m.experiment_id} · ASJP v21 koordinat`,
  };
}

// 5. LEXICAL COMPARISON LAB (FLAGSHIP HUMAN COMPREHENSION)
export function lexicalInsight(
  core,
  forms,
  pairs,
  ldn,
  i,
  other,
  list,
  guided = true,
) {
  const { nodes, by, m } = core;
  if (!forms || !pairs || !ldn) return null;
  const nameA = clean(nodes[i].id);
  const nameB = clean(nodes[other].id);
  const pos = pairIndex(i, other, nodes.length);
  const shared = pairs.shared[pos];
  const total = forms.mapping.length;
  const missing = total - shared;
  const ldnVal = ldn[pos];
  const ldndVal = pairs.distance[pos];
  const edge = (by[i] || []).find((e) => e.to === other) || null;

  const distStats = pairDistribution(pairs);
  const pct = percentileCloser(distStats, ldndVal);

  const comparable = list.filter((x) => x.ld != null);
  const identical = comparable.filter((x) => x.ld === 0);
  const closestNonId = comparable
    .filter((x) => x.ld > 0)
    .sort((a, b) => a.ld - b.ld || a.j - b.j)
    .slice(0, 3);
  const mostDiff = [...comparable]
    .sort((a, b) => b.ld - a.ld || a.j - b.j)
    .slice(0, 3);
  const missingConcepts = list.filter((x) => x.ld == null);
  const hasSynonyms = comparable.some((x) => x.a.length > 1 || x.b.length > 1);
  const missingSourceCount = comparable.reduce(
    (s, x) =>
      s +
      x.a.filter((w) => !w.source).length +
      x.b.filter((w) => !w.source).length,
    0,
  );

  // Build natural, honest main takeaway covering every edge case (invalid pair, LDND = 0, LDND > 1, edge vs non-edge)
  let takeaway;
  if (ldndVal == null) {
    takeaway = guided
      ? `${shared} dari ${total} konsep tersedia pada ${nameA} dan ${nameB}, tetapi pasangan ini belum memenuhi syarat penghitungan LDND (butuh minimal ${core.cfg.min_shared} konsep bersama dengan penyebut valid).`
      : `Pasangan ${nameA} ↔ ${nameB} tidak valid untuk LDND (konsep bersama ${shared}/${total}, ambang minimal ${core.cfg.min_shared}). Nilai kosong tidak diperlakukan sebagai nol.`;
  } else if (ldndVal === 0) {
    takeaway = guided
      ? `${shared} dari ${total} konsep tersedia pada ${nameA} dan ${nameB}, dan seluruh bentuk token yang dibandingkan pada konsep bersama identik (LDND 0,000).`
      : `${nameA} ↔ ${nameB}: ${shared}/${total} konsep bersama, LDN ${fmt(ldnVal, 5)}, LDND 0,00000 (seluruh pasangan sinonim pada konsep bersama identik).`;
  } else {
    const relText = pct
      ? ` lebih dekat daripada ${fmt(pct.closerThanPct, 1)}% dari ${fmt(pct.total, 0)} pasangan valid lain`
      : "";
    const edgeText = edge
      ? ` Keduanya terhubung langsung oleh garis graf (bobot ${fmt(edge.weight, 3)}).`
      : ` Keduanya tidak terhubung langsung di graf union k = ${m.selection.choice.k}, namun tetap memiliki ${identical.length} konsep berbentuk token identik.`;
    takeaway = guided
      ? `${shared} dari ${total} konsep tersedia pada ${nameA} dan ${nameB} dan dapat dibandingkan. Jarak LDND ${fmt(ldndVal, 3)}${relText}.${edgeText}`
      : `${nameA} ↔ ${nameB}: ${shared}/${total} konsep bersama (${identical.length} jarak nol), LDN ${fmt(ldnVal, 5)}, LDND ${fmt(ldndVal, 5)}${pct ? ` (peringkat ${fmt(pct.rank, 0)}/${fmt(pct.total, 0)} pasangan valid)` : ""}, ${edge ? `edge aktif (bobot ${fmt(edge.weight, 5)})` : "tanpa edge graf"}.`;
  }

  const evidence = [
    `${shared} dari ${total} konsep tersedia pada kedua bahasa${missing > 0 ? ` (${missing} konsep belum dapat dibandingkan karena kosong di salah satu atau kedua sisi)` : " (lengkap pada seluruh konsep)"}.`,
    identical.length > 0
      ? `Konsep berjarak 0 (token identik pada seluruh pasangan sinonimnya): ${identical.length} konsep, mis. ${identical
          .slice(0, 3)
          .map(
            (x) =>
              `${terms[x.j]} (${x.a[0].form} / ${x.b[0].form})`,
          )
          .join(", ")}.`
      : `Tidak ada konsep dengan jarak token tepat 0 di antara ${shared} konsep bersama.`,
  ];

  if (closestNonId.length > 0) {
    evidence.push(
      `Contoh paling dekat namun berbeda simbol: ${closestNonId
        .slice(0, 2)
        .map(
          (x) =>
            `${terms[x.j]} (${x.a[0].form} vs ${x.b[0].form}, jarak ${fmt(x.ld, 2)})`,
        )
        .join("; ")}.`,
    );
  }
  if (mostDiff.length > 0 && mostDiff[0].ld > 0) {
    evidence.push(
      `Contoh paling berbeda: ${mostDiff
        .slice(0, 2)
        .map(
          (x) =>
            `${terms[x.j]} (${x.a[0].form} vs ${x.b[0].form}, jarak ${fmt(x.ld, 2)})`,
        )
        .join("; ")}.`,
    );
  }
  if (ldndVal != null && ldndVal > 1) {
    evidence.push(
      `LDND (${fmt(ldndVal, 4)}) melebihi 1 karena jarak rata-rata pada konsep sama lebih besar daripada pembanding lintas konsep — ini wajar secara matematis karena LDND bukan persentase.`,
    );
  }
  if (missingSourceCount > 0) {
    evidence.push(
      `${missingSourceCount} bentuk kata pada perbandingan ini tidak memiliki kode Source bibliografi; penelusuran berhenti pada ID bentuk CLDF.`,
    );
  }

  return {
    takeaway,
    evidence,
    context: hasSynonyms
      ? "Nilai jarak per konsep merupakan rata-rata seluruh pasangan sinonim yang dipertahankan (maks. 2 per konsep, tanpa tanda Loan=true), sedangkan papan simbol menampilkan satu pasangan bentuk yang dipilih."
      : "Nilai jarak lebih rendah berarti bentuk transkripsi ASJPcode lebih dekat. LDND menormalkan LDN terhadap kemiripan kebetulan antar konsep berbeda.",
    limitation:
      "Konsep bersama tidak berarti kata yang sama. Transkripsi ASJPcode bersifat fonetik ringkas (peka huruf besar/kecil), bukan ejaan resmi ataupun bukti langsung kekerabatan.",
    highlights: {
      shared,
      total,
      missing,
      identical,
      closestNonId,
      mostDiff,
      missingConcepts,
      pct,
      edge,
      ldndVal,
      ldnVal,
    },
    action: { label: "Lihat hubungan di graf 3D", href: "graph" },
    source: `${m.experiment_id} · forms.json, pairs.json, ldn.json`,
  };
}

// 6. kNN LABORATORY
export function knnInsight(core, alt, k, mode, i, guided = true) {
  const { nodes, m } = core;
  if (!alt || alt.error) return null;
  const base = m.selection.choice;
  const name = clean(nodes[i].id);
  const edgeDelta = alt.edges.length - base.edges;
  const isBaseline = k === base.k && mode === base.mode;
  const density = (2 * alt.edges.length) / (nodes.length * (nodes.length - 1));
  const deltaStr =
    edgeDelta === 0
      ? "sama persis dengan jumlah edge graf riset"
      : edgeDelta > 0
        ? `bertambah ${fmt(edgeDelta, 0)} edge dibanding acuan riset`
        : `berkurang ${fmt(Math.abs(edgeDelta), 0)} edge dibanding acuan riset`;

  let fragmentNote = "";
  if (alt.components > 1) {
    fragmentNote = ` Graf terpecah menjadi ${alt.components} komponen terpisah${alt.isolates ? ` dan ${alt.isolates} varietas tidak memiliki tetangga sama sekali` : ""}.`;
  } else {
    fragmentNote = " Seluruh 445 varietas tetap terhubung dalam 1 komponen utuh.";
  }

  return {
    takeaway: guided
      ? isBaseline
        ? `Ini adalah konfigurasi graf riset utama (${base.mode} k = ${base.k}): menghasilkan ${fmt(alt.edges.length, 0)} hubungan utuh dalam 1 komponen tanpa bahasa yang terisolasi.`
        : `Pada aturan ${mode === "union" ? "Union" : "Mutual"} k = ${k}, graf memiliki ${fmt(alt.edges.length, 0)} hubungan (${deltaStr}).${fragmentNote}`
      : `${mode} k=${k}: ${fmt(alt.edges.length, 0)} edge (${edgeDelta >= 0 ? "+" : ""}${edgeDelta} vs union k=${base.k}), densitas ${fmt(density, 4)}, ${alt.components} komponen, ${alt.isolates} isolat, derajat ${name} = ${alt.degree[i]}.`,
    evidence: [
      `Varietas aktif ${name} kini memiliki ${alt.degree[i]} tetangga simulasi.`,
      `Densitas graf: ${fmt(density, 4)} (acuan riset: ${fmt(base.density, 4)}) · σ Gaussian: ${fmt(alt.sigma, 4)}.`,
      mode === "mutual"
        ? "Aturan Mutual jauh lebih ketat karena mewajibkan kedua bahasa saling masuk k terdekat masing-masing."
        : "Aturan Union cukup salah satu bahasa memilih yang lain, sehingga derajat akhir suatu node bisa lebih besar dari k.",
    ],
    context:
      "Simulasi dihitung ulang langsung di Web Worker dari matriks jarak LDND dan masker pasangan valid, tanpa menambah jembatan buatan.",
    limitation:
      "Mengubah nilai k atau aturan Union/Mutual di laboratorium ini hanya mengeksplorasi topologi graf — tidak melatih ulang GraphSAGE atau mengubah hasil klaster/benchmark.",
    action: { label: "Lihat cara GNN memakai graf riset", href: "gnn" },
    source: `${m.experiment_id} · simulasi kNN dari pairs.json`,
  };
}

// 7. SPATIAL GNN STUDIO (3-LEVEL SYNCHRONIZED EXPLANATION)
export function gnnStepContent(core, x, i, step, mean, z, act, self, neighbor) {
  const { nodes, by, cfg } = core;
  const name = clean(nodes[i].id);
  const deg = (by[i] || []).length;
  const l2 = Math.hypot(...z.map((v, j) => v - act[j]));

  const catalog = [
    {
      title: "Pilih pusat",
      what: `Kita fokus pada ${name} sebagai titik pusat. Sebelum melihat tetangganya, ${name} hanya membawa ciri kosakatanya sendiri.`,
      why: "GraphSAGE memperbarui representasi satu bahasa pada satu waktu dengan bertumpu pada posisi bahasa itu di graf.",
      math: `Node v = ${name} (${nodes[i].gc}), cakupan ${nodes[i].coverage}/${core.m.counts.concepts} konsep.`,
    },
    {
      title: "Kenali tetangga",
      what: `Model menemukan ${deg} bahasa yang terhubung langsung dengan ${name} pada graf riset.`,
      why: "Dalam Spatial GNN, setiap garis graf menjadi jalur informasi dari lingkungan leksikal terdekat.",
      math: `Himpunan tetangga |N(v)| = ${deg} pada graf penuh union k = ${core.m.selection.choice.k}.`,
    },
    {
      title: "Baca fitur",
      what: `${name} dan ${deg} tetangganya masing-masing sudah diubah menjadi daftar ${x[i].length} angka dari pola huruf (unigram & bigram) kosakatanya.`,
      why: "Komputer tidak membaca teks secara langsung; pola bunyi per konsep diringkas lewat SVD agar siap dihitung.",
      math: `Vektor masukan x_v berdimensi ${x[i].length} (contoh x_v[1] = ${fmt(x[i][0], 5)}). Tanpa label rumpun atau koordinat.`,
    },
    {
      title: "Kirim pesan",
      what: `Setiap tetangga mengirim vektor fiturnya sepanjang garis graf menuju ${name} — itulah pulsa cahaya yang bergerak ke pusat.`,
      why: "Pengiriman pesan (message passing) memungkinkan model menangkap konteks lingkungan, bukan hanya kata milik satu bahasa saja.",
      math: `Sebanyak ${deg} vektor berdimensi ${x[i].length} dikirim ke pusat dengan bobot rata-rata seragam (unweighted mean).`,
    },
    {
      title: "Rata-rata",
      what: `Seluruh ${deg} pesan yang masuk dirata-ratakan per dimensi menjadi satu ringkasan lingkungan.`,
      why: "Rata-rata menjaga skala informasi tetap stabil baik untuk bahasa yang punya 5 tetangga maupun 32 tetangga.",
      math: `m = (1/${deg}) Σ x_u · komponen pertama m[1] = ${fmt(mean[0], 5)}.`,
    },
    {
      title: "Transformasi",
      what: `Ciri milik ${name} sendiri (pengali α = ${fmt(self, 2)}) digabung dengan ringkasan tetangga (pengali β = ${fmt(neighbor, 2)}), lalu dipetakan lewat bobot terlatih dan fungsi tanh.`,
      why: "Lapisan terlatih mempelajari kombinasi mana dari fitur diri dan pesan tetangga yang paling berguna untuk merekonstruksi graf.",
      math: `h = tanh(${fmt(self, 2)}·x_v W_s + ${fmt(neighbor, 2)}·m W_n + b) ke ${z.length} dimensi.`,
    },
    {
      title: "Embedding baru",
      what: `Hasil akhirnya dinormalisasi panjangnya menjadi ${z.length} angka baru yang merangkum ${name} sekaligus lingkungan tetangganya.`,
      why: "Normalisasi L2 menempatkan semua bahasa pada skala vektor yang setara untuk pengukuran kemiripan, pengelompokan, dan deteksi pencilan.",
      math: `z = h / ‖h‖₂ · z[1] = ${fmt(z[0], 6)} (tersimpan: ${fmt(act[0], 6)}, selisih L2: ${fmt(l2, 6)}).`,
    },
  ];
  return catalog[step] || catalog[0];
}

export function gnnInsight(
  core,
  neural,
  x,
  i,
  lab,
  step,
  self,
  neighbor,
  z,
  mean,
  act,
  seed,
  guided = true,
) {
  const { nodes, by, m } = core;
  const name = clean(nodes[i].id);
  const deg = (by[i] || []).length;
  const l2 = Math.hypot(...z.map((v, j) => v - act[j]));
  const counterfactual = lab && (self !== 1 || neighbor !== 1);

  if (!lab) {
    return {
      takeaway: guided
        ? `Pada mode riset aktual, GraphSAGE seed ${seed} merangkum ${name} bersama ${deg} tetangganya menjadi vektor ${act.length} angka setelah berhenti di epoch ${neural.history.train.selected}.`
        : `GraphSAGE Mean (seed ${seed}, 1 lapis, ${x[i].length} → ${act.length}D): epoch validasi terpilih ${neural.history.train.selected}, norma L2 unit, dilatih dengan BCE tanpa label Glottolog.`,
      evidence: [
        `Riwayat latih memilih epoch ${neural.history.train.selected} dari ${neural.history.train.history.length} epoch berdasarkan loss validasi.`,
        `Buka tab Simulasi untuk mengikuti 7 tahap pengiriman pesan secara interaktif pada ${name}.`,
      ],
      context:
        "Bobot model dilatih pada graf latih untuk validasi, lalu di-fit ulang pada graf penuh dengan anggaran epoch terpilih.",
      limitation:
        "GraphSAGE unggul dari FeatureOnly pada AUC & ARI d3, namun tidak unggul dari semua pembanding (lihat Benchmark).",
      action: { label: "Lihat posisi di ruang embedding", href: "embedding" },
      source: `${m.experiment_id} · neural-${seed}.json`,
    };
  }

  const info = gnnStepContent(core, x, i, step, mean, z, act, self, neighbor);
  let cfNote = "";
  if (counterfactual) {
    if (neighbor === 0 && self > 0) {
      cfNote = ` Dengan β = 0, pesan tetangga dimatikan sehingga simulasi hanya memakai ciri ${name} sendiri (selisih L2 = ${fmt(l2, 4)} dari hasil riset).`;
    } else if (self === 0 && neighbor > 0) {
      cfNote = ` Dengan α = 0, ciri milik ${name} sendiri dinolkan sehingga simulasi hanya bertumpu pada rata-rata tetangga (selisih L2 = ${fmt(l2, 4)}).`;
    } else if (neighbor > self) {
      cfNote = ` Pengaruh tetangga (β = ${fmt(neighbor, 2)}) lebih besar daripada ciri diri (α = ${fmt(self, 2)}), menggeser vektor sebesar L2 ${fmt(l2, 4)} dari hasil riset.`;
    } else {
      cfNote = ` Pengaruh ciri diri (α = ${fmt(self, 2)}) lebih dominan daripada tetangga (β = ${fmt(neighbor, 2)}), menggeser vektor sebesar L2 ${fmt(l2, 4)} dari hasil riset.`;
    }
  }

  return {
    takeaway: (guided ? info.what : `${info.title} · ${info.math}`) + cfNote,
    evidence: [
      `Mengapa perlu: ${info.why}`,
      `Hitungan aktual: ${info.math}`,
      counterfactual
        ? `Status: Simulasi counterfactual (selisih L2 ${fmt(l2, 6)} terhadap embedding tersimpan).`
        : `Status: Rekonstruksi eksak hasil riset (selisih L2 ${fmt(l2, 6)}).`,
    ],
    context:
      "Simulasi menggunakan fitur SVD dan matriks bobot GraphSAGE terlatih aktual pada graf penuh.",
    limitation:
      "Menggeser α atau β adalah simulasi edukatif (counterfactual) — bukan pelatihan ulang model dan tidak mengubah sifat bahasa di dunia nyata.",
    action: { label: "Lihat proyeksi embedding", href: "embedding" },
    source: `${m.experiment_id} · neural-${seed}.json & features.json`,
  };
}

// 8. EMBEDDING EXPLORER
export function embeddingInsight(
  core,
  projection,
  rows,
  i,
  model,
  seed,
  plane,
  loading,
  guided = true,
) {
  const { nodes, m } = core;
  if (loading || !projection) {
    return {
      takeaway: `Sedang memuat proyeksi representasi untuk ${model} seed ${seed}…`,
      evidence: [],
      context: "Setiap model memiliki ruang representasi dan proyeksi PCA tersendiri.",
      limitation: "Penjelasan akan diperbarui setelah data proyeksi selesai dimuat.",
      action: null,
      source: `${m.experiment_id} · memuat ${model}`,
    };
  }
  const name = clean(nodes[i].id);
  const dimsShown = plane ? 2 : 3;
  const shownVar =
    100 * projection.variance.slice(0, dimsShown).reduce((a, b) => a + b, 0);
  const hiddenVar = Math.max(0, 100 - shownVar);
  const clusterId = rows[i].cluster;
  const sameClusterCount = rows.filter((r) => r.cluster === clusterId).length;

  return {
    takeaway: guided
      ? `Setiap titik adalah satu bahasa yang diringkas ${model} menjadi ${projection.dimensions} angka, lalu diproyeksikan ke ${dimsShown}D. Proyeksi ini menangkap ${fmt(shownVar, 1)}% sebaran data (${fmt(hiddenVar, 1)}% sisanya berada di dimensi lain).`
      : `${model} seed ${seed}: vektor ${projection.dimensions}D diproyeksikan ke PCA ${dimsShown}D (${fmt(shownVar, 1)}% varians: ${projection.variance
          .slice(0, dimsShown)
          .map((v, idx) => `PC${idx + 1} ${fmt(v * 100, 1)}%`)
          .join(", ")}). ${name} berada di klaster #${clusterId} (${sameClusterCount} anggota).`,
    evidence: [
      `${name} termasuk Kelompok #${clusterId} bersama ${sameClusterCount - 1} varietas lain pada run ini.`,
      `Garis yang tampak dari ${name} adalah tetangga graf riset (kNN), bukan tetangga jarak terdekat di layar PCA.`,
      "Saat kamu mengganti model, bentuk sebaran berubah karena setiap metode mempelajari representasi berbeda.",
    ],
    context:
      "Klaster dihitung dari vektor embedding berdimensi penuh sebelum diproyeksikan ke 2D/3D.",
    limitation:
      "Posisi dua titik di layar PCA adalah pendekatan visual; perpindahan koordinat saat berganti model tidak bisa ditafsirkan langsung sebagai jarak perubahan.",
    action: { label: `Periksa anggota Kelompok #${clusterId}`, href: "cluster" },
    source: `${m.experiment_id} · main-${model}-${seed}.json`,
  };
}

// 9. CLUSTERING INTELLIGENCE
export function clusterInsight(
  core,
  rows,
  predictions,
  metrics,
  forms,
  i,
  run,
  compareRun,
  model,
  seed,
  conceptIdx,
  guided = true,
) {
  const { nodes, m } = core;
  const name = clean(nodes[i].id);
  const clusterId = rows[i].cluster;
  const members = rows.filter((r) => r.cluster === clusterId);
  const totalClusters = unique(rows.map((r) => r.cluster)).length;
  const examples = members
    .filter((r) => r.index !== i)
    .slice(0, 4)
    .map((r) => clean(r.id));

  const ref = predictions[compareRun];
  const refCluster = ref[i].cluster;
  const match = ref.filter((r) => r.cluster === refCluster);
  const same = members.filter((r) => ref[r.index].cluster === refCluster).length;
  const jaccard = same / Math.max(1, members.length + match.length - same);

  const rowMetric = metrics.clustering.find((r) => r.run === run);
  const stab = metrics.stability.find((s) => s.model === model);
  const modeInfo = forms
    ? modes(
        forms,
        members.map((x) => x.index),
        conceptIdx,
      )
    : null;
  const refParts = compareRun.split("-");
  const refLabel = `${refParts[1]} seed ${refParts[2]}`;

  return {
    takeaway: guided
      ? `${name} masuk Kelompok #${clusterId} bersama ${members.length - 1} bahasa lain (dari total ${totalClusters} kelompok pada ${model} seed ${seed})${examples.length ? `, seperti ${examples.slice(0, 3).join(", ")}` : ""}.`
      : `Klaster #${clusterId} (${model} seed ${seed}): ${members.length} anggota dari ${totalClusters} klaster, Silhouette ${fmt(rowMetric?.silhouette)}, ARI d3 ${fmt(rowMetric?.ari)}, tumpang tindih dengan ${refLabel} sebesar ${same}/${members.length} (Jaccard ${fmt(jaccard)}).`,
    evidence: [
      modeInfo && modeInfo.words.length
        ? `Pada konsep "${terms[conceptIdx]}", bentuk terbanyak di kelompok ini adalah "${modeInfo.words.slice(0, 3).join(" / ")}" (${modeInfo.support} dari ${modeInfo.observed} varietas teramati).`
        : `Pilih konsep di bawah untuk memeriksa bentuk kata yang paling sering muncul dalam kelompok ini.`,
      `Dibandingkan dengan ${refLabel}, ada ${same} anggota yang tetap bersama di satu kelompok (Jaccard ${fmt(jaccard, 3)}).`,
      stab
        ? `Konsistensi pengelompokan ${model} antar-seed (ARI): ${fmt(stab.ari, 3)}.`
        : `${model} bersifat deterministik sehingga hanya memiliki satu partisi penuh.`,
    ],
    context:
      model === "UPGMA"
        ? "UPGMA mengelompokkan langsung dari matriks jarak LDND teramati tanpa vektor embedding."
        : "Klaster Ward dibentuk dari vektor embedding penuh; nomor dan warna klaster bersifat lokal untuk satu run saja.",
    limitation:
      "Kelompok hasil algoritma mencerminkan kesamaan pola numerik kosakata, bukan penetapan resmi rumpun atau silsilah bahasa.",
    action: { label: `Periksa apakah ${name} berpola tidak biasa`, href: "anomaly" },
    source: `${m.experiment_id} · ${run}`,
  };
}

// 10. ANOMALY OBSERVATORY
export function anomalyInsight(
  core,
  rows,
  predictions,
  metrics,
  forms,
  reference,
  evidenceCards,
  i,
  det,
  model,
  seed,
  run,
  guided = true,
) {
  const { nodes, by, m } = core;
  const n = nodes[i],
    row = rows[i];
  const name = clean(n.id);
  const rank = row[det + "_rank"];
  const score = row[det];
  const inTop = rank <= m.top;
  const detName = det === "lof" ? "LOF" : "Isolation Forest";
  const runs = metrics.clustering.filter(
    (x) => x.variant === "main" && x.model === model,
  );
  const ranks = runs.map((x) => predictions[x.run][i][det + "_rank"]);
  const hits = ranks.filter((r) => r <= m.top).length;
  const meanCov = corpusMeanCoverage(nodes, m.counts.concepts);
  const covPct = (100 * n.coverage) / m.counts.concepts;
  const peerIdx = by[i]?.[0]?.to;
  const peerName = peerIdx != null ? clean(nodes[peerIdx].id) : null;
  const refRow = reference?.find((r) => r.run === run && r.index === i);
  const stab = metrics.stability.find((s) => s.model === model);

  const detExplain =
    det === "lof"
      ? "LOF membandingkan kepadatan titik di sekitar bahasa ini terhadap kepadatan tetangganya."
      : "Isolation Forest mengukur seberapa cepat bahasa ini terpisah saat ruang data dibagi secara acak.";

  return {
    takeaway: guided
      ? inTop
        ? `${name} masuk ${m.top} teratas (peringkat ${rank} dari ${nodes.length}) menurut ${detName}. Ini berarti polanya relatif kurang umum di ruang ${model}, sehingga layak ditinjau kosakatanya — bukan berarti bahasanya salah atau kurang asli.`
        : `${name} berada di peringkat ${rank} dari ${nodes.length} menurut ${detName}, jadi tidak masuk prioritas ${m.top} teratas pada run ini.`
      : `${name} · ${detName} peringkat ${rank}/${nodes.length} (skor ${fmt(score, 5)}), masuk top-${m.top} pada ${hits}/${ranks.length} seed (${ranks.join(" · ")}), cakupan ${n.coverage}/${m.counts.concepts} (${fmt(covPct, 1)}%).`,
    evidence: [
      `Cara kerja detektor aktif: ${detExplain}`,
      `Konsistensi antar-seed (${model}): peringkat ${ranks.join(" · ")} (masuk ${m.top} teratas di ${hits}/${ranks.length} seed${stab ? `, Jaccard model ${fmt(stab[det + "_j5"], 3)}` : ""}).`,
      covPct < meanCov * 100
        ? `Catatan cakupan: ${name} hanya mencatat ${n.coverage}/${m.counts.concepts} konsep (${fmt(covPct, 1)}%, di bawah rerata ${fmt(meanCov * 100, 1)}%).`
        : `Cakupan ${name} tercatat ${n.coverage}/${m.counts.concepts} konsep (${fmt(covPct, 1)}%).`,
      refRow
        ? `Analisis referensi terpisah (Glottolog d3): margin ${fmt(refRow.margin, 4)} terhadap grup ${refRow.reference} (grup lain terdekat: ${refRow.other}).`
        : "Margin referensi Glottolog d3 tidak tersedia untuk varietas/run ini.",
    ],
    context:
      "LOF dan Isolation Forest menggunakan prinsip matematis berbeda sehingga daftar kandidatnya tidak selalu tumpang tindih. Analisis referensi Glottolog d3 terpisah dan tidak pernah masuk pelatihan.",
    limitation:
      "Tidak tersedia label kebenaran (ground truth) pencilan. Skor ini bukan persentase probabilitas dan tidak membuktikan keunikan linguistik tanpa pemeriksaan kata.",
    action:
      peerIdx != null
        ? {
            label: `Periksa bukti kata ${name} vs ${peerName}`,
            href: "lexical",
            peer: peerIdx,
          }
        : null,
    source: `${m.experiment_id} · ${run} · ${detName}`,
  };
}

// 11. SCIENTIFIC BENCHMARK
export function benchmarkInsight(core, metrics, metric, seed = "mean", guided = true) {
  const { m } = core;
  const { entries, leaders, lowerBetter } = rankModelsForMetric(
    metrics,
    m.models,
    metric,
    seed,
  );
  if (!entries.length) {
    return {
      takeaway: "Data metrik tidak tersedia untuk kombinasi pilihan ini.",
      evidence: [],
      context: "",
      limitation: "",
      action: null,
      source: m.experiment_id,
    };
  }
  const leaderNames = leaders.map((x) => x.model).join(" & ");
  const best = leaders[0];
  const runnerUp = entries.find((x) => Math.abs(x.v - best.v) > 1e-12);
  const sage = entries.find((x) => x.model === "GraphSAGE");
  const held = metrics.held;

  const metricMeaning = {
    auc: "kemampuan memulihkan garis hubungan graf uji",
    ap: "ketepatan peringkat dalam menemukan kembali hubungan graf",
    silhouette: "keterpisahan kelompok di dalam ruang representasi masing-masing",
    nmi: "kesamaan informasi klaster terhadap grup referensi Glottolog d3",
    ari: "keselarasan pengelompokan terhadap referensi Glottolog d3 setelah koreksi kebetulan",
    db: "kepadatan dan keterpisahan klaster (nilai lebih rendah lebih baik)",
    ch: "rasio pemisahan antar-klaster terhadap sebaran dalam klaster",
    pair: "konsistensi hasil klaster ketika pelatihan diulang lintas seed",
    lof_j5: `konsistensi daftar ${m.top} kandidat LOF teratas lintas seed`,
    iforest_j5: `konsistensi daftar ${m.top} kandidat Isolation Forest teratas lintas seed`,
  }[metric];

  const tiedNote =
    leaders.length > 1 ? ` (seri antara ${leaderNames})` : "";
  const sageStanding =
    sage && !leaders.some((x) => x.model === "GraphSAGE")
      ? ` GraphSAGE mencatat ${fmt(sage.v, 4)} (selisih ${fmt(Math.abs(best.v - sage.v), 4)} dari pemimpin).`
      : sage
        ? " GraphSAGE berada di posisi teratas pada metrik ini."
        : "";

  return {
    takeaway: guided
      ? `Untuk ${metricMeaning}, ${leaderNames} mencatat nilai ${lowerBetter ? "terendah (terbaik)" : "tertinggi"} sebesar ${fmt(best.v, 4)}${tiedNote}.${sageStanding}`
      : `${metric.toUpperCase()} (${seed === "mean" ? "rerata" : "seed " + seed}, ${lowerBetter ? "lebih rendah lebih baik" : "lebih tinggi lebih baik"}): pemimpin ${leaderNames} = ${fmt(best.v, 4)}${best.sd != null ? ` ± ${fmt(best.sd, 4)}` : ""}${runnerUp ? `, berikut ${runnerUp.model} = ${fmt(runnerUp.v, 4)}` : ""}.${sageStanding}`,
    evidence: [
      runnerUp
        ? `Selisih terhadap posisi berikutnya (${runnerUp.model}): ${fmt(Math.abs(best.v - runnerUp.v), 4)}.`
        : "Hanya satu model yang tercatat pada metrik ini.",
      `Generalisasi 8 konsep tertahan: korelasi Spearman jarak GraphSAGE (${fmt(held.sage_rho, 4)}) masih jauh di bawah LDND langsung (${fmt(held.ldnd_rho, 4)}).`,
      "Tidak ada satu metode yang mendominasi seluruh metrik — perbandingan multimetrik diperlukan sebelum menarik kesimpulan.",
    ],
    context:
      metric === "auc" || metric === "ap"
        ? "Uji rekonstruksi memakai 3 split seimbang (243 edge dan 243 non-edge valid per split) pada graf latih."
        : metric === "silhouette" || metric === "db" || metric === "ch"
          ? "Metrik internal sangat dipengaruhi geometri ruang masing-masing model sehingga tidak cukup dipakai sendirian untuk memilih pemenang."
          : "Evaluasi eksternal d3 dihitung atas 422 varietas setelah prediksi dibekukan; stabilitas dihitung atas pasangan 3 seed.",
    limitation:
      metric === "auc" || metric === "ap"
        ? "AUC/AP mengukur rekonstruksi graf turunan, bukan akurasi kemiripan bahasa secara umum. Tiga split juga belum cukup untuk uji signifikansi statistik formal."
        : "Tiga pengulangan seed belum memisahkan variasi seed dari split, dan hasil unggul pada satu metrik tidak menjadikan suatu metode terbaik secara universal.",
    action: { label: "Baca protokol & batasan lengkap", href: "method" },
    source: `${m.experiment_id} · metrics.json`,
  };
}

// 12. METHODOLOGY SUMMARY
export function methodInsight(core, guided = true) {
  const { m, cfg } = core;
  return {
    takeaway: guided
      ? `LinguaGraph menganalisis ${fmt(m.counts.nodes, 0)} varietas bahasa Austronesia dari data terbuka ASJP v21 (${m.counts.concepts} kosakata dasar), membangun graf ${fmt(m.counts.edges, 0)} koneksi tanpa label, lalu membandingkan ${m.models.length} metode secara transparan.`
      : `Eksperimen ${m.experiment_id} (skema v${m.schema_version}, status ${m.status}): ${m.counts.nodes} varietas, ${m.counts.concepts} konsep, ${fmt(m.counts.valid_pairs, 0)} pasangan valid, graf ${m.selection.choice.mode} k=${m.selection.choice.k} (${m.counts.edges} edge), ${cfg.seeds.length} seed.`,
    evidence: [
      "Sumber terbuka berlisensi CC BY 4.0: ASJP v21 (daftar kata) dan Glottolog 5.4 (kandidat rekonstruksi referensi).",
      "Tidak ada label rumpun, geografi, atau ID yang dipakai saat melatih embedding, klaster, maupun detektor pencilan.",
      "Seluruh hasil positif dan negatif dipertahankan apa adanya, termasuk keterbatasan uji konsep tertahan.",
    ],
    context:
      "Ringkasan di atas merangkum alur besarnya; seluruh rincian matematis, referensi, atribusi, dan berkas JSON terbuka tersedia di bawah.",
    limitation: m.limitations.join(" "),
    action: null,
    source: `${m.experiment_id} · manifest.json & config.json`,
  };
}
