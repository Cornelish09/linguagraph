import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useMemo,
} from "react";
import {
  House,
  Layers,
  Box,
  Map,
  BookOpen,
  Orbit,
  Network,
  Activity,
  Blend,
  ScanSearch,
  ChartNoAxesColumn,
  CodeXml,
  Settings,
  ArrowUpRight,
  ChevronRight,
  Menu,
  X,
  Plus,
  Minus,
  RotateCcw,
  Move,
  Maximize,
  Minimize,
  Focus,
  Rotate3D,
  Search,
  Pause,
  Play,
  Compass,
  Info,
} from "lucide-react";
import { Lesson } from "./reading";
import { TourLaunchButton } from "./director.jsx";
import { useApp } from "./store";
import { unique, clean, fmt, matchVarieties } from "./science.mjs";
import { glossary, moduleMeta, explorationSteps } from "./glossary.mjs";
import { engine } from "./engine.mjs";
import { levels } from "./render.mjs";
export const pages = {
  overview: ["Ringkasan", House, "Ringkasan riset"],
  languages: ["Varietas", Layers, "Penjelajah varietas"],
  graph: ["Graf 3D", Box, "Jaringan bahasa"],
  atlas: ["Atlas", Map, "Atlas linguistik"],
  lexical: ["Kosakata", BookOpen, "Laboratorium kosakata"],
  knn: ["Lab kNN", Orbit, "Laboratorium kNN"],
  gnn: ["Studio GNN", Network, "Spatial GNN Studio"],
  embedding: ["Embedding", Activity, "Ruang embedding"],
  cluster: ["Klaster", Blend, "Klaster bahasa"],
  anomaly: ["Pencilan", ScanSearch, "Observatorium pencilan"],
  benchmark: ["Benchmark", ChartNoAxesColumn, "Benchmark ilmiah"],
  method: ["Metodologi", CodeXml, "Metodologi & data"],
};
export function ModeSwitch({ full = false }) {
  const { viewMode, setViewMode } = useApp();
  return (
    <div
      className={"modeSwitch" + (full ? " fullMode" : "")}
      role="group"
      aria-label="Mode penyajian"
    >
      <button
        type="button"
        aria-pressed={viewMode === "guided"}
        title="Cerita menjelaskan gambar lewat contoh sehari-hari"
        onClick={() => setViewMode("guided")}
      >
        <BookOpen size={18} aria-hidden="true" /> Cerita
      </button>
      <button
        type="button"
        aria-pressed={viewMode === "research"}
        title="Analisis menampilkan ukuran, rumus, dan rincian percobaan"
        onClick={() => setViewMode("research")}
      >
        <ChartNoAxesColumn size={18} aria-hidden="true" /> Analisis
      </button>
    </div>
  );
}
export function Term({ id, children }) {
  const entry = glossary[id];
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (box.current && !box.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  if (!entry) return children || id;
  return (
    <span className="termWrap" ref={box}>
      <button
        type="button"
        className="termBtn"
        aria-expanded={open}
        title={entry.short}
        onClick={() => setOpen(!open)}
      >
        {children || entry.term}
        <Info size={12} aria-hidden="true" />
      </button>
      {open && (
        <span className="termPop" role="note">
          <strong>{entry.term}</strong>
          <span>{entry.short}</span>
          <small>{entry.detail}</small>
        </span>
      )}
    </span>
  );
}
export function InsightBox({ insight, compact = false }) {
  const { guided, setViewMode, compare, i } = useApp();
  if (!insight) return null;
  const act = insight.action;
  const runAction = () => {
    if (!act) return;
    if (act.pair) compare(act.pair[0], act.pair[1]);
    else if (act.peer != null) compare(i, act.peer);
    else if (act.href) location.hash = act.href;
  };
  return (
    <section
      className={"insightBox" + (compact ? " compact" : "")}
      aria-label="Penjelasan data aktif"
    >
      <p className="insightMain">{insight.takeaway}</p>
      {(insight.evidence?.length > 0 ||
        insight.context ||
        insight.limitation) && (
        <details className="insightDetails">
          <summary>
            {guided ? "Lihat bukti & batasan" : "Bukti, konteks & batasan"}
          </summary>
          {insight.evidence?.length > 0 && (
            <ul className="insightList">
              {insight.evidence.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
          {insight.context && <p className="insightNote">{insight.context}</p>}
          {insight.limitation && (
            <p className="insightLimit">{insight.limitation}</p>
          )}
          <div className="insightFoot">
            {insight.source && <small className="mono">{insight.source}</small>}
            {guided && (
              <button
                type="button"
                className="link inlineSwitch"
                onClick={() => setViewMode("research")}
              >
                Buka Analisis
              </button>
            )}
          </div>
        </details>
      )}
      {act && (
        <button type="button" className="insightAction" onClick={runAction}>
          {act.label} <ChevronRight size={15} />
        </button>
      )}
    </section>
  );
}
export function GuidedTrail() {
  const {
    page,
    visited,
    setTrailOpen,
    core: { nodes },
    i,
  } = useApp();
  const idx = explorationSteps.findIndex((s) => s.id === page);
  const firstUnseen =
    explorationSteps.find((s) => !visited.has(s.id)) || explorationSteps[0];
  const promptText =
    idx >= 0
      ? explorationSteps[idx].prompt
      : "Ikuti cerita 8 langkah — pilih nomor atau lanjutkan ke tahap berikutnya.";
  const nextStep =
    idx >= 0
      ? idx < explorationSteps.length - 1
        ? explorationSteps[idx + 1]
        : null
      : firstUnseen;
  const nextPrefix = idx >= 0 || visited.size > 0 ? "Lanjut: " : "Mulai: ";
  return (
    <div
      className="guidedTrail"
      role="region"
      aria-label="Alur eksplorasi cerita"
    >
      <div className="trailInfo">
        <Compass size={16} aria-hidden="true" />
        <span className="trailVar">{clean(nodes[i].id)}</span>
        <span className="trailPrompt">{promptText}</span>
      </div>
      <div
        className="trailSteps"
        role="navigation"
        aria-label="Langkah eksplorasi"
      >
        {explorationSteps.map((s, k) => (
          <a
            key={s.id}
            href={"#" + s.id}
            aria-current={page === s.id ? "step" : undefined}
            className={visited.has(s.id) ? "seen" : ""}
            title={`${k + 1}. ${s.short}`}
          >
            <b>{k + 1}</b>
            <span>{s.short}</span>
          </a>
        ))}
      </div>
      <div className="trailActions">
        {nextStep && (
          <a className="trailNext" href={"#" + nextStep.id}>
            {nextPrefix}
            {nextStep.short} <ChevronRight size={14} />
          </a>
        )}
        <Icon
          title="Sembunyikan alur cerita"
          icon={X}
          onClick={() => setTrailOpen(false)}
        />
      </div>
    </div>
  );
}
export function Icon({ title, icon: Symbol, onClick, active, ...rest }) {
  return (
    <button
      type="button"
      className={"icon " + (active ? "on" : "")}
      aria-label={title}
      title={title}
      onClick={onClick}
      {...rest}
    >
      <Symbol size={19} strokeWidth={1.7} />
    </button>
  );
}
export function Nav({ close }) {
  const { page, guided, trailOpen, setTrailOpen } = useApp();
  return (
    <nav aria-label="Modul" className="side">
      {guided && (
        <div onClick={close}>
          <TourLaunchButton variant="sidebar" />
        </div>
      )}
      {Object.entries(pages).map(([id, [fallback, Glyph]]) => {
        const label =
          moduleMeta[id]?.[guided ? "guidedLabel" : "researchLabel"] ||
          fallback;
        return (
          <a
            href={"#" + id}
            data-tour={"nav-" + id}
            aria-current={page === id ? "page" : undefined}
            key={id}
            onClick={close}
          >
            <Glyph size={19} strokeWidth={1.6} />
            {label}
          </a>
        );
      })}
      {guided && !trailOpen && (
        <button
          type="button"
          className="trailRestore"
          onClick={() => {
            setTrailOpen(true);
            close?.();
          }}
        >
          <Compass size={15} /> Ikuti cerita
        </button>
      )}
    </nav>
  );
}
export function Header() {
  const {
    page,
    guided,
    large,
    setLarge,
    quality,
    setQuality,
    reduced,
    setReduced,
    story,
    paused,
    setPaused,
    failed,
    retry,
  } = useApp();
  const [menu, setMenu] = useState(false),
    dlg = useRef();
  const close = () => dlg.current.close();
  function show(isMenu) {
    setMenu(isMenu);
    dlg.current.showModal();
  }
  return (
    <>
      <header>
        <a
          href="#discover/1"
          className="logo"
          onClick={() => {
            if (story)
              window.scrollTo({
                top: 0,
                behavior: reduced ? "instant" : "smooth",
              });
          }}
        >
          <img src="./mark.svg" alt="" />
          LinguaGraph
        </a>
        <nav className="switch">
          <a
            onClick={() => {
              if (story)
                window.scrollTo({
                  top: 0,
                  behavior: reduced ? "instant" : "smooth",
                });
            }}
            className={story ? "active" : ""}
            href="#discover/1"
          >
            {guided ? "Beranda" : "Discover"}
          </a>
          <a
            className={!story && page !== "method" ? "active" : ""}
            href="#overview"
          >
            {guided ? "Jelajahi" : "Explore"}
          </a>
          <a className={page === "method" ? "active" : ""} href="#method">
            {guided ? "Tentang data" : "Metodologi"}
          </a>
        </nav>
        <div className="row">
          <div className="headerMode">
            <ModeSwitch />
          </div>
          <Icon
            title="Pengaturan tampilan"
            icon={Settings}
            onClick={() => show(false)}
          />
          <a
            className="outline open"
            href={story ? "#overview" : "#discover/1"}
          >
            {story ? "Jelajahi" : "Beranda"} <ArrowUpRight size={17} />
          </a>
          <span className="mobile">
            <Icon title="Menu" icon={Menu} onClick={() => show(true)} />
          </span>
        </div>
      </header>
      <dialog
        ref={dlg}
        onClick={(e) => {
          if (e.target === dlg.current) close();
        }}
      >
        <div className="dialogBody">
          <div className="row spread">
            <h2>{menu ? "Navigasi" : "Tampilan"}</h2>
            <Icon title="Tutup" icon={X} onClick={close} />
          </div>
          {menu ? (
            <>
              <ModeSwitch full />
              <a className="outline" href="#discover/1" onClick={close}>
                {guided ? "Beranda" : "Discover"}
              </a>
              <Nav close={close} />
            </>
          ) : (
            <>
              <div>
                <label>Mode penyajian</label>
                <ModeSwitch full />
              </div>
              {guided && (
                <section className="readerOptions">
                  <p>
                    Cerita menjelaskan gambar lewat contoh kata. Analisis
                    menyajikan perhitungan dan hasil percobaan.
                  </p>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={large}
                      onChange={(event) => setLarge(event.target.checked)}
                    />
                    Perbesar teks Cerita
                  </label>
                </section>
              )}
              <label>
                Kualitas render
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value)}
                >
                  {Object.keys(levels).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <p>
                Balanced menyeimbangkan ketajaman globe dan beban grafis. Pilih
                2D untuk perangkat tanpa WebGL.
              </p>
              <label className="check">
                <input
                  type="checkbox"
                  checked={reduced}
                  onChange={(e) => setReduced(e.target.checked)}
                />
                Kurangi gerakan
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={paused}
                  onChange={(e) => setPaused(e.target.checked)}
                />
                Jeda gerakan otomatis
              </label>
              {failed && (
                <button className="outline" onClick={retry}>
                  Coba WebGL kembali
                </button>
              )}
              <button className="primary" onClick={close}>
                Selesai
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
export function Stage({ scene, extra, children }) {
  const {
    quality,
    setQuality,
    retry,
    failed,
    fail,
    story,
    reduced,
    paused,
    setPaused,
    cam,
    core,
    pick,
    page,
  } = useApp();
  const host = useRef(),
    canvas = useRef();
  const [pan, setPan] = useState(false),
    [full, setFull] = useState(false);
  const level = failed ? "2D" : quality;
  const last3D = useRef("Balanced");
  const switchRenderer = () => {
    if (level === "2D") {
      if (failed) retry();
      if (quality === "2D") setQuality(last3D.current);
    } else {
      last3D.current = level;
      setQuality("2D");
    }
  };
  useLayoutEffect(() => {
    try {
      cam.current = engine(host.current, canvas.current, level, core, fail);
    } catch (e) {
      if (level === "2D") throw e;
      fail();
    }
    return () => {
      cam.current?.dispose();
      cam.current = null;
    };
  }, [level]);
  useLayoutEffect(() => {
    cam.current?.update({
      edges: core.edges,
      story,
      reduced,
      paused,
      pan,
      pick,
      ...scene,
    });
  });
  useEffect(() => {
    function key(e) {
      if (e.key === "Escape") setFull(false);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    setFull(false);
    setPan(false);
  }, [page]);
  function expand() {
    if (story && document.fullscreenEnabled) {
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => setFull(!full));
    } else setFull(!full);
  }
  const tools = (
    <>
      {!story && (
        <>
          <Icon
            title="Pusatkan pilihan"
            icon={Focus}
            onClick={() => cam.current?.center(scene.i)}
          />
          <Icon
            title="Perbesar"
            icon={Plus}
            onClick={() => cam.current?.zoom(1.3)}
          />
          <Icon
            title="Perkecil"
            icon={Minus}
            onClick={() => cam.current?.zoom(0.77)}
          />
          <Icon
            title="Geser"
            icon={Move}
            active={pan}
            onClick={() => setPan(!pan)}
          />
          {level !== "2D" && !scene.plane && (
            <Icon
              title="Putar"
              icon={Rotate3D}
              onClick={() => cam.current?.rotate()}
            />
          )}
          <Icon
            title="Atur ulang kamera"
            icon={RotateCcw}
            onClick={() => cam.current?.reset()}
          />
          {scene.network && (
            <button
              type="button"
              className="icon rendererSwitch"
              title={
                level === "2D"
                  ? "Kembali ke WebGL 3D"
                  : "Gunakan Canvas 2D tanpa WebGL"
              }
              onClick={switchRenderer}
            >
              {level === "2D" ? "3D" : "2D"}
            </button>
          )}
        </>
      )}
      {story && !reduced && (
        <Icon
          title={paused ? "Lanjutkan animasi" : "Jeda animasi"}
          icon={paused ? Play : Pause}
          onClick={() => setPaused(!paused)}
        />
      )}
      <Icon
        title={full ? "Kecilkan" : "Layar penuh"}
        icon={full ? Minimize : Maximize}
        onClick={expand}
      />
    </>
  );
  return (
    <section
      ref={host}
      className={
        "stage " +
        (full ? "full " : "") +
        (scene.geo ? "earth" : "space") +
        (scene.reading ? " atlasGraph" : "") +
        (scene.opening ? " openingMap" : "")
      }
      aria-label="Visualisasi interaktif"
    >
      <canvas
        ref={canvas}
        key={level}
        tabIndex={0}
        data-quality={level}
        aria-label="Graf. Gunakan panah untuk memilih varietas, tambah dan kurang untuk zoom, nol untuk atur ulang kamera."
        onKeyDown={(e) => {
          if (e.key === "+" || e.key === "-")
            cam.current?.zoom(e.key === "+" ? 1.25 : 0.8);
          if (e.key === "0") cam.current?.reset();
          if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
            e.preventDefault();
            const step = e.key === "ArrowLeft" ? -1 : 1;
            for (let k = 1; k <= core.nodes.length; k++) {
              const next =
                (scene.i + k * step + core.nodes.length) % core.nodes.length;
              if (!scene.show || scene.show.has(next)) {
                (scene.pick || pick)(next);
                break;
              }
            }
          }
        }}
      />
      {scene.network && (
        <div className="targetRing" hidden aria-hidden="true" />
      )}
      {Array.from({ length: 9 }, (_, i) => (
        <div className="tag" hidden key={i}>
          <i />
          <span />
        </div>
      ))}
      <div className="tip" hidden />
      <div className={"tools " + (story ? "storyTools" : "")}>{tools}</div>
      {failed && (
        <span className="fallback">
          Tampilan 2D aktif · WebGL belum tersedia
        </span>
      )}
      {extra}
      {children}
    </section>
  );
}
export function NodeSelect({ value, onChange, label = "Varietas", exclude }) {
  const {
    core: { nodes },
  } = useApp();
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(+e.target.value)}>
        {nodes.map(
          (n) =>
            n.index !== exclude && (
              <option key={n.index} value={n.index}>
                {clean(n.id)}
              </option>
            ),
        )}
      </select>
    </label>
  );
}
export function Finder({ onPick, outside }) {
  const {
    core: { nodes },
    i,
  } = useApp();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const [prompt, setPrompt] = useState(false);
  const field = useRef(null),
    menu = useRef(null);
  const id = React.useId();
  const { hits, exact } = useMemo(
    () => matchVarieties(nodes, query),
    [nodes, query],
  );
  const active = highlight < 0 ? exact : highlight;
  const current = nodes[i];
  function edit(value) {
    setQuery(value);
    setHighlight(-1);
    setPrompt(false);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    setQuery("");
    setHighlight(-1);
    setPrompt(false);
  }
  function choose(node) {
    if (!node) return;
    onPick(node.index);
    close();
    field.current.blur();
  }
  useLayoutEffect(() => {
    if (!open) return;
    const list = menu.current;
    const item = list.children[active];
    if (!item) list.scrollTop = 0;
    else if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (
      item.offsetTop + item.offsetHeight >
      list.scrollTop + list.clientHeight
    )
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }, [open, active, query]);
  function keys(e) {
    if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      field.current.blur();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (active >= 0) choose(hits[active]);
      else setPrompt(true);
    } else if (hits.length && ["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      setPrompt(false);
      setHighlight(
        e.key === "ArrowDown"
          ? Math.min(active + 1, hits.length - 1)
          : active < 0
            ? hits.length - 1
            : Math.max(0, active - 1),
      );
    }
  }
  return (
    <div className="varietySearch">
      <div className="searchLabel">
        <label htmlFor={id}>Cari bahasa</label>
        <small>{current.gc}</small>
      </div>
      <div className="finder">
        <Search size={16} aria-hidden="true" />
        <input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? id + "-list" : undefined}
          aria-activedescendant={
            open && active >= 0 ? id + "-" + active : undefined
          }
          aria-label="Cari bahasa atau varietas"
          autoComplete="off"
          spellCheck={false}
          ref={field}
          placeholder={open ? "Nama atau Glottocode" : clean(current.id)}
          value={open ? query : clean(current.id)}
          onFocus={() => edit("")}
          onBlur={close}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={keys}
        />
        {open && (
          <div className="searchPop">
            <div role="status">
              {!hits.length
                ? "Nama belum ditemukan. Coba nama lain atau kode bahasa."
                : prompt
                  ? "Pilih salah satu hasil di bawah"
                  : hits.length + " hasil · ↑ ↓ pilih · Enter konfirmasi"}
            </div>
            <div
              ref={menu}
              className="hits"
              id={id + "-list"}
              role="listbox"
              aria-label="Hasil pencarian"
            >
              {hits.map((n, k) => (
                <button
                  type="button"
                  role="option"
                  tabIndex={-1}
                  key={n.index}
                  id={id + "-" + k}
                  aria-selected={active === k}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(n)}
                >
                  <span>
                    {clean(n.id)}
                    {outside?.(n.index) && (
                      <small>Di luar filter · buka semua</small>
                    )}
                  </span>
                  <small>{n.gc}</small>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
export function Bands({ items, value, set }) {
  return (
    <div className="tabs">
      {items.map(([id, text]) => (
        <button key={id} aria-pressed={id === value} onClick={() => set(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}
export function Models({ only, upgma = false }) {
  const {
    core: { catalog },
    guided,
    metrics,
    model,
    seed,
    switchModel,
  } = useApp();
  const models = unique(
    metrics.clustering
      .filter((r) => r.variant === "main" && (upgma || catalog.runs[r.run]))
      .map((r) => r.model),
  );
  const seeds = metrics.clustering.filter(
    (r) => r.variant === "main" && r.model === model,
  );
  return (
    <div className="models">
      {!only && (
        <label>
          {guided ? "Cara menghitung" : "Model"}
          <select
            aria-label={guided ? "Cara menghitung (Model)" : "Model"}
            value={model}
            onChange={(e) => switchModel(e.target.value, 0)}
          >
            {models.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        {guided ? "Ulangan" : "Seed"}
        <select
          aria-label={guided ? "Ulangan (Seed)" : "Seed"}
          value={seed}
          disabled={seeds.length <= 1}
          onChange={(e) => switchModel(model, +e.target.value)}
        >
          {seeds.map((r) => (
            <option key={r.seed} value={r.seed}>
              {r.seed}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
export function Stat({ label, value, title }) {
  return (
    <div className="stat" title={title}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
export function Next({ href, children }) {
  return (
    <a className="next" href={"#" + href}>
      {children}
      <ChevronRight size={16} />
    </a>
  );
}
export function Intro({ title, children }) {
  return (
    <div className="intro">
      <h1>{title}</h1>
      <Lesson />
      {children && <p>{children}</p>}
    </div>
  );
}
export function Slider({ name, min = 0, max = 1, step = 0.01, value, set }) {
  return (
    <label
      className="slider"
      style={{ "--progress": (100 * (value - min)) / (max - min || 1) + "%" }}
    >
      <span>
        {name}
        <b>{fmt(value, step === 1 ? 0 : 2)}</b>
      </span>
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
export function Bars({ data, limit }) {
  const peak = Math.max(1e-7, ...data.map((x) => Math.abs(x)));
  return (
    <div className="bars">
      {data.slice(0, limit).map((x, i) => (
        <i
          key={i}
          title={i + 1 + " · " + fmt(x, 5)}
          style={{
            height: Math.max(1, (Math.abs(x) / peak) * 50) + "%",
            alignSelf: x < 0 ? "start" : "end",
            bottom: x < 0 ? "auto" : "50%",
            top: x < 0 ? "50%" : "auto",
            background: x < 0 ? "var(--ice)" : "var(--blue)",
          }}
        />
      ))}
    </div>
  );
}
