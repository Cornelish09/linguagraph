import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  ChevronDown,
  Network,
  GitFork,
  X,
  ArrowUpRight,
} from "lucide-react";
import { useApp, useResource, Loading } from "./store";
import {
  Stat,
  Next,
  Slider,
  Bands,
  Models,
  Stage,
  Finder,
  pages,
  Bars,
  Icon,
  Term,
  InsightBox,
} from "./ui";
import {
  clean,
  fmt,
  unique,
  tint,
  terms,
  modes,
  aggregate,
  neighborhood,
  runName,
} from "./science.mjs";
import { moduleMeta } from "./glossary.mjs";
import {
  graphInsight,
  atlasInsight,
  knnInsight,
  gnnInsight,
  gnnStepContent,
  embeddingInsight,
  clusterInsight,
  anomalyInsight,
} from "./insights.mjs";
import { Lesson, GraphReading, nameOf } from "./reading";
import { useDirector } from "./director.jsx";
import { History } from "./reports";
const steps = [
  "Pilih pusat",
  "Kenali tetangga",
  "Baca fitur",
  "Kirim pesan",
  "Rata-rata",
  "Transformasi",
  "Embedding baru",
];
const detectors = [
  ["lof", "LOF"],
  ["iforest", "Isolation Forest"],
];
function useKnn(pairs, n, k, mode) {
  const [value, set] = useState(null),
    worker = useRef(),
    req = useRef(0),
    ready = useRef(false);
  useEffect(() => {
    if (!pairs) return;
    const w = (worker.current = new Worker(
      new URL("./knn.worker.mjs", import.meta.url),
      { type: "module" },
    ));
    w.onmessage = (e) => {
      if (e.data.id === req.current) set(e.data);
    };
    w.onerror = () => set({ error: true });
    return () => {
      w.terminate();
      ready.current = false;
    };
  }, [pairs]);
  useEffect(() => {
    if (pairs) {
      worker.current.postMessage({
        pairs: ready.current ? null : pairs,
        n,
        k,
        mode,
        id: ++req.current,
      });
      ready.current = true;
    }
  }, [pairs, k, mode]);
  return value?.error || (value?.k === k && value?.mode === mode)
    ? value
    : null;
}
function GraphOptions({ reading, children }) {
  if (!reading) return children;
  return (
    <details className="advanced">
      <summary>Penyaring dan angka</summary>
      <div className="optionsBody">
        <p>
          Model adalah cara komputer mencari pola. Nomor ulangan membedakan
          percobaan dan nomor kelompok membedakan kumpulan bahasa. Naikkan batas
          bobot atau turunkan batas LDND untuk menyisakan hubungan yang lebih
          kuat.
        </p>
        {children}
      </div>
    </details>
  );
}
export function Neighbors({ list, caption = "Tetangga graf", onPick }) {
  const {
    core: { nodes },
    pick,
    compare,
    guided,
    i,
  } = useApp();
  return (
    <details open className="neighbors">
      <summary>
        {caption} ({list.length})
      </summary>
      {guided && (
        <p>
          Urutan dimulai dari pasangan dengan perbedaan kata terkecil (LDND).
          Bobot makin besar jika kata makin mirip. Pilih nama untuk berpindah
          atau dua panah untuk membandingkan kata.
        </p>
      )}
      <div className="trow muted">
        <span>{guided ? "Bahasa" : "Varietas"}</span>
        <span>LDND</span>
        <span>Bobot</span>
        <span />
      </div>
      {list.map((e) => (
        <div className="trow" key={e.to}>
          <button
            onClick={() => (onPick || pick)(e.to)}
            title={clean(nodes[e.to].id)}
          >
            {clean(nodes[e.to].id)}
          </button>
          <span title={String(e.distance)}>{fmt(e.distance)}</span>
          <span title={String(e.weight)}>{fmt(e.weight)}</span>
          <Icon
            title={"Bandingkan " + nodes[e.to].id}
            icon={ArrowLeftRight}
            onClick={() => compare(i, e.to)}
          />
        </div>
      ))}
      {!list.length && <p>Tidak ada edge yang cocok dengan filter.</p>}
    </details>
  );
}
export function Profile() {
  const {
      core: { nodes, m },
      guided,
      model,
      rows,
      i,
    } = useApp(),
    n = nodes[i],
    p = rows[i];
  return (
    <div className="profile" key={n.id}>
      <div className="row spread">
        <h2>{clean(n.name)}</h2>
        <small>{n.gc}</small>
      </div>
      <Stat
        label={guided ? "Arti yang tercatat" : "Cakupan konsep"}
        value={n.coverage + " / " + m.counts.concepts}
      />
      <Stat label={model + " · Klaster"} value={p.cluster} />
      {p.lof != null && (
        <Stat
          label="Peringkat LOF / IF"
          value={p.lof_rank + " / " + p.iforest_rank}
        />
      )}
      {guided && (
        <details className="explainMetrics">
          <summary>Cara membaca angka</summary>
          <p>
            Klaster adalah nomor kelompok. LOF dan IF adalah dua cara mencari
            pola yang menonjol. Misalnya, 2 / 8 berarti urutan kedua menurut LOF
            dan kedelapan menurut IF.
          </p>
        </details>
      )}
      <details>
        <summary>
          {guided ? "Asal data dan lokasi" : "Metadata Glottolog"}
        </summary>
        <p>{n.path.join(" › ")}</p>
        <p>
          {n.lat}°, {n.lon}°
        </p>
      </details>
    </div>
  );
}
export default function Visual() {
  const { page } = useApp();
  return <Instrument key={page} />;
}
function Instrument() {
  const {
    page,
    core,
    guided,
    i,
    pick,
    compare,
    model,
    run,
    seed,
    metrics,
    rows,
    predictions,
    paused,
    setPaused,
    reduced,
    quality,
    failed,
  } = useApp();
  const { m, nodes, edges, by, cfg, catalog } = core;
  const knn = page === "knn",
    gnn = page === "gnn",
    embed = page === "embedding",
    atlas = page === "atlas",
    cluster = page === "cluster",
    outlier = page === "anomaly",
    graph = page === "graph";
  const [k, setK] = useState(m.selection.choice.k),
    [mode, setMode] = useState("union");
  const maxDistance = useMemo(
    () => Math.ceil(100 * Math.max(...edges.map((e) => e.distance))) / 100,
    [edges],
  );
  const [weight, setW] = useState(0),
    [distance, setD] = useState(maxDistance);
  const [filter, setFilter] = useState(0),
    [only, setOnly] = useState(false),
    [det, setDet] = useState("lof");
  const [plane, setPlane] = useState(false),
    [paint, setPaint] = useState(embed || atlas || cluster);
  const [lab, setLab] = useState(false),
    [step, to] = useState(0),
    [speed, rate] = useState(1),
    [play, setPlay] = useState(false);
  const [self, ws] = useState(1),
    [neighbor, wn] = useState(1);
  const dir = useDirector();
  useEffect(() => {
    const cmd = dir?.cueCommand;
    if (!cmd) return;
    if (knn && cmd.knnMode !== undefined) setMode(cmd.knnMode);
    if (knn && cmd.knnK !== undefined) setK(cmd.knnK);
    if (gnn && cmd.gnnLab !== undefined) {
      setLab(Boolean(cmd.gnnLab));
      setPlay(false);
    }
    if (gnn && cmd.gnnStep !== undefined) {
      to(cmd.gnnStep);
      setPlay(false);
    }
    if (outlier && cmd.det !== undefined) setDet(cmd.det);
  }, [dir?.cueCommand?.seq, knn, gnn, outlier]);
  const reading = graph && guided;
  const [near, setSpot] = useState(true);
  const [technicalFocus, setTechnicalFocus] = useState(false);
  const spot = graph && (guided ? near : technicalFocus);
  const [edge, inspect] = useState(null);
  const panel = useRef();
  useEffect(() => {
    if (reading) panel.current?.scrollTo({ top: 0 });
  }, [i, reading, edge]);
  const pairs = useResource(knn ? "pairs" : null);
  const alt = useKnn(pairs, nodes.length, k, mode);
  const projection = useResource(
    embed || (cluster && catalog.runs[run]) ? run : null,
  );
  const activeProjection = projection;
  const loadingProj = (embed || (cluster && catalog.runs[run])) && !projection;
  const neural = useResource(gnn ? "neural-" + seed : null),
    x = useResource(gnn ? "features" : null);
  const groups = useMemo(
    () => (paint ? rows.map((r) => r.cluster) : null),
    [paint, rows],
  );
  const ranking = useMemo(
    () => [...rows].sort((a, b) => a[det + "_rank"] - b[det + "_rank"]),
    [rows, det],
  );
  const candidates = useMemo(
    () => new Set(ranking.slice(0, m.top).map((r) => r.index)),
    [ranking],
  );
  const classes = useMemo(
    () =>
      unique(rows.map((r) => r.cluster))
        .sort((a, b) => a - b)
        .map((c) => [c, rows.filter((r) => r.cluster === c).length]),
    [rows],
  );
  const present = filter && classes.some((x) => x[0] === filter) ? filter : 0;
  const show = useMemo(
    () =>
      cluster
        ? new Set(
            rows
              .filter((r) => r.cluster === rows[i].cluster)
              .map((r) => r.index),
          )
        : !only && !present
          ? null
          : new Set(
              rows
                .filter(
                  (r) =>
                    (!present || r.cluster === present) &&
                    (!only || candidates.has(r.index)),
                )
                .map((r) => r.index),
            ),
    [rows, cluster, i, only, present, candidates],
  );
  const shownEdges = useMemo(
    () =>
      knn
        ? alt?.edges || []
        : edges.filter(
            (e) =>
              (!show || (show.has(e.source) && show.has(e.target))) &&
              (!graph || (e.distance <= distance && e.weight >= weight)),
          ),
    [knn, alt, graph, show, weight, distance],
  );
  const list = useMemo(
    () => neighborhood(shownEdges, nodes.length)[i],
    [shownEdges, i],
  );
  const selection = nodes[i];
  const currentEdge =
    edge &&
    shownEdges.includes(edge) &&
    (!spot || edge.source === i || edge.target === i)
      ? edge
      : null;
  const filtered = !!present || distance !== maxDistance || weight > 0;
  function resetFilters() {
    setW(0);
    setD(maxDistance);
    setFilter(0);
    inspect(null);
  }

  useEffect(() => {
    setFilter(0);
    setOnly(false);
  }, [run]);
  useEffect(() => {
    if (!gnn || !lab || !play || paused || reduced) return;
    const t = setTimeout(
      () => {
        if (step === 6) setPlay(false);
        else to(step + 1);
      },
      (step === 3 ? 3100 : 1850) / speed,
    );
    return () => clearTimeout(t);
  }, [lab, step, play, speed, paused, reduced]);
  const focus = gnn || knn || outlier || spot;
  const scene = {
    network: graph,
    reading,
    selectedEdge: currentEdge,
    pick(j) {
      inspect(null);
      pick(j);
    },
    lab,
    step: lab ? step : -1,
    alpha: lab ? self : 1,
    beta: lab ? neighbor : 1,
    inspect: graph ? inspect : null,
    key: page + (reading ? "-reading" : "") + (focus ? "-focus" : ""),
    i,
    edges: shownEdges,
    groups,
    geo: atlas,
    points: activeProjection?.points,
    show,
    plane,
    focus,
    spotlight: outlier,
    pulse: gnn && (lab ? step === 3 : true),
    speed,
    reveal: knn,
    hideEdges: atlas || embed || cluster || (gnn && lab && step === 0),
    marks: outlier || atlas ? candidates : null,
  };
  const hint = graph
    ? "Pilih titik atau garis · posisi pegas bukan LDND"
    : knn
      ? "Simulasi dari LDND · tanpa pelatihan ulang"
      : gnn
        ? "Lingkar lokal · pesan menuju pusat"
        : atlas
          ? "Lokasi ASJP · lingkar biru es menandai kandidat LOF"
          : embed || (cluster && activeProjection)
            ? "PCA untuk tampilan · jarak proyeksi tidak presisi"
            : outlier
              ? "Lingkar lokal · peringkat lebih kecil lebih terpencil"
              : "Tata letak gaya pegas · posisi bukan nilai LDND";
  function search(j) {
    inspect(null);
    if (show && !show.has(j)) {
      setOnly(false);
      setFilter(0);
    }
    pick(j);
  }
  function selectClass(v) {
    setFilter(+v);
    setOnly(false);
    inspect(null);
    if (+v && rows[i].cluster !== +v)
      pick(rows.find((r) => r.cluster === +v).index);
  }
  const selector = (
    <label>
      {guided ? "Kelompok" : "Klaster"} · {model}
      <select
        value={cluster ? rows[i].cluster : present}
        onChange={(e) => selectClass(e.target.value)}
      >
        {!cluster && <option value="0">Semua klaster</option>}
        {classes.map(([c, size]) => (
          <option key={c} value={c}>
            #{c} · {size} varietas
          </option>
        ))}
      </select>
    </label>
  );
  const nav = (
    <Finder
      onPick={search}
      outside={show && !cluster ? (j) => !show.has(j) : null}
    />
  );
  const controls = (
    <div className="controls">
      {gnn ? (
        <div data-tour="gnn-tabs">
          <Bands
            value={lab}
            set={(v) => {
              setLab(v);
              to(0);
              setPlay(false);
            }}
            items={[
              [false, guided ? "Hasil belajar" : "Hasil aktual"],
              [true, "Simulasi"],
            ]}
          />
        </div>
      ) : embed ? (
        <Bands
          value={plane || quality === "2D" || failed}
          set={setPlane}
          items={
            quality === "2D" || failed
              ? [[true, "PCA 2D"]]
              : [
                  [false, "PCA 3D"],
                  [true, "PCA 2D"],
                ]
          }
        />
      ) : outlier ? (
        <Bands value={det} set={setDet} items={detectors} />
      ) : knn ? (
        <div data-tour="knn-mode">
          <Bands
            value={mode}
            set={setMode}
            items={[
              ["union", "Union"],
              ["mutual", "Mutual"],
            ]}
          />
        </div>
      ) : (
        <span className="muted">
          {fmt(show?.size ?? nodes.length, 0)}{" "}
          {guided ? "ragam bahasa" : "varietas"}{" "}
          {!(guided && (atlas || cluster)) && "· "}
          {!(guided && (atlas || cluster)) && (
            <>
              {fmt(shownEdges.length, 0)} {guided ? "garis" : "edge"}{" "}
            </>
          )}
          {atlas || cluster ? "dalam pilihan" : ""}
        </span>
      )}
      {loadingProj && <span className="syncHint">Memuat proyeksi…</span>}
    </div>
  );
  const activeInsight = useMemo(() => {
    if (graph)
      return graphInsight(
        core,
        rows,
        i,
        currentEdge,
        shownEdges,
        filtered,
        spot,
        model,
        seed,
        guided,
      );
    if (atlas)
      return atlasInsight(
        core,
        rows,
        i,
        show,
        only,
        paint,
        model,
        seed,
        guided,
      );
    if (embed)
      return embeddingInsight(
        core,
        projection,
        rows,
        i,
        model,
        seed,
        plane || quality === "2D" || failed,
        loadingProj,
        guided,
      );
    if (knn) return knnInsight(core, alt, k, mode, i, guided);
    return null;
  }, [
    graph,
    atlas,
    embed,
    knn,
    core,
    rows,
    i,
    currentEdge,
    shownEdges,
    filtered,
    spot,
    model,
    seed,
    guided,
    show,
    only,
    paint,
    projection,
    plane,
    quality,
    failed,
    loadingProj,
    alt,
    k,
    mode,
  ]);
  const pageTitle =
    moduleMeta[page]?.[guided ? "guidedTitle" : "researchTitle"] ||
    pages[page][2];
  return (
    <main className={"instrument" + (graph ? " networkView" : "")}>
      <div className="view">
        <div className="viewTitle">
          <div>
            <h1>
              {reading ? (
                <>Bahasa apa yang mirip dengan {nameOf(selection)}?</>
              ) : (
                pageTitle
              )}
            </h1>
            {reading ? (
              <p>
                Tiap titik mewakili satu ragam bahasa. Garis menghubungkan ragam
                dengan kosakata yang mirip.
              </p>
            ) : (
              controls
            )}
          </div>
          {graph && !guided && (
            <div
              className="perspectives"
              role="group"
              aria-label="Tampilan graf"
            >
              <button
                aria-pressed={!spot}
                onClick={() => setTechnicalFocus(false)}
              >
                <Network size={16} />
                Jaringan
              </button>
              <button
                aria-pressed={spot}
                onClick={() => {
                  inspect(null);
                  setTechnicalFocus(true);
                }}
              >
                <GitFork size={16} />
                Tetangga
              </button>
            </div>
          )}
        </div>
        <Stage scene={scene}>
          {reading && (
            <>
              <div
                className="scopeSwitch"
                role="group"
                aria-label="Tampilan jaringan"
              >
                <button
                  aria-pressed={spot}
                  onClick={() => {
                    inspect(null);
                    setSpot(true);
                  }}
                >
                  {nameOf(selection).length > 10
                    ? "Sekitar pilihan"
                    : "Sekitar " + nameOf(selection)}
                </button>
                <button aria-pressed={!spot} onClick={() => setSpot(false)}>
                  {filtered ? "Hasil saringan" : "Semua bahasa"}
                </button>
              </div>
              <div className="networkKey">
                <span>Pilihan Anda</span>
                <span>{spot ? "Terhubung langsung" : "Ragam lain"}</span>
              </div>
            </>
          )}
          {graph && !guided && (
            <div className="graphReadout" aria-live="polite">
              {currentEdge ? (
                <>
                  <div>
                    <strong>
                      {clean(nodes[currentEdge.source].id)} ↔{" "}
                      {clean(nodes[currentEdge.target].id)}
                    </strong>
                    <small>
                      LDND {fmt(currentEdge.distance, 4)} · Bobot{" "}
                      {fmt(currentEdge.weight, 4)}
                    </small>
                  </div>
                  <button
                    className="link"
                    onClick={() =>
                      compare(currentEdge.source, currentEdge.target)
                    }
                  >
                    Bandingkan <ArrowUpRight size={16} />
                  </button>
                  <Icon
                    title="Tutup detail koneksi"
                    icon={X}
                    onClick={() => inspect(null)}
                  />
                </>
              ) : (
                <>
                  <div key={i}>
                    <strong>{clean(selection.id)}</strong>
                    <small>
                      {list.length} tetangga ·{" "}
                      {paint ? "Klaster " + rows[i].cluster : selection.gc}
                    </small>
                  </div>
                  <button
                    className="graphAction"
                    onClick={() => setTechnicalFocus(!spot)}
                  >
                    {spot ? "Lihat seluruh graf" : "Fokus tetangga"}{" "}
                    <ArrowUpRight size={16} />
                  </button>
                </>
              )}
            </div>
          )}
          <div className="legend">
            {groups && (
              <span>
                <i style={{ background: tint(rows[i].cluster) }} /> Klaster{" "}
                {rows[i].cluster} · {model} / {seed}
              </span>
            )}
            <div>
              {guided
                ? atlas
                  ? "Garis menunjukkan kemiripan kata"
                  : knn
                    ? "Ubah jumlah pilihan untuk melihat perubahan"
                    : gnn
                      ? "Informasi mengalir menuju pusat"
                      : outlier
                        ? "Lingkaran menandai titik pilihan"
                        : "Posisi titik merangkum banyak angka"
                : hint}
            </div>
            {quality === "2D" || failed ? (
              <div>Proyeksi datar · seret untuk menggeser</div>
            ) : (
              <div>Seret untuk memutar · Shift untuk menggeser</div>
            )}
          </div>
          {gnn && lab && (
            <div className="stepStatus" aria-live="polite" key={step}>
              <b>0{step + 1}</b> {steps[step]}
            </div>
          )}
          {gnn && lab && (
            <div className="player">
              <Icon
                title="Ulangi"
                onClick={() => {
                  to(0);
                  if (!reduced) {
                    if (paused) setPaused(false);
                    setPlay(true);
                  }
                }}
                icon={RotateCcw}
              />
              <Icon
                title="Sebelumnya"
                disabled={!step}
                onClick={() => {
                  to(step - 1);
                  setPlay(false);
                }}
                icon={SkipBack}
              />
              <Icon
                title={play ? "Jeda" : "Putar"}
                icon={play ? Pause : Play}
                active
                disabled={reduced}
                onClick={() => {
                  if (paused) setPaused(false);
                  if (step === 6) to(0);
                  setPlay(!play);
                }}
              />
              <Icon
                title="Berikutnya"
                disabled={step === 6}
                icon={SkipForward}
                onClick={() => {
                  to(step + 1);
                  setPlay(false);
                }}
              />
              <input
                aria-label="Langkah"
                type="range"
                min={0}
                max={6}
                value={step}
                onChange={(e) => {
                  to(+e.target.value);
                  setPlay(false);
                }}
              />
              <select
                aria-label="Kecepatan"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.5, 1, 1.5, 2].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
          )}
        </Stage>
      </div>
      <aside ref={panel} className="inspector" key={page}>
        <div className="handle" />
        {nav}
        <Lesson />
        {reading ? (
          <GraphReading
            list={list}
            edge={currentEdge}
            spot={spot}
            filtered={filtered}
            reset={resetFilters}
            dismiss={() => inspect(null)}
            total={show?.size ?? nodes.length}
            count={shownEdges.length}
          />
        ) : (
          activeInsight && <InsightBox insight={activeInsight} compact />
        )}
        <GraphOptions reading={reading}>
          {graph && (
            <div className="filterTitle">
              <h2>{reading ? "Saring hubungan" : "Filter graf"}</h2>
              <button
                className="link"
                onClick={resetFilters}
                disabled={!filtered}
              >
                <RotateCcw size={13} /> Atur ulang
              </button>
            </div>
          )}
          {!knn && <Models only={gnn} upgma={cluster} />}
          {(atlas || graph || embed || cluster) && selector}
          {((graph && !guided) || atlas || embed) && (
            <label className="check">
              <input
                type="checkbox"
                checked={paint}
                onChange={() => setPaint(!paint)}
              />
              {guided ? "Bedakan kelompok dengan warna" : "Warna klaster"}
            </label>
          )}
          {graph && (
            <>
              <Slider
                value={weight}
                set={(v) => {
                  inspect(null);
                  setW(v);
                }}
                name="Bobot minimum"
              />
              <Slider
                value={distance}
                set={(v) => {
                  inspect(null);
                  setD(v);
                }}
                name="LDND maksimum"
                max={maxDistance}
              />
              {filtered && !shownEdges.length && (
                <p role="status">
                  Tidak ada koneksi yang lolos filter. Atur ulang untuk melihat
                  semua koneksi.
                </p>
              )}
            </>
          )}
        </GraphOptions>
        {atlas && (
          <>
            <label className="check">
              <input
                type="checkbox"
                checked={only}
                onChange={() => {
                  setFilter(0);
                  if (!only && !candidates.has(i)) pick(ranking[0].index);
                  setOnly(!only);
                }}
              />
              Hanya {m.top} kandidat LOF
            </label>
            <p>
              Lokasi representatif, tanpa batas wilayah penutur.{" "}
              {classes.length} klaster dalam model ini.
            </p>
          </>
        )}
        {embed && activeProjection && (
          <>
            <Stat
              label="Dimensi embedding"
              value={activeProjection.dimensions}
            />
            <Stat
              label="Varians PCA ditampilkan"
              value={
                fmt(
                  100 *
                    activeProjection.variance
                      .slice(0, plane || quality === "2D" || failed ? 2 : 3)
                      .reduce((a, b) => a + b, 0),
                  1,
                ) + "%"
              }
            />
            <div className="axisPills">
              {activeProjection.variance
                .slice(0, plane || quality === "2D" || failed ? 2 : 3)
                .map((v, idx) => (
                  <span key={idx}>
                    PC{idx + 1} <b>{fmt(v * 100, 1)}%</b>
                  </span>
                ))}
            </div>
            <p>
              Sumbu tiap model dihitung terpisah. Klaster memakai vektor penuh.
              Tetangga di bawah berasal dari graf riset.
            </p>
          </>
        )}
        {knn && (
          <>
            <Slider
              name="Jumlah tetangga (k)"
              min={1}
              max={Math.max(...cfg.graph_k)}
              step={1}
              value={k}
              set={setK}
            />
            {(k !== m.selection.choice.k ||
              mode !== m.selection.choice.mode) && (
              <div className="simBanner">
                <span>
                  Acuan riset: {m.selection.choice.mode} k ={" "}
                  {m.selection.choice.k} ({fmt(m.counts.edges, 0)} edge)
                </span>
                <button
                  type="button"
                  className="link"
                  onClick={() => {
                    setK(m.selection.choice.k);
                    setMode(m.selection.choice.mode);
                  }}
                >
                  Pulihkan
                </button>
              </div>
            )}
            {alt?.error ? (
              <p role="alert">Perhitungan gagal. Muat ulang halaman.</p>
            ) : alt ? (
              <KnnStats graph={alt} />
            ) : (
              <Loading />
            )}
          </>
        )}
        {gnn &&
          (neural && x ? (
            <Studio
              {...{ neural, x, lab, step, to, setPlay, self, neighbor, ws, wn }}
            />
          ) : (
            <Loading />
          ))}
        {outlier && <Anomalies {...{ ranking, det }} />}
        {cluster && <Cluster />}
        {!gnn && !knn && !outlier && !reading && <Profile />}
        {!cluster && (
          <Neighbors
            onPick={search}
            list={list}
            caption={
              reading
                ? "Semua hubungan langsung"
                : knn
                  ? "Tetangga simulasi"
                  : "Tetangga graf"
            }
          />
        )}
        {!reading && <Next href="lexical">Bandingkan kosakata</Next>}
        {page !== "graph" && <Next href="graph">Buka graf utama</Next>}
        <Next href="languages">Lihat daftar bahasa</Next>
      </aside>
    </main>
  );
}
function KnnStats({ graph: g }) {
  const max = Math.max(...g.degree),
    bins = Array.from({ length: max + 1 }, () => 0);
  g.degree.forEach((d) => bins[d]++);
  const { i } = useApp();
  return (
    <section data-tour="knn-stats">
      <h3>
        {g.mode === "union" ? "Union" : "Mutual"} · k = {g.k}
      </h3>
      <p>
        Union menerima satu pilihan. Mutual memerlukan pilihan timbal balik.
        Hanya pasangan valid, tanpa jembatan tambahan.
      </p>
      <Stat label="Edge" value={fmt(g.edges.length, 0)} />
      <Stat label="Komponen terhubung" value={g.components} />
      <Stat label="Node terisolasi" value={g.isolates} />
      <Stat label="Derajat pilihan" value={g.degree[i]} />
      <Stat label="σ Gaussian" value={fmt(g.sigma, 4)} />
      <h3>Distribusi derajat</h3>
      <div className="hist">
        {bins.map((v, k) => (
          <i
            key={k}
            title={k + " tetangga · " + v + " varietas"}
            style={{ height: (v / Math.max(...bins)) * 100 + "%" }}
          />
        ))}
      </div>
      <div className="spread row">
        <small>0</small>
        <small>{max} tetangga</small>
      </div>
      <details>
        <summary>Frekuensi per derajat</summary>
        {bins.map((x, k) =>
          x ? <Stat key={k} label={k + " tetangga"} value={x} /> : null,
        )}
      </details>
    </section>
  );
}
function Studio({ neural, x, lab, step, to, setPlay, self, neighbor, ws, wn }) {
  const { core, guided, i, metrics, run, seed, reduced } = useApp();
  const { cfg, by, nodes } = core;
  const { mean, z } = aggregate(
    x,
    neural,
    i,
    by[i],
    lab ? self : 1,
    lab ? neighbor : 1,
  );
  const act = neural.embedding[i],
    history = neural.history;
  const stepInfo = gnnStepContent(
    core,
    x,
    i,
    step,
    mean,
    z,
    act,
    self,
    neighbor,
  );
  const studioIns = gnnInsight(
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
    guided,
  );
  const counterfactual = self !== 1 || neighbor !== 1;
  return lab ? (
    <>
      <div className={"simState" + (counterfactual ? " counterfactual" : "")}>
        {counterfactual
          ? "Simulasi counterfactual · bukan training ulang"
          : "Rekonstruksi eksak · α = 1, β = 1"}
      </div>
      <label>
        Tahap simulasi
        <select
          value={step}
          onChange={(e) => {
            to(+e.target.value);
            setPlay(false);
          }}
        >
          {steps.map((x, j) => (
            <option key={x} value={j}>
              {j + 1}. {x}
            </option>
          ))}
        </select>
      </label>
      <div className="gnnExplain" aria-live="polite" key={step}>
        <div className="gnnLevel">
          <small>Apa yang terjadi</small>
          <p>{stepInfo.what}</p>
        </div>
        <div className="gnnLevel">
          <small>Mengapa perlu</small>
          <p>{stepInfo.why}</p>
        </div>
        <details open={!guided}>
          <summary>Detail hitungan & rumus</summary>
          <p className="mono">{stepInfo.math}</p>
          <div className="equation" aria-label="Rumus GraphSAGE Mean">
            <div>
              m = (1 / |N(v)|) Σ x<sub>u</sub>
            </div>
            <div>
              h = tanh(α x<sub>v</sub> W<sub>s</sub> + β m W<sub>n</sub> + b)
            </div>
            <div>
              z = h / ‖h‖<sub>2</sub>
            </div>
          </div>
        </details>
      </div>
      {guided && (
        <p className="small">
          Coba ubah seberapa besar pengaruh ciri bahasa ini sendiri (α)
          dibanding pesan tetangganya (β) — ini{" "}
          <Term id="counterfactual">simulasi counterfactual</Term>.
        </p>
      )}
      <Slider
        name="α · kontribusi diri"
        min={0}
        max={2}
        step={0.05}
        value={self}
        set={ws}
      />
      <Slider
        name="β · pesan tetangga"
        min={0}
        max={2}
        step={0.05}
        value={neighbor}
        set={wn}
      />
      {counterfactual && <InsightBox insight={studioIns} compact />}
      {!counterfactual && (
        <p>
          Simulasi memakai fitur dan bobot terlatih pada graf penuh. α = β = 1
          merekonstruksi hasil riset.
        </p>
      )}
      {reduced && (
        <p>Pengurangan gerak aktif. Gunakan tombol langkah manual.</p>
      )}
      <b>
        {step < 3
          ? "Fitur pusat (128 dimensi)"
          : step < 5
            ? "Rerata pesan tetangga (128D)"
            : "Representasi hasil (64D)"}
      </b>
      <div data-tour="gnn-bars">
        <Bars data={step < 3 ? x[i] : step < 5 ? mean : z} />
      </div>
      <Stat label="z₁ simulasi" value={fmt(z[0], 6)} />
      <Stat label="z₁ tersimpan" value={fmt(act[0], 6)} />
      <Stat
        label="Selisih L2"
        value={fmt(Math.hypot(...z.map((v, j) => v - act[j])), 6)}
      />
      <button
        className="outline"
        disabled={!counterfactual}
        onClick={() => {
          ws(1);
          wn(1);
        }}
      >
        Pulihkan bobot relatif
      </button>
    </>
  ) : (
    <>
      <InsightBox insight={studioIns} compact />
      <h3>GraphSAGE Mean</h3>
      <p>
        Satu lapisan merata-ratakan fitur tetangga tanpa bobot. Model belajar
        merekonstruksi edge dengan BCE tanpa label Glottolog.
      </p>
      <Stat
        label="Dimensi masukan → keluaran"
        value={x[i].length + " → " + act.length}
      />
      <Stat label="Epoch terpilih" value={history.train.selected} />
      <Stat label="Laju belajar Adam" value={fmt(cfg.neural.lr, 4)} />
      <Stat
        label="AUC graf latih pada uji"
        value={fmt(
          metrics.link.find(
            (r) =>
              "main-" + r.model + "-" + r.seed === run && r.variant === "main",
          ).auc,
          4,
        )}
      />
      <History history={history.train} />
      <b>Embedding graf penuh</b>
      <Bars data={act} />
      <details>
        <summary>Semua dimensi</summary>
        <p className="mono">{act.map((v) => fmt(v, 5)).join(" · ")}</p>
      </details>
      <Next href="embedding">Proyeksi PCA</Next>
    </>
  );
}
function Cluster() {
  const {
    rows,
    i,
    core,
    guided,
    pick,
    metrics,
    run,
    model,
    seed,
    predictions,
  } = useApp();
  const { nodes } = core;
  const forms = useResource("forms"),
    [compare, set] = useState(
      run === "main-GraRep-0" ? "main-GraphSAGE-0" : "main-GraRep-0",
    );
  useEffect(() => {
    if (compare === run)
      set(run === "main-GraRep-0" ? "main-GraphSAGE-0" : "main-GraRep-0");
  }, [run, compare]);
  const members = rows.filter((r) => r.cluster === rows[i].cluster);
  const totalClusters = useMemo(
    () => unique(rows.map((r) => r.cluster)).length,
    [rows],
  );
  const ref = predictions[compare],
    match = ref.filter((r) => r.cluster === ref[i].cluster);
  const same = members.filter(
    (r) => ref[r.index].cluster === ref[i].cluster,
  ).length;
  const r = metrics.clustering.find((r) => r.run === run),
    s = metrics.stability.find((s) => s.model === model);
  const [c, select] = useState(0);
  const mode =
    forms &&
    modes(
      forms,
      members.map((x) => x.index),
      c,
    );
  const clInsight = useMemo(
    () =>
      clusterInsight(
        core,
        rows,
        predictions,
        metrics,
        forms,
        i,
        run,
        compare,
        model,
        seed,
        c,
        guided,
      ),
    [
      core,
      rows,
      predictions,
      metrics,
      forms,
      i,
      run,
      compare,
      model,
      seed,
      c,
      guided,
    ],
  );
  return (
    <>
      <InsightBox insight={clInsight} compact />
      <Stat
        label="Anggota pilihan"
        value={members.length + " · " + totalClusters + " klaster"}
      />
      <Stat label="Silhouette" value={fmt(r.silhouette)} />
      {r.boundary && <p>Jumlah klaster mencapai batas pencarian.</p>}
      <Stat label={"ARI d3 · n = " + r.d3_n} value={fmt(r.ari)} />
      <Stat label="ARI antar-seed" value={fmt(s?.ari)} />
      <p>
        {model === "UPGMA"
          ? "UPGMA memakai LDND. Posisi memakai graf."
          : "Ward memakai embedding penuh. Warna dan nomor klaster hanya berlaku pada satu run."}
      </p>
      <label>
        Bandingkan keanggotaan
        <select value={compare} onChange={(e) => set(e.target.value)}>
          {metrics.clustering
            .filter((r) => r.variant === "main")
            .map((r) => (
              <option key={r.run} value={r.run}>
                {r.model} · seed {r.seed}
              </option>
            ))}
        </select>
      </label>
      <p>
        Klaster yang memuat varietas ini berbagi {same} anggota dengan klaster
        pembanding ({match.length} anggota).
      </p>
      <Stat
        label="Jaccard anggota"
        value={fmt(same / (members.length + match.length - same))}
      />
      <label>
        Konsep
        <select value={c} onChange={(e) => select(+e.target.value)}>
          {terms.map((s, j) => (
            <option key={j} value={j}>
              {s}
            </option>
          ))}
        </select>
      </label>
      {mode && (
        <p>
          Modus {mode.words.join(" · ") || "tidak tersedia"}. Dukungan{" "}
          {mode.support} dari {mode.observed} varietas teramati,{" "}
          {members.length - mode.observed} kosong.
        </p>
      )}
      <div className="list" data-tour="cluster-members">
        {members.map((r) => (
          <button
            className={r.index === i ? "chosen" : ""}
            key={r.id}
            onClick={() => pick(r.index)}
          >
            {clean(r.id)}{" "}
            <small>
              {forms?.grid[r.index][c].map((w) => w.form).join(", ")}
            </small>
          </button>
        ))}
      </div>
    </>
  );
}
function Anomalies({ ranking, det }) {
  const {
    i,
    pick,
    rows,
    core,
    guided,
    predictions,
    model,
    seed,
    metrics,
    run,
    compare,
  } = useApp();
  const { nodes, m, by } = core;
  const cards = useResource("evidence"),
    reference = useResource("reference"),
    forms = useResource("forms");
  const [topOnly, setTopOnly] = useState(false);
  const meanCoverage = useMemo(
    () =>
      nodes.reduce((s, n) => s + n.coverage, 0) /
      (nodes.length * m.counts.concepts),
    [nodes, m.counts.concepts],
  );
  const anomIns = useMemo(
    () =>
      anomalyInsight(
        core,
        rows,
        predictions,
        metrics,
        forms,
        reference,
        cards,
        i,
        det,
        model,
        seed,
        run,
        guided,
      ),
    [
      core,
      rows,
      predictions,
      metrics,
      forms,
      reference,
      cards,
      i,
      det,
      model,
      seed,
      run,
      guided,
    ],
  );
  const row = rows[i],
    card = cards?.find((c) => c.index === i);
  const r = reference?.find((r) => r.run === run && r.index === i);
  const runs = metrics.clustering.filter(
    (x) => x.variant === "main" && x.model === model,
  );
  const ranks = runs.map((x) => predictions[x.run][i][det + "_rank"]),
    stable = metrics.stability.find((x) => x.model === model);
  const peer = by[i][0].to;
  const shownRanks = topOnly ? ranking.slice(0, m.top) : ranking;
  const lowCoverage = nodes[i].coverage / m.counts.concepts < meanCoverage;
  const conflicts = forms
    ? forms.grid[i]
        .map((a, j) => ({ a, b: forms.grid[peer][j], j }))
        .filter(
          ({ a, b }) =>
            a.length &&
            b.length &&
            !a.some((x) => b.some((y) => y.form === x.form)),
        )
        .slice(0, 3)
    : [];
  return (
    <>
      <InsightBox insight={anomIns} compact />
      <div className="row spread">
        <h3>
          Peringkat {row[det + "_rank"]} / {nodes.length}
        </h3>
        <b>{fmt(row[det], 5)}</b>
      </div>
      <p>
        {det === "lof" ? (
          <>
            <Term id="lof">LOF</Term> membandingkan kepadatan titik ini dengan
            tetangga dekatnya.
          </>
        ) : (
          <>
            <Term id="iforest">Isolation Forest</Term> mengukur seberapa cepat
            titik ini terpisah oleh pembagian acak.
          </>
        )}{" "}
        Nilai tinggi berarti kandidat layak diperiksa — bukan probabilitas dan
        bukan penilaian bahasa salah.
      </p>
      <Stat
        label={"Masuk " + m.top + " teratas"}
        value={
          ranks.filter((x) => x <= m.top).length +
          " / " +
          ranks.length +
          " seed"
        }
      />
      <Stat label="Peringkat per seed" value={ranks.join(" · ")} />
      <Stat label="Jaccard antar-seed" value={fmt(stable?.[det + "_j5"])} />
      <Stat
        label="Cakupan"
        value={
          nodes[i].coverage +
          " / " +
          m.counts.concepts +
          " (" +
          fmt((100 * nodes[i].coverage) / m.counts.concepts, 1) +
          "%)"
        }
      />
      {lowCoverage && (
        <div className="coverageNote">
          Cakupan di bawah rerata korpus ({fmt(meanCoverage * 100, 1)}%).
          Periksa kelengkapan kata sebelum menafsirkan peringkat.
        </div>
      )}
      <Bands
        value={topOnly}
        set={setTopOnly}
        items={[
          [false, "Semua (" + nodes.length + ")"],
          [true, m.top + " teratas (5%)"],
        ]}
      />
      <div className="list ranks">
        {shownRanks.map((r, j) => (
          <button
            className={i === r.index ? "chosen" : ""}
            key={r.id}
            onClick={() => pick(r.index)}
          >
            <span>
              {j + 1}. {clean(r.id)}
            </span>
            <small>{fmt(r[det], 4)}</small>
          </button>
        ))}
      </div>
      <h3>Bukti kosakata</h3>
      <p>
        Perbedaan bentuk dengan {clean(nodes[peer].id)}. Contoh ini tidak
        membuktikan penyebab skor.
      </p>
      {conflicts.map(({ a, b, j }) => (
        <Stat key={j} label={terms[j]} value={a[0].form + " / " + b[0].form} />
      ))}
      <button className="link" onClick={() => compare(i, peer)}>
        Buka bukti & sumber
      </button>
      {card && (
        <details>
          <summary>Kartu bukti GraphSAGE</summary>
          {card.comparisons.map((x) => (
            <button
              className="next"
              key={x.id}
              onClick={() => compare(i, x.index)}
            >
              {clean(x.id)} · {x.shared} konsep
            </button>
          ))}
        </details>
      )}
      <details>
        <summary>Analisis referensi terpisah</summary>
        <p>
          Margin terhadap centroid Glottolog d3 tanpa titik sendiri. Tidak
          digunakan LOF atau IF.
        </p>
        {r ? (
          <>
            <Stat label="Margin" value={fmt(r.margin, 4)} />
            <p>
              {r.reference}
              <br />
              Grup lain terdekat · {r.other}
            </p>
          </>
        ) : (
          <p>Margin tidak tersedia.</p>
        )}
      </details>
    </>
  );
}
