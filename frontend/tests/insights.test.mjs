import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  ID,
  neighborhood,
  aggregate,
  align,
  pairIndex,
  terms,
} from "../src/science.mjs";
import { glossary, moduleMeta, explorationSteps } from "../src/glossary.mjs";
import {
  STORY_DURATION,
  storyChapters,
  storySubtitles,
  storyCues,
  activeChapterAt,
  activeSubtitleAt,
  activeCueIndexAt,
  stateAtTime,
  formatClock,
} from "../src/director.mjs";
import {
  pairDistribution,
  percentileCloser,
  rankModelsForMetric,
  overviewInsight,
  languageInsight,
  graphInsight,
  atlasInsight,
  lexicalInsight,
  knnInsight,
  gnnInsight,
  embeddingInsight,
  clusterInsight,
  anomalyInsight,
  benchmarkInsight,
  methodInsight,
} from "../src/insights.mjs";

const read = (k) =>
  JSON.parse(fs.readFileSync("public/" + ID + "/" + k + ".json", "utf8"));

const m = read("manifest");
const nodes = read("nodes");
const edges = read("edges");
const cfg = read("config");
const catalog = read("catalog");
const pairs = read("pairs");
const forms = read("forms");
const ldn = read("ldn");
const metrics = read("metrics");
const predList = read("predictions");
const reference = read("reference");
const evidence = read("evidence");
const x = read("features");
const neural0 = read("neural-0");
const projSage0 = read("main-GraphSAGE-0");

const by = neighborhood(edges, nodes.length);
const predictions = Object.fromEntries(m.model_runs.map((k) => [k, []]));
for (const p of predList) predictions[p.run][p.index] = p;

const core = {
  m,
  nodes,
  edges,
  cfg,
  catalog,
  by,
  index: (id) => nodes.findIndex((n) => n.id === id),
};

function makeLexicalList(aIdx, bIdx) {
  return forms.mapping.map((_, j) => {
    const a = forms.grid[aIdx][j],
      b = forms.grid[bIdx][j];
    const scores = a.flatMap((v) =>
      b.map((w) => align(v.tokens, w.tokens).distance),
    );
    return {
      a,
      b,
      j,
      ld: scores.length
        ? scores.reduce((s, v) => s + v, 0) / scores.length
        : null,
    };
  });
}

test("glossary and adaptive module catalog cover all 12 Explore modules", () => {
  assert.equal(Object.keys(moduleMeta).length, 12);
  assert.equal(explorationSteps.length, 8);
  for (const key of ["node", "edge", "knn", "ldn", "ldnd", "embedding", "klaster", "lof", "iforest", "auc", "ari"]) {
    assert.ok(glossary[key]?.short && glossary[key]?.detail);
  }
});

test("pairDistribution and percentileCloser handle valid pairs, zero, LDND > 1, and invalid nulls", () => {
  const stats = pairDistribution(pairs);
  assert.equal(stats.count, m.counts.valid_pairs);
  assert.ok(stats.aboveOne > 0, "Real ASJP dataset contains LDND > 1 values");
  assert.equal(percentileCloser(stats, null), null);
  assert.equal(percentileCloser(stats, NaN), null);
  const pZero = percentileCloser(stats, 0);
  assert.equal(pZero.rank, 1);
  assert.ok(pZero.closerThanPct > 99);
  const pMax = percentileCloser(stats, stats.max);
  assert.equal(pMax.closerThanPct, 0);
});

test("lexicalInsight handles real connected pair, non-edge pair, invalid pair, LDND > 1, and zero distance", () => {
  // 1. Real connected pair: MINANGKABAU & MALAY
  const minang = core.index("MINANGKABAU"),
    malay = core.index("MALAY");
  const insConn = lexicalInsight(
    core,
    forms,
    pairs,
    ldn,
    minang,
    malay,
    makeLexicalList(minang, malay),
    true,
  );
  assert.ok(insConn.takeaway.includes("tersedia pada"));
  assert.ok(insConn.takeaway.includes("terhubung langsung"));
  assert.ok(insConn.highlights.edge != null);
  assert.ok(!insConn.takeaway.includes("kata yang sama"));

  // 2. Non-edge pair: ACEH & MALAY
  const aceh = core.index("ACEH");
  const insNonEdge = lexicalInsight(
    core,
    forms,
    pairs,
    ldn,
    aceh,
    malay,
    makeLexicalList(aceh, malay),
    true,
  );
  assert.equal(insNonEdge.highlights.edge, null);
  assert.ok(insNonEdge.takeaway.includes("tidak terhubung langsung"));

  // 3. Real invalid pair (dist === null)
  let badA = -1,
    badB = -1;
  outerNull: for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (pairs.distance[pairIndex(i, j, nodes.length)] === null) {
        badA = i;
        badB = j;
        break outerNull;
      }
    }
  }
  assert.ok(badA >= 0, "Expected at least one invalid pair in real data");
  const insInvalid = lexicalInsight(
    core,
    forms,
    pairs,
    ldn,
    badA,
    badB,
    makeLexicalList(badA, badB),
    true,
  );
  assert.ok(insInvalid.takeaway.includes("belum memenuhi syarat"));

  // 4. Real pair with LDND > 1
  let gtA = -1,
    gtB = -1;
  outerGt: for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d = pairs.distance[pairIndex(i, j, nodes.length)];
      if (d != null && d > 1) {
        gtA = i;
        gtB = j;
        break outerGt;
      }
    }
  }
  assert.ok(gtA >= 0, "Expected at least one LDND > 1 pair");
  const insGt1 = lexicalInsight(
    core,
    forms,
    pairs,
    ldn,
    gtA,
    gtB,
    makeLexicalList(gtA, gtB),
    true,
  );
  assert.ok(insGt1.evidence.some((e) => e.includes("melebihi 1")));

  // 5. Synthetic zero distance + missing source edge case
  const fakePairs = {
    distance: pairs.distance.map((v, idx) =>
      idx === pairIndex(aceh, malay, nodes.length) ? 0 : v,
    ),
    shared: pairs.shared,
  };
  const insZero = lexicalInsight(
    core,
    forms,
    fakePairs,
    ldn,
    aceh,
    malay,
    makeLexicalList(aceh, malay),
    true,
  );
  assert.ok(insZero.takeaway.includes("identik (LDND 0,000)"));
});

