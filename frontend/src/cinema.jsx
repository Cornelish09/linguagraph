import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, RotateCcw, X } from "lucide-react";
import { useApp, useResource } from "./store";
import { Stage, Bars, Finder } from "./ui";
import { Alignment } from "./story";
import { nameOf } from "./reading";
import { fmt, terms, tint, aggregate, pairIndex } from "./science.mjs";
import {
  pairDistribution,
  percentileCloser,
  corpusMeanCoverage,
} from "./insights.mjs";
import { storyChapters } from "./director.mjs";

const gnnStepMeta = [
  { name: "Pilih pusat", desc: "Fokus satu bahasa beserta 128 ciri kata miliknya." },
  { name: "Kenali tetangga", desc: "Sorot semua bahasa yang terhubung langsung di graf." },
  { name: "Baca fitur", desc: "Setiap tetangga menyiapkan vektor ciri kosakatanya." },
  { name: "Kirim pesan", desc: "Pulsa cahaya mengalir dari seluruh tetangga ke pusat." },
  { name: "Rata-rata", desc: "Pesan tetangga dirata-ratakan tanpa bobot (Mean)." },
  { name: "Transformasi", desc: "Gabungkan ciri diri dan tetangga lewat bobot terlatih." },
  { name: "Vektor 64D", desc: "Hasil akhir berupa 64 angka ternormalisasi L2." },
];

const sampleWords = ["air", "mata", "hidung"];

function useLiveKnn(pairs, n, k, mode) {
  const [val, setVal] = useState(null);
  const worker = useRef(null);
  const req = useRef(0);
  const ready = useRef(false);

  useEffect(() => {
    if (!pairs) return;
    const w = (worker.current = new Worker(
      new URL("./knn.worker.mjs", import.meta.url),
      { type: "module" },
    ));
    w.onmessage = (e) => {
      if (e.data.id === req.current) setVal(e.data);
    };
    return () => {
      w.terminate();
      ready.current = false;
    };
  }, [pairs]);

  useEffect(() => {
    if (!pairs || !worker.current) return;
    worker.current.postMessage({
      pairs: ready.current ? null : pairs,
      n,
      k,
      mode,
      id: ++req.current,
    });
    ready.current = true;
  }, [pairs, n, k, mode]);

  return val;
}

