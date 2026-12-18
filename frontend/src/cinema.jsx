import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  MapPin,
  Network,
  Cpu,
  Layers,
  ScanSearch,
  BarChart3,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Compass,
} from "lucide-react";
import { useApp, useResource } from "./store";
import { Stage, Bars, Finder } from "./ui";
import { Alignment } from "./story";
import { nameOf } from "./reading";
import {
  clean,
  fmt,
  terms,
  tint,
  aggregate,
  pairIndex,
} from "./science.mjs";
import { storyChapters } from "./director.mjs";

const gnnStepMeta = [
  { name: "Pilih pusat", desc: "Fokus pada satu bahasa beserta 128 ciri kata miliknya." },
  { name: "Kenali tetangga", desc: "Sorot semua bahasa yang terhubung langsung di graf." },
  { name: "Baca fitur", desc: "Setiap tetangga menyiapkan vektor ciri kosakatanya." },
  { name: "Kirim pesan", desc: "Pulsa informasi mengalir dari seluruh tetangga ke pusat!" },
  { name: "Rata-rata", desc: "Pesan tetangga dirata-ratakan tanpa bobot (Mean)." },
  { name: "Transformasi", desc: "Gabungkan ciri diri + pesan tetangga lewat bobot terlatih." },
  { name: "64 angka baru", desc: "Hasil akhir: vektor 64 angka ternormalisasi L2." },
];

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