test("benchmarkInsight respects metric direction (Davies-Bouldin lower-is-better) and handles tied leaders", () => {
  const auc = benchmarkInsight(core, metrics, "auc", "mean", true);
  assert.ok(auc.takeaway.includes("FixedMean"));
  assert.ok(auc.limitation.includes("bukan akurasi kemiripan bahasa"));

  const db = benchmarkInsight(core, metrics, "db", "mean", true);
  assert.ok(db.takeaway.includes("GraRep"));
  assert.ok(db.takeaway.includes("terendah (terbaik)"));

  const ari = benchmarkInsight(core, metrics, "ari", "mean", false);
  assert.ok(ari.takeaway.includes("GraRep"));

  // Synthetic tie test
  const tiedMetrics = {
    ...metrics,
    benchmark: metrics.benchmark.map((r) =>
      r.model === "GraphSAGE" || r.model === "FixedMean"
        ? { ...r, auc_mean: 0.9665 }
        : r,
    ),
  };
  const tiedRank = rankModelsForMetric(tiedMetrics, m.models, "auc", "mean");
  assert.equal(tiedRank.leaders.length, 2);
  const tiedIns = benchmarkInsight(core, tiedMetrics, "auc", "mean", true);
  assert.ok(tiedIns.takeaway.includes("seri antara"));
});

test("gnnInsight synchronizes all 7 steps and detects counterfactual shifts accurately", () => {
  const aceh = core.index("ACEH");
  const { mean, z } = aggregate(x, neural0, aceh, by[aceh], 1, 1);
  const act = neural0.embedding[aceh];
  for (let s = 0; s <= 6; s++) {
    const ins = gnnInsight(
      core,
      neural0,
      x,
      aceh,
      true,
      s,
      1,
      1,
      z,
      mean,
      act,
      0,
      true,
    );
    assert.ok(ins.takeaway.length > 20);
    assert.ok(ins.evidence.some((e) => e.includes("Rekonstruksi eksak")));
  }
  const shifted = aggregate(x, neural0, aceh, by[aceh], 1, 0);
  const cfIns = gnnInsight(
    core,
    neural0,
    x,
    aceh,
    true,
    5,
    1,
    0,
    shifted.z,
    shifted.mean,
    act,
    0,
    true,
  );
  assert.ok(cfIns.takeaway.includes("β = 0"));
  assert.ok(cfIns.evidence.some((e) => e.includes("Simulasi counterfactual")));
});