const StoryCinema = React.memo(function StoryCinema({
  chapterIndex,
  cueCommand,
  playing,
  pauseTour,
  stopTour,
  startTour,
}) {
  const { core, i, pick, metrics, predictions } = useApp();
  const { m, nodes, edges, by } = core;

  // Live scene states driven synchronously by Ghost Director AND manual clicks
  const [s1Beat, setS1Beat] = useState(0);
  const [mapMode, setMapMode] = useState("corpus");
  const [wordBeat, setWordBeat] = useState(-1);
  const [concept, setConcept] = useState(terms.indexOf("mata"));
  const [replayNonce, setReplayNonce] = useState(0);
  const [showLdnd, setShowLdnd] = useState(false);
  const [knnView, setKnnView] = useState("star");
  const [knnMode, setKnnMode] = useState("union");
  const [knnK, setKnnK] = useState(m.selection.choice.k);
  const [gnnStep, setGnnStep] = useState(0);
  const [clusterView, setClusterView] = useState("all");
  const [anomBeat, setAnomBeat] = useState(0);
  const [benchMetric, setBenchMetric] = useState("auc");
  const [benchFocus, setBenchFocus] = useState(null);
  const [finale, setFinale] = useState(false);

  useEffect(() => {
    const cmd = cueCommand;
    if (!cmd) return;
    if (cmd.s1Beat !== undefined) setS1Beat(cmd.s1Beat);
    if (cmd.mapMode !== undefined) setMapMode(cmd.mapMode);
    if (cmd.wordBeat !== undefined) setWordBeat(cmd.wordBeat);
    if (cmd.concept !== undefined) setConcept(cmd.concept);
    if (cmd.replayAlign) setReplayNonce((n) => n + 1);
    if (cmd.showLdnd !== undefined) setShowLdnd(Boolean(cmd.showLdnd));
    if (cmd.knnView !== undefined) setKnnView(cmd.knnView);
    if (cmd.knnMode !== undefined) setKnnMode(cmd.knnMode);
    if (cmd.knnK !== undefined) setKnnK(cmd.knnK);
    if (cmd.gnnStep !== undefined) setGnnStep(cmd.gnnStep);
    if (cmd.clusterView !== undefined) setClusterView(cmd.clusterView);
    if (cmd.anomBeat !== undefined) setAnomBeat(cmd.anomBeat);
    if (cmd.benchMetric !== undefined) setBenchMetric(cmd.benchMetric);
    if (cmd.benchFocus !== undefined) setBenchFocus(cmd.benchFocus);
    if (cmd.finale !== undefined) setFinale(Boolean(cmd.finale));
  }, [cueCommand?.seq]);

  useEffect(() => {
    if (chapterIndex !== 7 && finale) setFinale(false);
  }, [chapterIndex, finale]);

  // Preload real artifacts ahead of time so every scene transitions cleanly with zero blank frame
  const forms = useResource("forms");
  const pairs = useResource(chapterIndex >= 1 && chapterIndex <= 4 ? "pairs" : null);
  const neural = useResource(chapterIndex >= 3 && chapterIndex <= 5 ? "neural-0" : null);
  const feats = useResource(chapterIndex >= 3 && chapterIndex <= 5 ? "features" : null);
  const proj = useResource(chapterIndex >= 4 && chapterIndex <= 6 ? m.primary : null);

  const primaryRows = predictions?.[m.primary];
  const minangIdx = core.index("MINANGKABAU");
  const malayIdx = core.index("MALAY");
  const mentawaiIdx = core.index("MENTAWAI");
  const papuanMalayIdx = core.index("MALAY_PAPUAN");

  // Live Web Worker kNN graph for Scene 4
  const knnGraph = useLiveKnn(
    chapterIndex === 3 ? pairs : null,
    nodes.length,
    knnK,
    knnMode,
  );

  // Live GraphSAGE real learned weights for Scene 5
  const gnnVec = useMemo(() => {
    if (chapterIndex !== 4 || !neural || !feats) return null;
    return aggregate(feats, neural, minangIdx, by[minangIdx], 1, 1);
  }, [chapterIndex, neural, feats, minangIdx, by]);

  // Real cluster members & count for Scene 6
  const totalClusters = useMemo(() => {
    if (!primaryRows) return 0;
    return new Set(primaryRows.map((r) => r.cluster)).size;
  }, [primaryRows]);

  const clusterShow = useMemo(() => {
    if (chapterIndex !== 5 || !primaryRows) return null;
    const cid = primaryRows[minangIdx]?.cluster;
    return new Set(
      primaryRows.filter((r) => r.cluster === cid).map((r) => r.index),
    );
  }, [chapterIndex, primaryRows, minangIdx]);

  const featuredPeers = useMemo(() => {
    const ids = [
      "MINANGKABAU",
      "MALAY",
      "BANJARESE_MALAY",
      "AMBON_MALEIS",
      "ACEH",
      "BALI",
    ];
    return ids.map((id) => core.index(id)).filter((idx) => idx >= 0);
  }, [core]);

  // Real LOF top 23 markers for Scene 7
  const lofTop = useMemo(() => {
    if (!primaryRows) return null;
    return new Set(
      [...primaryRows]
        .sort((a, b) => a.lof_rank - b.lof_rank)
        .slice(0, m.top)
        .map((r) => r.index),
    );
  }, [primaryRows, m.top]);

  // Real lexical evidence for Mentawai vs nearest graph peer (Scene 7)
  const mentawaiPeer = by[mentawaiIdx]?.[0]?.to;
  const mentawaiDiffs = useMemo(() => {
    if (!forms || mentawaiPeer == null) return [];
    return forms.grid[mentawaiIdx]
      .map((a, j) => ({ a, b: forms.grid[mentawaiPeer][j], j }))
      .filter(
        ({ a, b }) =>
          a.length &&
          b.length &&
          !a.some((x) => b.some((y) => y.form === x.form)),
      )
      .slice(0, 3);
  }, [forms, mentawaiIdx, mentawaiPeer]);

  // Real edges for Scene 2 Contrast (Minangkabau <-> Mentawai) & Ocean Bridge (Malay <-> Malay Papuan)
  const findEdge = (a, b) =>
    edges.find(
      (e) =>
        (e.source === a && e.target === b) ||
        (e.source === b && e.target === a),
    );
  const contrastEdge = useMemo(() => findEdge(minangIdx, mentawaiIdx), [edges, minangIdx, mentawaiIdx]);
  const bridgeEdge = useMemo(() => findEdge(malayIdx, papuanMalayIdx), [edges, malayIdx, papuanMalayIdx]);
  const lexPairEdge = useMemo(() => findEdge(minangIdx, malayIdx), [edges, minangIdx, malayIdx]);

  const airIdx = terms.indexOf("air");
  const mataIdx = terms.indexOf("mata");
  const formText = (nodeIdx, cIdx) => forms?.grid?.[nodeIdx]?.[cIdx]?.[0]?.form || "—";

  // Real benchmark bars for Scene 8
  const benchRows = useMemo(() => {
    if (!metrics) return [];
    const isStab = benchMetric === "pair";
    return m.models
      .map((model) => {
        const row = metrics.benchmark.find((r) => r.model === model);
        const st = metrics.stability.find((r) => r.model === model);
        const v = isStab ? st?.ari : row?.[benchMetric + "_mean"];
        const sd = isStab ? null : row?.[benchMetric + "_std"];
        return { model, v, sd };
      })
      .filter((r) => r.v != null)
      .sort((a, b) => b.v - a.v)
      .slice(0, 6);
  }, [metrics, m.models, benchMetric]);

  const meanCoverage = useMemo(
    () => 100 * corpusMeanCoverage(nodes, m.counts.concepts),
    [nodes, m.counts.concepts],
  );

  // Pair stats for Scene 3 (Minangkabau <-> Malay)
  const pairPos = pairIndex(minangIdx, malayIdx, nodes.length);
  const pairDistVal = lexPairEdge?.distance ?? pairs?.distance?.[pairPos];
  const pairRank = useMemo(() => {
    if (!pairs || pairDistVal == null) return null;
    const stats = pairDistribution(pairs);
    return percentileCloser(stats, pairDistVal);
  }, [pairs, pairDistVal]);

  const isBackdropDimmed = chapterIndex === 2 || chapterIndex === 7;

  // Declarative zero-fight WebGL Scene & smooth camGoal choreography across ALL 8 chapters!
  const cinemaScene = useMemo(() => {
    const groups = primaryRows ? primaryRows.map((r) => r.cluster) : null;

    if (chapterIndex === 0) {
      const camGoal =
        s1Beat === 0
          ? { yaw: -0.02, pitch: 0, zoom: 1.0 }
          : s1Beat === 1
            ? { yaw: 0.02, pitch: 0.01, zoom: 1.07 }
            : { yaw: 0.04, pitch: 0.02, zoom: 1.12 };
      return {
        key: "cinema-intro",
        cinema: true,
        opening: true,
        geo: true,
        hero: false,
        noLabels: true,
        camGoal,
        i: minangIdx,
        edges,
        hideEdges: false,
      };
    }

    if (chapterIndex === 1 || chapterIndex === 2) {
      const isContrast = mapMode === "contrast";
      const isBridge = mapMode === "bridge";
      const camGoal = isContrast
        ? { yaw: -0.25, pitch: 0.02, zoom: 1.38 }
        : isBridge
          ? { yaw: 0.01, pitch: 0, zoom: 0.96 }
          : { yaw: 0.0, pitch: 0, zoom: 0.94 };
      return {
        key: "cinema-atlas",
        cinema: true,
        geo: true,
        paused: chapterIndex === 2 ? true : undefined,
        noLabels: chapterIndex === 2 || mapMode === "corpus",
        camGoal,
        cinemaPair:
          chapterIndex === 1 && isContrast
            ? [minangIdx, mentawaiIdx]
            : chapterIndex === 1 && isBridge
              ? [malayIdx, papuanMalayIdx]
              : null,
        cinemaPairMode: isBridge ? "bridge" : isContrast ? "contrast" : null,
        i: isContrast ? mentawaiIdx : isBridge ? malayIdx : minangIdx,
        edges,
        hideEdges: false,
      };
    }

    if (chapterIndex === 3) {
      const isStar = knnView === "star";
      return {
        key: "cinema-knn",
        cinema: true,
        geo: false,
        focus: isStar,
        network: !isStar,
        reveal: isStar,
        noLabels: !isStar,
        camGoal: isStar
          ? { yaw: 0.0, pitch: 0.0, zoom: 1.08 }
          : { yaw: knnMode === "mutual" ? 0.14 : -0.06, pitch: 0.05, zoom: 0.96 },
        i: minangIdx,
        edges: knnGraph?.edges || edges,
      };
    }

    if (chapterIndex === 4) {
      return {
        key: "cinema-gnn",
        cinema: true,
        geo: false,
        focus: true,
        lab: true,
        step: gnnStep,
        pulse: gnnStep === 3,
        hideEdges: gnnStep === 0,
        camGoal: {
          yaw: gnnStep >= 4 ? 0.08 : 0.0,
          pitch: 0.02,
          zoom: gnnStep === 0 ? 1.12 : gnnStep >= 4 ? 1.06 : 1.0,
        },
        i: minangIdx,
        edges,
        alpha: 1,
        beta: 1,
      };
    }

    if (chapterIndex === 5) {
      const isAll = clusterView === "all";
      return {
        key: "cinema-cluster",
        cinema: true,
        geo: false,
        focus: false,
        noLabels: isAll,
        camGoal: isAll
          ? { yaw: -0.1, pitch: 0.06, zoom: 0.96 }
          : { yaw: 0.12, pitch: 0.02, zoom: 1.06 },
        i,
        edges,
        groups,
        show: isAll ? null : clusterShow,
        points: proj?.points,
        hideEdges: isAll,
      };
    }

    // Scene 7 (Anomaly Spotlight) & Scene 8 (dimmed ambient backdrop)
    return {
      key: "cinema-anomaly",
      cinema: true,
      geo: false,
      focus: true,
      spotlight: true,
      paused: chapterIndex === 7 ? true : undefined,
      noLabels: chapterIndex === 7,
      camGoal: {
        yaw: anomBeat >= 1 ? 0.14 : 0.0,
        pitch: 0.03,
        zoom: anomBeat === 2 ? 1.06 : 1.0,
      },
      i: mentawaiIdx,
      edges,
      marks: lofTop,
    };
  }, [
    chapterIndex,
    s1Beat,
    mapMode,
    knnView,
    knnMode,
    gnnStep,
    clusterView,
    anomBeat,
    i,
    edges,
    primaryRows,
    lofTop,
    minangIdx,
    malayIdx,
    mentawaiIdx,
    papuanMalayIdx,
    knnGraph,
    clusterShow,
    proj,
  ]);

  const curChapter = storyChapters[chapterIndex] || storyChapters[0];
  const mentawaiCovPct = (100 * nodes[mentawaiIdx].coverage) / m.counts.concepts;

  const manual = (fn) => () => {
    if (playing) pauseTour(true);
    fn();
  };

  return (
    <section
      className={"cinemaRoot chScene-" + chapterIndex}
      aria-label="Presentasi Cerita LinguaGraph"
    >
      {/* Minimal Architectural Top Bar */}
      <div className="cinemaTopBar">
        <div className="cinemaIndex mono">
          <i className="cinemaTick" aria-hidden="true" />
          <span>
            0{curChapter.num} / 08 · {curChapter.title.toUpperCase()}
          </span>
        </div>
        <button
          type="button"
          className="cinemaTopExit"
          aria-label="Keluar dari Cerita"
          title="Keluar ke eksplorasi bebas (Esc)"
          onClick={stopTour}
        >
          <X size={14} aria-hidden="true" />
          <span>Keluar</span>
          <kbd className="mono">Esc</kbd>
        </button>
      </div>

      {/* Permanently Mounted Live 3D WebGL Stage — dims smoothly on 2D scenes */}
      <div className={"cinemaStage" + (isBackdropDimmed ? " dimmed" : "")}>
        <Stage scene={cinemaScene} />
      </div>

      {/* ============ SCENE 1: PEMBUKA ============ */}
      {chapterIndex === 0 && (
        <div className="cinemaHeroStage">
          <div className="cHeroCopy">
            <span className={"cMetaTag mono" + (s1Beat >= 1 ? " lit" : "")}>
              LINGUAGRAPH · ASJP v21
            </span>
            <h1>
              Ratusan bahasa.
              <br />
              <em>Satu jaringan kata.</em>
            </h1>
            <div className="cRule" aria-hidden="true" />
            <div
              className={"cHeroMetrics" + (s1Beat >= 2 ? " lit" : "")}
              data-cinema="s1-kpis"
            >
              <div>
                <b className="mono">{fmt(nodes.length, 0)}</b>
                <span>Varietas</span>
              </div>
              <div>
                <b className="mono">{m.counts.concepts}</b>
                <span>Konsep</span>
              </div>
              <div>
                <b className="mono">{fmt(edges.length, 0)}</b>
                <span>Garis</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============ SCENE 2: PETA ASJP (CORPUS → CONTRAST → OCEAN BRIDGE) ============ */}
      {chapterIndex === 1 && (
        <aside className="cRail" aria-label="Perbandingan sebaran geografis">
          <div className="cRailInner">
            <span className="cMetaTag mono">
              {mapMode === "corpus"
                ? "BASIS DATA TERBUKA · ASJP v21"
                : mapMode === "contrast"
                  ? "DEKAT DI PETA · KATA BEDA"
                  : "DIPISAH LAUT · KATA NYAMBUNG"}
            </span>

            {mapMode === "corpus" && (
              <div className="cBeatPanel" key="s2-corpus">
                <h2 className="cRailTitle">40 Kata Dasar</h2>
                <p className="cRailNote">
                  445 varietas Nusantara dibandingkan lewat kosakata sehari-hari.
                </p>
                <div className="cWordSeq">
                  {sampleWords.map((w, idx) => (
                    <span
                      key={w}
                      className={
                        "cWordBeat" +
                        (wordBeat === idx ? " active" : "") +
                        (wordBeat > idx ? " done" : "")
                      }
                    >
                      <em className="mono">0{idx + 1}</em>
                      <b>{w}</b>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {mapMode === "contrast" && (
              <div className="cBeatPanel" key="s2-contrast">
                <h2 className="cRailTitle">Minangkabau — Mentawai</h2>
                <div className="cDataLine mono">
                  <span>~195 km · Sumatra Barat</span>
                  <span className="cAmber">
                    LDND {fmt(contrastEdge?.distance, 3)}
                  </span>
                </div>
                <dl className="cMiniCompare">
                  <div>
                    <dt>air</dt>
                    <dd className="mono">
                      {formText(minangIdx, airIdx)} <i>≠</i>{" "}
                      <span className="cAmber">{formText(mentawaiIdx, airIdx)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>ikan</dt>
                    <dd className="mono">
                      {formText(minangIdx, terms.indexOf("ikan"))} <i>≠</i>{" "}
                      <span className="cAmber">
                        {formText(mentawaiIdx, terms.indexOf("ikan"))}
                      </span>
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            {mapMode === "bridge" && (
              <div className="cBeatPanel" key="s2-bridge">
                <h2 className="cRailTitle">Malay — Malay Papuan</h2>
                <div className="cDataLine mono">
                  <span>~4.100 km · lintas lautan</span>
                  <span className="cIce">
                    LDND {fmt(bridgeEdge?.distance, 3)}
                  </span>
                </div>
                <dl className="cMiniCompare">
                  <div>
                    <dt>air</dt>
                    <dd className="mono">
                      {formText(malayIdx, airIdx)} <i>=</i>{" "}
                      <span className="cIce">{formText(papuanMalayIdx, airIdx)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>mata</dt>
                    <dd className="mono">
                      {formText(malayIdx, mataIdx)} <i>=</i>{" "}
                      <span className="cIce">{formText(papuanMalayIdx, mataIdx)}</span>
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            <div className="cHairline" />

            <div className="cSegControl cSeg3" role="group" aria-label="Pilih sudut peta">
              <button
                type="button"
                className={mapMode === "corpus" ? "active" : ""}
                data-cinema="s2-corpus"
                onClick={manual(() => {
                  setMapMode("corpus");
                  pick(minangIdx);
                })}
              >
                40 Kata
              </button>
              <button
                type="button"
                className={mapMode === "contrast" ? "active" : ""}
                data-cinema="s2-contrast"
                onClick={manual(() => {
                  setMapMode("contrast");
                  pick(mentawaiIdx);
                })}
              >
                Sebelahan
              </button>
              <button
                type="button"
                className={mapMode === "bridge" ? "active" : ""}
                data-cinema="s2-bridge"
                onClick={manual(() => {
                  setMapMode("bridge");
                  pick(malayIdx);
                })}
              >
                Lintas Laut
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* ============ SCENE 3: KOSAKATA ============ */}
      {chapterIndex === 2 && (
        <div className="cEditorialArena">
          <div className="cArenaTop">
            <span className="cMetaTag mono">PENYELARASAN BUNYI · ASJPCODE</span>
            <h2>
              Minangkabau <span className="cDash">—</span> Melayu
            </h2>
            <div className="cUnderlineTabs" role="tablist" aria-label="Pilih konsep kata">
              {["mata", "hidung", "air"].map((word) => {
                const cIdx = terms.indexOf(word);
                return (
                  <button
                    key={word}
                    type="button"
                    role="tab"
                    aria-selected={concept === cIdx}
                    data-cinema={"s3-" + word}
                    className={concept === cIdx ? "active" : ""}
                    onClick={manual(() => {
                      setConcept(cIdx);
                      setReplayNonce((n) => n + 1);
                    })}
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="cLexSplit">
            <div className="cLexMain" data-cinema="s3-board">
              <div className="cSectionLabel">
                <strong>Konsep “{terms[concept]}”</strong>
                <span className="mono">peka huruf besar/kecil</span>
              </div>
              {forms ? (
                <Alignment
                  key={`c3-${concept}-${replayNonce}`}
                  a={forms.grid[minangIdx][concept][0]}
                  b={forms.grid[malayIdx][concept][0]}
                  labelA="MINANGKABAU"
                  labelB="MELAYU"
                />
              ) : (
                <p className="cMuted">Memuat penyelarasan…</p>
              )}
              <div className="cLegendStrip">
                <span><i className="lgCocok" /> cocok</span>
                <span><i className="lgGanti" /> ganti</span>
                <span><i className="lgSisip" /> sisip</span>
                <span><i className="lgHapus" /> hapus</span>
              </div>
            </div>

            <div
              className={"cLexScore" + (showLdnd ? " lit" : "")}
              data-cinema="s3-ldnd"
            >
              <span className="cMetaTag mono">SKOR JARAK KATA · LDND</span>
              <div className="cBigNum mono">{fmt(pairDistVal, 3)}</div>
              <small className="cMuted">
                Makin kecil makin mirip · bukan persentase
              </small>
              <div className="cHairline" />
              <dl className="cKvList">
                <div>
                  <dt>Konsep bersama</dt>
                  <dd className="mono">
                    {pairs ? `${pairs.shared[pairPos]} / ${m.counts.concepts}` : "33 / 40"}
                  </dd>
                </div>
                <div>
                  <dt>Bobot garis graf</dt>
                  <dd className="mono">{fmt(lexPairEdge?.weight, 3)}</dd>
                </div>
                {pairRank && (
                  <div>
                    <dt>Lebih dekat dari</dt>
                    <dd className="mono">{fmt(pairRank.closerThanPct, 1)}% pasangan</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* ============ SCENE 4: TETANGGA (STAR 5 TETANGGA → FULL 1.623 → MUTUAL SHATTER!) ============ */}
      {chapterIndex === 3 && (
        <aside className="cRail" aria-label="Pengaturan graf tetangga">
          <div className="cRailInner">
            <span className="cMetaTag mono">
              {knnView === "star"
                ? "LANGKAH 1 · PILIH 5 TETANGGA"
                : knnMode === "mutual"
                  ? "ATURAN KETAT · SALING PILIH"
                  : "JARINGAN UTUH · 445 BAHASA"}
            </span>
            <div className="cGiantStat" data-cinema="s4-edges">
              <b className="mono">
                {knnView === "star"
                  ? by[minangIdx].length
                  : fmt(knnGraph?.edges?.length ?? edges.length, 0)}
              </b>
              <span>{knnView === "star" ? "tetangga langsung" : "garis jaringan"}</span>
            </div>

            <div className="cInlineStats">
              <div>
                <b className="mono">
                  {knnView === "star" ? 1 : (knnGraph?.components ?? 1)}
                </b>
                <span>Komponen</span>
              </div>
              <div>
                <b className="mono">
                  {knnView === "star" ? 0 : (knnGraph?.isolates ?? 0)}
                </b>
                <span>Terisolasi</span>
              </div>
            </div>

            <div className="cHairline" />

            <div className="cSegControl" role="group" aria-label="Aturan tetangga">
              <button
                type="button"
                data-cinema="s4-union"
                className={knnMode === "union" && knnK === 5 ? "active" : ""}
                onClick={manual(() => {
                  setKnnView("network");
                  setKnnMode("union");
                  setKnnK(5);
                })}
              >
                Union k=5
              </button>
              <button
                type="button"
                data-cinema="s4-mutual"
                className={knnMode === "mutual" ? "active" : ""}
                onClick={manual(() => {
                  setKnnView("network");
                  setKnnMode("mutual");
                  setKnnK(3);
                })}
              >
                Mutual k=3
              </button>
            </div>

            <p className="cRailNote">
              {knnView === "star"
                ? "Tiap bahasa memilih 5 tetangga dengan jarak kata terkecil (Union menyatukan dua arah)."
                : knnMode === "mutual"
                  ? "Harus saling pilih: jaringan langsung pecah menjadi ratusan pulau kecil terpisah."
                  : "Seluruh 445 varietas tersambung dalam 1 jaringan besar berjumlah 1.623 garis."}
            </p>
          </div>
        </aside>
      )}

      {/* ============ SCENE 5: GRAPHSAGE NEURAL PULSE ============ */}
      {chapterIndex === 4 && (
        <aside className="cRail" aria-label="Tahapan GraphSAGE">
          <div className="cRailInner cGnnRail">
            <span className="cMetaTag mono">SPATIAL GNN · GRAPHSAGE MEAN</span>

            <ol className="cStepList">
              {gnnStepMeta.map((st, idx) => (
                <li key={st.name}>
                  <button
                    type="button"
                    data-cinema={"s5-step-" + idx}
                    className={
                      (idx === gnnStep ? "active " : "") +
                      (idx < gnnStep ? "passed" : "")
                    }
                    onClick={manual(() => setGnnStep(idx))}
                  >
                    <span className="mono">0{idx + 1}</span>
                    <strong>{st.name}</strong>
                  </button>
                </li>
              ))}
            </ol>

            <p className="cRailNote" data-cinema="s5-stage-pill">
              {gnnStepMeta[gnnStep].desc}
            </p>

            {gnnVec && (
              <div
                className={"cVectorBlock" + (gnnStep === 6 ? " lit" : "")}
                data-cinema="s5-bars"
              >
                <span className="mono">
                  {gnnStep < 3
                    ? "FITUR PUSAT · 128D"
                    : gnnStep < 5
                      ? `RATA-RATA ${by[minangIdx].length} TETANGGA · 128D`
                      : "REPRESENTASI AKHIR · 64 ANGKA"}
                </span>
                <Bars
                  data={
                    gnnStep < 3
                      ? feats[minangIdx]
                      : gnnStep < 5
                        ? gnnVec.mean
                        : gnnVec.z
                  }
                />
              </div>
            )}
          </div>
        </aside>
      )}

      {/* ============ SCENE 6: KELOMPOK (FULL 24-CLUSTER GALAXY → ISOLATE KELOMPOK #1) ============ */}
      {chapterIndex === 5 && (
        <aside className="cRail" aria-label="Kelompok otomatis">
          <div className="cRailInner">
            <span className="cMetaTag mono">
              {clusterView === "all"
                ? "RUANG 64D · SELURUH KORPUS"
                : "KLASIFIKASI WARD · 64D"}
            </span>

            {clusterView === "all" ? (
              <div className="cBeatPanel" key="s6-all">
                <div className="cGiantStat">
                  <b className="mono">{totalClusters || 24}</b>
                  <span>kelompok otomatis</span>
                </div>
                <p className="cRailNote">
                  445 varietas dipetakan dari 64 angka GraphSAGE. Satu warna
                  menandai satu kelompok pola kosakata.
                </p>
              </div>
            ) : (
              <div className="cBeatPanel" key="s6-focus">
                <h2 className="cRailTitle cSwatchHead">
                  <i
                    className="cSwatch"
                    style={{
                      background: tint(primaryRows?.[minangIdx]?.cluster ?? 1),
                    }}
                  />
                  Kelompok #{primaryRows?.[minangIdx]?.cluster ?? 1}
                </h2>
                <div className="cDataLine mono">
                  <span>{clusterShow?.size ?? 0} varietas</span>
                  <span>GraphSAGE · seed 0</span>
                </div>

                <div className="cHairline" />

                <div className="cPeerIndex" data-cinema="s6-members">
                  {featuredPeers.map((idx) => (
                    <button
                      key={nodes[idx].id}
                      type="button"
                      data-cinema={"s6-peer-" + nodes[idx].id}
                      className={i === idx ? "active" : ""}
                      onClick={manual(() => pick(idx))}
                    >
                      {nameOf(nodes[idx])}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="cHairline" />

            <div className="cSegControl" role="group" aria-label="Tampilan kelompok">
              <button
                type="button"
                className={clusterView === "all" ? "active" : ""}
                onClick={manual(() => setClusterView("all"))}
              >
                Semua ({totalClusters || 24})
              </button>
              <button
                type="button"
                className={clusterView === "focus" ? "active" : ""}
                onClick={manual(() => {
                  setClusterView("focus");
                  pick(minangIdx);
                })}
              >
                Kelompok #1
              </button>
            </div>

            <div className="cMonoFootnote mono" data-cinema="s6-badge">
              0 LABEL PULAU · 0 LABEL RUMPUN
            </div>
          </div>
        </aside>
      )}

      {/* ============ SCENE 7: PENCILAN ============ */}
      {chapterIndex === 6 && (
        <aside className="cRail" aria-label="Kandidat pencilan">
          <div className="cRailInner">
            <span className="cMetaTag mono">DETEKSI POLA · LOF</span>
            <div className="cAnomHead" data-cinema="s7-rank">
              <h2 className="cRailTitle">Mentawai</h2>
              <span className="cRankTag mono">#1</span>
            </div>
            <div className="cDataLine mono">
              <span>Peringkat 1 / {nodes.length}</span>
              <span>LOF {fmt(primaryRows?.[mentawaiIdx]?.lof, 4)}</span>
            </div>

            <div className="cHairline" />

            <div
              className={"cDiffBlock" + (anomBeat === 1 ? " lit" : "")}
              data-cinema="s7-evidence"
            >
              <span className="cSubLabel">
                vs {mentawaiPeer != null ? nameOf(nodes[mentawaiPeer]) : "tetangga"}
              </span>
              <dl className="cDiffList">
                {mentawaiDiffs.map(({ a, b, j }) => (
                  <div key={j}>
                    <dt>{terms[j]}</dt>
                    <dd className="mono">
                      {a[0].form} <i>/</i> {b[0].form}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="cHairline" />

            <div
              className={"cCovMeter" + (anomBeat === 2 ? " lit" : "")}
              data-cinema="s7-coverage"
            >
              <div className="cCovHead">
                <span>Kelengkapan kata</span>
                <strong className="mono">
                  {nodes[mentawaiIdx].coverage}/{m.counts.concepts} (
                  {fmt(mentawaiCovPct, 0)}%)
                </strong>
              </div>
              <div className="cCovTrack">
                <i style={{ width: `${mentawaiCovPct}%` }} />
                <em
                  style={{ left: `${meanCoverage}%` }}
                  title={`Rerata korpus ${fmt(meanCoverage, 1)}%`}
                />
              </div>
              <small className="cRailNote">
                Di bawah rerata korpus ({fmt(meanCoverage, 1)}%). Bukan bahasa
                salah — kelengkapan data wajib dicek.
              </small>
            </div>
          </div>
        </aside>
      )}

      {/* ============ SCENE 8: PERBANDINGAN & FINALE ============ */}
      {chapterIndex === 7 && (
        <div className="cEditorialArena">
          {!finale ? (
            <>
              <div className="cArenaTop">
                <span className="cMetaTag mono">BENCHMARK JUJUR · 10 METODE</span>
                <h2>
                  {benchMetric === "auc"
                    ? "Rekonstruksi garis jaringan"
                    : "Konsistensi kelompok antar-seed"}
                </h2>
                <div className="cUnderlineTabs" role="tablist" aria-label="Pilih metrik benchmark">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={benchMetric === "auc"}
                    data-cinema="s8-tab-auc"
                    className={benchMetric === "auc" ? "active" : ""}
                    onClick={manual(() => {
                      setBenchMetric("auc");
                      setBenchFocus(null);
                    })}
                  >
                    Tebak garis · AUC
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={benchMetric === "pair"}
                    data-cinema="s8-tab-pair"
                    className={benchMetric === "pair" ? "active" : ""}
                    onClick={manual(() => {
                      setBenchMetric("pair");
                      setBenchFocus("grarep");
                    })}
                  >
                    Stabilitas · ARI
                  </button>
                </div>
              </div>

              <div className="cBenchTable">
                {benchRows.map((row, idx) => {
                  const pct = Math.min(100, row.v * 100);
                  const isSage = row.model === "GraphSAGE";
                  const isBest = idx === 0;
                  const dimmed =
                    (benchFocus === "sage-vs-feat" &&
                      row.model !== "GraphSAGE" &&
                      row.model !== "FeatureOnly") ||
                    (benchFocus === "fixed" && row.model !== "FixedMean") ||
                    (benchFocus === "grarep" && row.model !== "GraRep");
                  const highlighted =
                    (benchFocus === "sage-vs-feat" &&
                      (row.model === "GraphSAGE" || row.model === "FeatureOnly")) ||
                    (benchFocus === "fixed" && row.model === "FixedMean") ||
                    (benchFocus === "grarep" && row.model === "GraRep");
                  return (
                    <div
                      key={row.model}
                      data-cinema={"s8-row-" + row.model}
                      className={
                        "cBenchRow" +
                        (isBest ? " best" : "") +
                        (isSage ? " sage" : "") +
                        (highlighted ? " spotlight" : "") +
                        (dimmed ? " muted" : "")
                      }
                    >
                      <span className="cBenchName">
                        {row.model}
                        {isBest && <em className="mono">#1</em>}
                        {isSage && !isBest && <em className="mono gnn">GNN</em>}
                      </span>
                      <div className="cBenchTrack">
                        <i style={{ width: pct + "%" }} />
                      </div>
                      <b className="mono">
                        {fmt(row.v, 4)}
                        {row.sd != null && <small> ±{fmt(row.sd, 3)}</small>}
                      </b>
                    </div>
                  );
                })}
                <p className="cBenchFootnote">
                  {benchFocus === "sage-vs-feat"
                    ? "Belajar lewat tetangga (+0,0091 AUC): GraphSAGE (0,9581) mengungguli FeatureOnly tanpa tetangga (0,9490)."
                    : benchMetric === "auc"
                      ? "FixedMean (0,9665) masih tipis di atas GraphSAGE (0,9581) pada rekonstruksi garis."
                      : "Untuk stabilitas pengelompokan antar-ulangan (ARI), GraRep mencatat nilai tertinggi (0,9951)."}
                </p>
              </div>
            </>
          ) : (
            <div className="cFinaleStage" data-cinema="s8-finder">
              <span className="cMetaTag mono">EKSPLORASI MANDIRI</span>
              <h2>
                Cari <em>bahasa daerahmu.</em>
              </h2>
              <div className="cFinaleFinder">
                <Finder
                  onPick={(idx) => {
                    pick(idx);
                    stopTour();
                    location.hash = "graph";
                  }}
                />
              </div>
              <div className="cFinaleActions">
                <button
                  type="button"
                  className="cBtnPrimary"
                  onClick={() => {
                    stopTour();
                    location.hash = "graph";
                  }}
                >
                  Jelajahi Jaringan <ArrowRight size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="cBtnGhost"
                  onClick={() => startTour(true)}
                >
                  <RotateCcw size={14} aria-hidden="true" /> Putar Ulang
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
});

export default StoryCinema;