export default function StoryCinema({ director }) {
  const {
    core,
    i,
    pick,
    other,
    setOther,
    metrics,
    predictions,
  } = useApp();
  const { m, nodes, edges, by } = core;
  const { chapterIndex, cueCommand, stopTour, pauseTour } = director;

  // Live scene states controlled by both Ghost Director AND user clicks
  const [concept, setConcept] = useState(terms.indexOf("mata"));
  const [replayNonce, setReplayNonce] = useState(0);
  const [showLdnd, setShowLdnd] = useState(false);
  const [knnMode, setKnnMode] = useState("union");
  const [knnK, setKnnK] = useState(m.selection.choice.k);
  const [gnnStep, setGnnStep] = useState(0);
  const [benchMetric, setBenchMetric] = useState("auc");
  const [finale, setFinale] = useState(false);

  // Sync Ghost Director commands into live Cinema state
  useEffect(() => {
    const cmd = cueCommand;
    if (!cmd) return;
    if (cmd.concept !== undefined) setConcept(cmd.concept);
    if (cmd.replayAlign) setReplayNonce((n) => n + 1);
    if (cmd.showLdnd !== undefined) setShowLdnd(Boolean(cmd.showLdnd));
    if (cmd.knnMode !== undefined) setKnnMode(cmd.knnMode);
    if (cmd.knnK !== undefined) setKnnK(cmd.knnK);
    if (cmd.gnnStep !== undefined) setGnnStep(cmd.gnnStep);
    if (cmd.benchMetric !== undefined) setBenchMetric(cmd.benchMetric);
    if (cmd.finale !== undefined) setFinale(Boolean(cmd.finale));
  }, [cueCommand?.seq]);

  // Reset finale flag when jumping away from chapter 7
  useEffect(() => {
    if (chapterIndex !== 7 && finale) setFinale(false);
  }, [chapterIndex, finale]);

  // Lazily load real artifacts cleanly as scenes approach
  const forms = useResource(chapterIndex >= 1 ? "forms" : null);
  const pairs = useResource(chapterIndex === 2 || chapterIndex === 3 ? "pairs" : null);
  const neural = useResource(chapterIndex === 4 ? "neural-0" : null);
  const feats = useResource(chapterIndex === 4 ? "features" : null);
  const proj = useResource(chapterIndex === 5 ? m.primary : null);

  const primaryRows = predictions?.[m.primary];
  const minangIdx = core.index("MINANGKABAU");
  const malayIdx = core.index("MALAY");
  const mentawaiIdx = core.index("MENTAWAI");

  // Live Web Worker kNN graph for Chapter 4
  const knnGraph = useLiveKnn(
    chapterIndex === 3 ? pairs : null,
    nodes.length,
    knnK,
    knnMode,
  );

  // Live GraphSAGE real weights calculation for Chapter 5
  const gnnVec = useMemo(() => {
    if (chapterIndex !== 4 || !neural || !feats) return null;
    return aggregate(feats, neural, i, by[i], 1, 1);
  }, [chapterIndex, neural, feats, i, by]);

  // Real cluster members for Chapter 6 (Kelompok #1 around Minangkabau)
  const clusterShow = useMemo(() => {
    if (chapterIndex !== 5 || !primaryRows) return null;
    const cid = primaryRows[minangIdx]?.cluster;
    return new Set(
      primaryRows.filter((r) => r.cluster === cid).map((r) => r.index),
    );
  }, [chapterIndex, primaryRows, minangIdx]);

  const featuredPeers = useMemo(() => {
    const ids = ["MINANGKABAU", "MALAY", "BANJARESE_MALAY", "AMBON_MALEIS", "ACEH", "BALI"];
    return ids
      .map((id) => core.index(id))
      .filter((idx) => idx >= 0);
  }, [core]);

  // Real LOF top 23 markers for Chapter 2 & 7
  const lofTop = useMemo(() => {
    if (!primaryRows) return null;
    return new Set(
      [...primaryRows]
        .sort((a, b) => a.lof_rank - b.lof_rank)
        .slice(0, m.top)
        .map((r) => r.index),
    );
  }, [primaryRows, m.top]);

  // Real lexical evidence for Mentawai vs Ternate Pasar in Chapter 7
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

  // Real benchmark bars for Chapter 8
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
    () =>
      (100 * nodes.reduce((s, n) => s + n.coverage, 0)) /
      (nodes.length * m.counts.concepts),
    [nodes, m.counts.concepts],
  );

  // Pair data for Chapter 3 (Minangkabau <-> Malay)
  const pairPos = pairIndex(minangIdx, malayIdx, nodes.length);
  const pairEdge = useMemo(
    () =>
      edges.find(
        (e) =>
          (e.source === minangIdx && e.target === malayIdx) ||
          (e.source === malayIdx && e.target === minangIdx),
      ),
    [edges, minangIdx, malayIdx],
  );

  // Determine whether the current scene uses the full-bleed live 3D WebGL Stage
  const is3DScene = chapterIndex !== 2 && chapterIndex !== 7;

  // Build unified live WebGL Scene configuration across all 3D chapters!
  const cinemaScene = useMemo(() => {
    const groups = primaryRows ? primaryRows.map((r) => r.cluster) : null;
    if (chapterIndex === 0) {
      return {
        key: "cinema-intro",
        opening: true,
        geo: true,
        hero: false,
        noLabels: true,
        i,
        edges,
        hideEdges: false,
      };
    }
    if (chapterIndex === 1) {
      return {
        key: "cinema-atlas",
        geo: true,
        i,
        edges,
        groups,
        marks: lofTop,
        hideEdges: true,
      };
    }
    if (chapterIndex === 3) {
      return {
        key: "cinema-knn",
        geo: false,
        focus: true,
        reveal: true,
        i: minangIdx,
        edges: knnGraph?.edges || edges,
      };
    }
    if (chapterIndex === 4) {
      return {
        key: "cinema-gnn",
        geo: false,
        focus: true,
        lab: true,
        step: gnnStep,
        pulse: gnnStep === 3,
        hideEdges: gnnStep === 0,
        i: minangIdx,
        edges,
        alpha: 1,
        beta: 1,
      };
    }
    if (chapterIndex === 5) {
      return {
        key: "cinema-cluster",
        geo: false,
        focus: false,
        i,
        edges,
        groups,
        show: clusterShow,
        points: proj?.points,
        hideEdges: true,
      };
    }
    // Chapter 6: Anomaly Spotlight
    return {
      key: "cinema-anomaly",
      geo: false,
      focus: true,
      spotlight: true,
      i: mentawaiIdx,
      edges,
      marks: lofTop,
    };
  }, [
    chapterIndex,
    i,
    edges,
    primaryRows,
    lofTop,
    minangIdx,
    knnGraph,
    gnnStep,
    clusterShow,
    proj,
    mentawaiIdx,
  ]);

  const curChapter = storyChapters[chapterIndex] || storyChapters[0];
  const activeNode = nodes[i];
  const activePred = primaryRows?.[i];

  // Helper so manual user clicks inside Cinema politely pause the ghost while staying live!
  const manual = (fn) => () => {
    if (director.playing) pauseTour(true);
    fn();
  };

  return (
    <section
      className={"cinemaRoot chScene-" + chapterIndex}
      aria-label="Mode Cinema Tur Cerita Interaktif"
    >
      {/* Top minimal Cinema Header Strip */}
      <div className="cinemaTopBar">
        <div className="cinemaBrand">
          <span className="cinemaDot" aria-hidden="true" />
          <span className="mono">
            BAB 0{curChapter.num} / 08 · {curChapter.title.toUpperCase()}
          </span>
        </div>
        <div className="cinemaTopRight">
          <span className="cinemaLiveHint">
            {director.playing
              ? "Demo otomatis berjalan · klik apa saja untuk eksplorasi bebas"
              : "Dijeda · kamu bebas memutar & menekan elemen di layar"}
          </span>
        </div>
      </div>

      {/* Persistent Live 3D WebGL Background Stage for 3D Scenes */}
      {is3DScene && (
        <div className="cinemaStage">
          <Stage scene={cinemaScene} />
        </div>
      )}

      {/* ============ SCENE 1: PEMBUKA ============ */}
      {chapterIndex === 0 && (
        <div className="cinemaHud splitLeft">
          <div className="cinemaHeroPanel">
            <div className="cinemaEyebrow">
              <Compass size={14} /> LINGUAGRAPH · DATA NYATA ASJP v21
            </div>
            <h1>
              Ratusan bahasa.
              <br />
              <em>Satu jaringan kata.</em>
            </h1>
            <p className="cinemaLead">
              Menghubungkan bahasa daerah di Nusantara murni dari kemiripan
              bunyi kosakata dasarnya.
            </p>
            <div className="cinemaKpiRow" data-cinema="s1-kpis">
              <div className="cKpi">
                <b>{fmt(nodes.length, 0)}</b>
                <span>Ragam bahasa</span>
              </div>
              <div className="cKpi">
                <b>{m.counts.concepts}</b>
                <span>Kata dasar</span>
              </div>
              <div className="cKpi">
                <b>{fmt(edges.length, 0)}</b>
                <span>Garis hubungan</span>
              </div>
            </div>
            <button
              type="button"
              className="cinemaPillBtn active"
              data-cinema="s1-focus"
              onClick={manual(() => pick(minangIdx))}
            >
              <MapPin size={14} /> Fokus aktif: {nameOf(activeNode)} (
              {by[i].length} tetangga)
            </button>
          </div>
        </div>
      )}

      {/* ============ SCENE 2: PETA ============ */}
      {chapterIndex === 1 && (
        <div className="cinemaHud topRightCard">
          <div className="cinemaGlassCard" data-cinema="s2-card">
            <div className="cinemaCardTag">
              <MapPin size={14} /> SEBARAN GEOGRAFIS · ASJP
            </div>
            <h2>{nameOf(activeNode)}</h2>
            <p className="cinemaCardSub">
              Lintang {activeNode.lat}° · Bujur {activeNode.lon}° ·{" "}
              {activeNode.coverage}/{m.counts.concepts} kata tercatat
            </p>
            <div className="cinemaChipRow" data-cinema="s2-concepts">
              <span>air</span>
              <span>mata</span>
              <span>hidung</span>
              <span>+37 kata lain</span>
            </div>
            <div className="cinemaSwitchRow">
              <button
                type="button"
                className={i === minangIdx ? "active" : ""}
                data-cinema="s2-minang"
                onClick={manual(() => pick(minangIdx))}
              >
                Minangkabau · Lintas laut
              </button>
              <button
                type="button"
                className={i === mentawaiIdx ? "active" : ""}
                data-cinema="s2-mentawai"
                onClick={manual(() => pick(mentawaiIdx))}
              >
                Mentawai · Pulau sebelah
              </button>
            </div>
            <p className="cinemaMicroNote">
              {i === mentawaiIdx
                ? "Letaknya tepat di lepas pantai Sumatra Barat, namun pola kosakatanya sangat berbeda dari Minangkabau."
                : `Kelompok #${activePred?.cluster ?? "—"} · terhubung langsung dengan ${by[i].length} bahasa termasuk lintas pulau.`}
            </p>
          </div>
        </div>
      )}

      {/* ============ SCENE 3: KOSAKATA (FULL MOTION-GRAPHICS ARENA) ============ */}
      {chapterIndex === 2 && (
        <div className="cinemaCenterArena">
          <div className="cinemaArenaHeader">
            <div className="cinemaEyebrow">
              <Sparkles size={14} /> PENYELARASAN BUNYI ASJPCODE
            </div>
            <h2>
              Minangkabau <em>↔</em> Melayu
            </h2>
            <div className="cinemaConceptTabs">
              {["mata", "hidung", "air"].map((word) => {
                const cIdx = terms.indexOf(word);
                return (
                  <button
                    key={word}
                    type="button"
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

          <div className="cinemaLexGrid">
            <div className="cinemaGlassCard bigBoard" data-cinema="s3-board">
              <div className="boardHead">
                <strong>Konsep: “{terms[concept]}”</strong>
                <span className="mono">ASJPcode · peka huruf besar/kecil</span>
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
                <p>Memuat keping huruf…</p>
              )}
              <div className="alignLegend">
                <span>
                  <i className="lgCocok" /> cocok
                </span>
                <span>
                  <i className="lgGanti" /> ganti
                </span>
                <span>
                  <i className="lgSisip" /> sisip
                </span>
                <span>
                  <i className="lgHapus" /> hapus
                </span>
              </div>
            </div>

            <div
              className={"cinemaGlassCard ldndCard" + (showLdnd ? " lit" : "")}
              data-cinema="s3-ldnd"
            >
              <div className="cinemaCardTag">SKOR JARAK KATA</div>
              <div className="ldndHeroNum">
                {fmt(pairEdge?.distance ?? pairs?.distance?.[pairPos], 3)}
              </div>
              <small className="ldndLabel">
                LDND (makin kecil = makin mirip · bukan persentase)
              </small>
              <div className="ldndMetaList">
                <div>
                  <span>Konsep bersama</span>
                  <b>{pairs ? `${pairs.shared[pairPos]} / 40` : "38 / 40"}</b>
                </div>
                <div>
                  <span>Bobot garis graf</span>
                  <b>{fmt(pairEdge?.weight, 3)}</b>
                </div>
                <div>
                  <span>Posisi di korpus</span>
                  <b>Lebih dekat dari 99,5% pasangan</b>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============ SCENE 4: TETANGGA (LIVE WEB WORKER kNN) ============ */}
      {chapterIndex === 3 && (
        <div className="cinemaHud topRightCard">
          <div className="cinemaGlassCard" data-cinema="s4-stats">
            <div className="cinemaCardTag">
              <Network size={14} /> LAB JARINGAN TETANGGA (kNN LIVE)
            </div>
            <h2>
              {knnMode === "union" ? "Union" : "Mutual"} · k = {knnK}
            </h2>
            <div className="cinemaSwitchRow">
              <button
                type="button"
                data-cinema="s4-union"
                className={knnMode === "union" && knnK === 5 ? "active" : ""}
                onClick={manual(() => {
                  setKnnMode("union");
                  setKnnK(5);
                })}
              >
                Union · k = 5 (Riset)
              </button>
              <button
                type="button"
                data-cinema="s4-mutual"
                className={knnMode === "mutual" ? "active" : ""}
                onClick={manual(() => {
                  setKnnMode("mutual");
                  setKnnK(3);
                })}
              >
                Mutual · k = 3 (Ketat)
              </button>
            </div>
            <div className="cinemaMiniStats">
              <div data-cinema="s4-edges">
                <b>{fmt(knnGraph?.edges?.length ?? edges.length, 0)}</b>
                <span>Garis jaringan</span>
              </div>
              <div>
                <b>{knnGraph?.components ?? 1}</b>
                <span>Komponen</span>
              </div>
              <div>
                <b>{knnGraph?.isolates ?? 0}</b>
                <span>Terisolasi</span>
              </div>
            </div>
            <p className="cinemaMicroNote">
              {knnMode === "mutual"
                ? "Wajib saling memilih: jaringan langsung terpecah menjadi banyak pulau terpisah!"
                : "Cukup satu pihak memilih: seluruh 445 bahasa terhubung utuh dalam 1 jaringan besar."}
            </p>
          </div>
        </div>
      )}

      {/* ============ SCENE 5: GRAPHSAGE NEURAL PULSE ============ */}
      {chapterIndex === 4 && (
        <div className="cinemaHud topRightCard">
          <div className="cinemaGlassCard gnnCard">
            <div className="cinemaCardTag">
              <Cpu size={14} /> SPATIAL GNN · GRAPHSAGE MEAN
            </div>
            <div className="gnnActiveBanner" data-cinema="s5-stage-pill">
              <span className="mono">0{gnnStep + 1}</span>
              <div>
                <strong>{gnnStepMeta[gnnStep].name}</strong>
                <small>{gnnStepMeta[gnnStep].desc}</small>
              </div>
            </div>
            <div className="gnnRail">
              {gnnStepMeta.map((st, idx) => (
                <button
                  key={st.name}
                  type="button"
                  data-cinema={"s5-step-" + idx}
                  className={
                    (idx === gnnStep ? "active " : "") +
                    (idx < gnnStep ? "passed" : "")
                  }
                  onClick={manual(() => setGnnStep(idx))}
                >
                  <span>0{idx + 1}</span>
                  <b>{st.name}</b>
                </button>
              ))}
            </div>
            {gnnVec && (
              <div className="cinemaBarsWrap" data-cinema="s5-bars">
                <small>
                  {gnnStep < 3
                    ? "Fitur masukan pusat (128D)"
                    : gnnStep < 5
                      ? "Rata-rata pesan 9 tetangga (128D)"
                      : "Embedding hasil GraphSAGE (64 angka)"}
                </small>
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
        </div>
      )}

      {/* ============ SCENE 6: KELOMPOK ============ */}
      {chapterIndex === 5 && (
        <div className="cinemaHud topRightCard">
          <div className="cinemaGlassCard" data-cinema="s6-members">
            <div className="cinemaCardTag">
              <Layers size={14} /> PENGELOMPOKAN OTOMATIS · GRAPHSAGE
            </div>
            <h2>
              <i
                className="swatchDot"
                style={{
                  background: tint(primaryRows?.[minangIdx]?.cluster ?? 1),
                }}
              />
              Kelompok #{primaryRows?.[minangIdx]?.cluster ?? 1}
            </h2>
            <p className="cinemaCardSub">
              {clusterShow?.size ?? 0} ragam bahasa dikelompokkan bersama oleh
              algoritma Ward atas vektor 64 angka.
            </p>
            <div className="cinemaPeerGrid">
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
            <div className="cinemaHonestyBadge" data-cinema="s6-badge">
              <CheckCircle2 size={15} />
              <span>
                0 label pulau · 0 label rumpun — murni pola bunyi kosakata
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ============ SCENE 7: PENCILAN ============ */}
      {chapterIndex === 6 && (
        <div className="cinemaHud topRightCard">
          <div className="cinemaGlassCard">
            <div className="cinemaCardTag">
              <ScanSearch size={14} /> DETEKSI POLA MENONJOL · LOF
            </div>
            <div className="anomRankRow" data-cinema="s7-rank">
              <div>
                <h2>Mentawai</h2>
                <small>Peringkat #1 dari 445 · skor LOF {fmt(primaryRows?.[mentawaiIdx]?.lof, 4)}</small>
              </div>
              <span className="rankPill">#1</span>
            </div>

            <div className="cinemaEvidenceBox" data-cinema="s7-evidence">
              <small>Contoh beda kata vs {mentawaiPeer != null ? nameOf(nodes[mentawaiPeer]) : "tetangga"}:</small>
              <div className="evPairs">
                {mentawaiDiffs.map(({ a, b, j }) => (
                  <div key={j}>
                    <span>{terms[j]}</span>
                    <b>
                      {a[0].form} <i>/</i> {b[0].form}
                    </b>
                  </div>
                ))}
              </div>
            </div>

            <div className="cinemaCoverageCard" data-cinema="s7-coverage">
              <div className="covHead">
                <AlertTriangle size={16} />
                <strong>Kelengkapan data: {nodes[mentawaiIdx].coverage} / 40 kata (70,0%)</strong>
              </div>
              <div className="covBar">
                <i style={{ width: `${(100 * nodes[mentawaiIdx].coverage) / 40}%` }} />
                <em style={{ left: `${meanCoverage}%` }} title="Rerata korpus 89,1%" />
              </div>
              <small>
                Di bawah rerata korpus ({fmt(meanCoverage, 1)}%). Peringkat
                pencilan bukan berarti bahasanya salah — kelengkapan data wajib
                selalu diperiksa.
              </small>
            </div>
          </div>
        </div>
      )}

      {/* ============ SCENE 8: PERBANDINGAN JUJUR & FINALE ============ */}
      {chapterIndex === 7 && (
        <div className="cinemaCenterArena">
          {!finale ? (
            <>
              <div className="cinemaArenaHeader">
                <div className="cinemaEyebrow">
                  <BarChart3 size={14} /> BENCHMARK ILMIAH JUJUR · 10 METODE
                </div>
                <h2>
                  {benchMetric === "auc"
                    ? "Siapa paling jago menebak garis?"
                    : "Siapa paling konsisten membentuk kelompok?"}
                </h2>
                <div className="cinemaConceptTabs">
                  <button
                    type="button"
                    data-cinema="s8-tab-auc"
                    className={benchMetric === "auc" ? "active" : ""}
                    onClick={manual(() => setBenchMetric("auc"))}
                  >
                    Tebak garis (AUC)
                  </button>
                  <button
                    type="button"
                    data-cinema="s8-tab-pair"
                    className={benchMetric === "pair" ? "active" : ""}
                    onClick={manual(() => setBenchMetric("pair"))}
                  >
                    Stabilitas kelompok (ARI)
                  </button>
                </div>
              </div>

              <div className="cinemaBenchCard cinemaGlassCard">
                {benchRows.map((row, idx) => {
                  const pct = Math.min(100, row.v * 100);
                  const isSage = row.model === "GraphSAGE";
                  const isBest = idx === 0;
                  return (
                    <div
                      key={row.model}
                      data-cinema={"s8-row-" + row.model}
                      className={
                        "cBenchRow" +
                        (isBest ? " best" : "") +
                        (isSage ? " sage" : "")
                      }
                    >
                      <span className="cBenchName">
                        {row.model}
                        {isBest && <em>#1</em>}
                        {isSage && !isBest && <em className="sageTag">GNN</em>}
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
                <p className="cinemaMicroNote">
                  {benchMetric === "auc"
                    ? "GraphSAGE (0,9581) mengalahkan FeatureOnly tanpa tetangga (0,9490), namun FixedMean (0,9665) masih sedikit lebih tinggi pada rekonstruksi garis."
                    : "Pada konsistensi pengelompokan antar-ulangan (ARI antar-seed), GraRep mencatat nilai tertinggi sebesar 0,9951."}
                </p>
              </div>
            </>
          ) : (
            <div className="cinemaFinaleCard cinemaGlassCard" data-cinema="s8-finder">
              <div className="cinemaEyebrow">
                <Sparkles size={14} /> SEKARANG GILIRAN KAMU
              </div>
              <h2>
                Coba cari <em>bahasa daerahmu!</em>
              </h2>
              <p className="cinemaCardSub">
                Ketik nama bahasa (misalnya Jawa, Sunda, Bali, Bugis, Batak, atau
                Aceh) untuk langsung menelusuri jaringannya secara interaktif.
              </p>
              <Finder
                onPick={(idx) => {
                  pick(idx);
                  stopTour();
                  location.hash = "graph";
                }}
              />
              <div className="finaleActions">
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    stopTour();
                    location.hash = "graph";
                  }}
                >
                  Masuk ke Jaringan Bebas <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  className="outline"
                  onClick={() => director.startTour(true)}
                >
                  Putar ulang cerita
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