test("all remaining module insight functions produce valid data-grounded explanations", () => {
  const aceh = core.index("ACEH");
  const rows = predictions["main-GraphSAGE-0"];

  const ov = overviewInsight(core, metrics, true);
  assert.ok(ov.takeaway.includes("445"));

  const lang = languageInsight(core, rows, aceh, "GraphSAGE", 0, true);
  assert.ok(lang.takeaway.includes("ACEH"));

  const grNode = graphInsight(core, rows, aceh, null, edges, false, false, "GraphSAGE", 0, true);
  assert.ok(grNode.takeaway.includes("ACEH"));
  const grEdge = graphInsight(core, rows, aceh, edges[0], edges, false, false, "GraphSAGE", 0, true);
  assert.ok(grEdge.takeaway.includes("LDND"));

  const atl = atlasInsight(core, rows, aceh, null, false, true, "GraphSAGE", 0, true);
  assert.ok(atl.limitation.includes("tidak menggambarkan seluruh wilayah penutur"));

  const kn = knnInsight(
    core,
    { edges: edges.slice(0, 700), components: 12, isolates: 4, degree: new Uint16Array(nodes.length).fill(3), sigma: 0.5 },
    5,
    "mutual",
    aceh,
    true,
  );
  assert.ok(kn.takeaway.includes("berkurang"));
  assert.ok(kn.takeaway.includes("12 komponen"));

  const embLoading = embeddingInsight(core, null, rows, aceh, "GraRep", 0, false, true, true);
  assert.ok(embLoading.takeaway.includes("Sedang memuat"));
  const embReady = embeddingInsight(core, projSage0, rows, aceh, "GraphSAGE", 0, false, false, true);
  assert.ok(embReady.takeaway.includes("26,9%"));

  const cl = clusterInsight(
    core,
    rows,
    predictions,
    metrics,
    forms,
    aceh,
    "main-GraphSAGE-0",
    "main-GraRep-0",
    "GraphSAGE",
    0,
    0,
    true,
  );
  assert.ok(cl.takeaway.includes("Kelompok #"));

  const anom = anomalyInsight(
    core,
    rows,
    predictions,
    metrics,
    forms,
    reference,
    evidence,
    aceh,
    "lof",
    "GraphSAGE",
    0,
    "main-GraphSAGE-0",
    true,
  );
  assert.ok(anom.takeaway.includes("LOF"));
  assert.ok(anom.limitation.includes("ground truth"));

  const met = methodInsight(core, true);
  assert.ok(met.takeaway.includes("445"));
});

test("Ghost Director cue sheet, chapters, subtitles, and variety references align with real data", () => {
  assert.equal(storyChapters.length, 8);
  assert.ok(storySubtitles.length >= 20);
  assert.ok(storyCues.length >= 25);

  // Monotonic chapter and cue ordering within STORY_DURATION
  for (let k = 0; k < storyChapters.length; k++) {
    const ch = storyChapters[k];
    assert.ok(ch.start >= 0 && ch.end > ch.start && ch.end <= STORY_DURATION + 0.01);
    if (k > 0) assert.equal(ch.start, storyChapters[k - 1].end);
  }
  for (let k = 0; k < storyCues.length; k++) {
    const c = storyCues[k];
    assert.ok(c.at >= 0 && c.at <= STORY_DURATION);
    if (k > 0) assert.ok(c.at >= storyCues[k - 1].at, `Cue ${c.id} out of order`);
    if (c.variety) assert.ok(core.index(c.variety) >= 0, `Unknown variety ${c.variety}`);
    if (c.other) assert.ok(core.index(c.other) >= 0, `Unknown other ${c.other}`);
    if (c.concept) assert.ok(terms.includes(c.concept), `Unknown concept ${c.concept}`);
  }
  assert.equal(activeChapterAt(0), 0);
  assert.equal(activeChapterAt(100), 4);
  assert.equal(activeChapterAt(176), 7);
  assert.ok(activeSubtitleAt(100).text.includes("pulsa cahaya"));
  assert.equal(storyCues[activeCueIndexAt(100)].id, "s5-pulse");
  assert.equal(formatClock(185), "03:05");

  // Single-pass stateAtTime accumulation guarantees exact audio-synced visual states
  const sMapContrast = stateAtTime(33);
  assert.equal(sMapContrast.chapter, 1);
  assert.equal(sMapContrast.mapMode, "contrast");
  assert.equal(sMapContrast.variety, "MENTAWAI");

  const sMapBridge = stateAtTime(40);
  assert.equal(sMapBridge.chapter, 1);
  assert.equal(sMapBridge.mapMode, "bridge");
  assert.equal(sMapBridge.variety, "MALAY");
  assert.equal(sMapBridge.other, "MALAY_PAPUAN");

  const sKnnFull = stateAtTime(75);
  assert.equal(sKnnFull.chapter, 3);
  assert.equal(sKnnFull.knnView, "network");
  assert.equal(sKnnFull.knnMode, "union");

  const sMidKnn = stateAtTime(82);
  assert.equal(sMidKnn.chapter, 3);
  assert.equal(sMidKnn.knnView, "network");
  assert.equal(sMidKnn.knnMode, "mutual");
  assert.equal(sMidKnn.knnK, 3);

  const sMidGnn = stateAtTime(100);
  assert.equal(sMidGnn.chapter, 4);
  assert.equal(sMidGnn.gnnStep, 3);
  assert.equal(sMidGnn.variety, "MINANGKABAU");

  const sClusterAll = stateAtTime(113);
  assert.equal(sClusterAll.chapter, 5);
  assert.equal(sClusterAll.clusterView, "all");

  const sClusterFocus = stateAtTime(121);
  assert.equal(sClusterFocus.chapter, 5);
  assert.equal(sClusterFocus.clusterView, "focus");
  assert.equal(sClusterFocus.variety, "MALAY");

  const sMidLex = stateAtTime(60);
  assert.equal(sMidLex.chapter, 2);
  assert.equal(sMidLex.concept, "hidung");
  assert.equal(sMidLex.showLdnd, true);

  const sFinale = stateAtTime(182);
  assert.equal(sFinale.chapter, 7);
  assert.equal(sFinale.finale, true);
  assert.equal(sFinale.benchMetric, "pair");
});
