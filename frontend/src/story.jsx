import React, {
  useState,
  useEffect,
  useMemo,
  useLayoutEffect,
  useRef,
} from "react";
import {
  ArrowUpRight,
  ArrowDown,
  Play,
  ArrowRight,
  RefreshCcw,
} from "lucide-react";
import { useApp, useResource, Loading } from "./store";
import { Stage, Bands, Slider } from "./ui";
import { clean, align, fmt, terms, pairIndex, unique, tint } from "./science.mjs";
export const chapters = [
  "Jaringan bahasa",
  "Sebaran geografis",
  "Kemiripan kata",
  "Pembentukan graf",
  "Pesan tetangga",
  "Pola klaster",
  "Pencilan leksikal",
  "Ruang riset",
];
function chapter() {
  return Math.min(
    7,
    Math.max(0, (parseInt(location.hash.split("/")[1]) || 1) - 1),
  );
}
export function Alignment({ a, b, labelA, labelB }) {
  const { steps, distance, edits } = align(a.tokens, b.tokens);
  const [repeat, set] = useState(0);
  return (
    <div className="alignment" key={a.id + b.id + repeat}>
      <div className="symbols">
        {(labelA || labelB) && (
          <div className="symbolLabels" aria-hidden="true">
            <span>{labelA || "A"}</span>
            <span>{labelB || "B"}</span>
            <small>aksi</small>
          </div>
        )}
        {steps.map(([x, y, type], i) => (
          <div className={type} style={{ "--at": i }} key={i}>
            <b>{x}</b>
            <b>{y}</b>
            <small>{type}</small>
          </div>
        ))}
      </div>
      <div className="spread row">
        <span>
          {edits} edit / {Math.max(a.tokens.length, b.tokens.length)} token ={" "}
          <strong>{fmt(distance)}</strong>
        </span>
        <button
          className="icon"
          title="Ulangi penyelarasan"
          aria-label="Ulangi penyelarasan"
          onClick={() => set(repeat + 1)}
        >
          <RefreshCcw size={16} />
        </button>
      </div>
    </div>
  );
}
function CTA({ to, children, onClick }) {
  return (
    <a className="primary" onClick={onClick} href={"#" + to}>
      {children}
      <ArrowUpRight size={19} />
    </a>
  );
}
export default function Discover() {
  const {
    core: { m, nodes, index, edges, by, cfg },
    pick,
    compare,
    switchModel,
    reduced,
    paused,
  } = useApp();
  const [c, set] = useState(chapter),
    [word, setWord] = useState(0),
    [count, setCount] = useState(3);
  const [node, select] = useState(index("ACEH")),
    [peek, setPeek] = useState(null);
  const [colored, setColored] = useState(true);
  const forms = useResource(c === 2 ? "forms" : null),
    pairs = useResource(c === 3 ? "pairs" : null);
  const pred = useResource(c >= 5 ? "predictions" : null),
    proj = useResource(c === 5 ? m.primary : null);
  const evidence = useResource(c === 6 ? "evidence" : null);
  const primary = pred?.[m.primary];
  const a = index("MINANGKABAU"),
    b = index("MALAY"),
    concept = terms.indexOf(["mata", "hidung", "anjing"][word]);
  const sorted = useMemo(
    () =>
      pairs
        ? nodes
            .map((x, j) => ({
              j,
              d:
                j === node
                  ? null
                  : pairs.distance[pairIndex(node, j, nodes.length)],
            }))
            .filter((x) => x.d != null)
            .sort((x, y) => x.d - y.d || x.j - y.j)
            .slice(0, count)
            .map((x) => ({
              source: node,
              target: x.j,
              distance: x.d,
              weight: Math.exp(-((x.d / m.selection.choice.sigma) ** 2)),
            }))
        : [],
    [pairs, node, count],
  );
  const pairSet = useMemo(() => new Set([a, b]), [a, b]);
  const pairEdge = useMemo(
    () =>
      edges.find(
        (e) =>
          (e.source === a && e.target === b) ||
          (e.source === b && e.target === a),
      ),
    [edges, a, b],
  );
  const clusterCount = useMemo(
    () => (primary ? unique(primary.map((x) => x.cluster)).length : 0),
    [primary],
  );
  const clusterPeers = useMemo(() => {
    if (!primary) return [];
    const cid = primary[node].cluster;
    return primary
      .filter((r) => r.cluster === cid && r.index !== node)
      .slice(0, 3)
      .map((r) => clean(nodes[r.index].id));
  }, [primary, node, nodes]);
  const spotlightChoices = useMemo(() => {
    if (!evidence || !primary) return [];
    const aceh = index("ACEH");
    const consistent = [...evidence]
      .filter((x) => (x.seed_hits?.lof || 0) >= cfg.seeds.length)
      .sort(
        (x, y) =>
          primary[x.index].lof_rank - primary[y.index].lof_rank ||
          x.index - y.index,
      )
      .map((x) => x.index);
    return unique([aceh, ...consistent].filter((j) => j >= 0)).slice(0, 4);
  }, [evidence, primary]);
  const card = evidence?.find((x) => x.index === node);
  const holder = useRef();
  useLayoutEffect(() => {
    const move = (immediate = false) =>
      window.scrollTo({
        top: chapter() * holder.current.clientHeight,
        behavior: immediate || reduced || paused ? "instant" : "smooth",
      });
    const go = () => move(document.documentElement.classList.contains("quiet"));
    const scroll = () =>
      set(
        Math.min(
          7,
          Math.max(0, Math.round(window.scrollY / holder.current.clientHeight)),
        ),
      );
    move(true);
    window.addEventListener("hashchange", go);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("hashchange", go);
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  useEffect(() => {
    const resize = () =>
      window.scrollTo({
        top: c * holder.current.clientHeight,
        behavior: "instant",
      });
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [c]);
  useEffect(() => {
    setPeek(null);
    if (c === 6) select(index("ACEH"));
  }, [c]);
  function jump(e, k) {
    e.preventDefault();
    if (chapter() !== k || !location.hash)
      history.pushState(null, "", "#discover/" + (k + 1));
    window.scrollTo({
      top: k * holder.current.clientHeight,
      behavior: reduced || paused ? "instant" : "smooth",
    });
  }
  function open(j = node) {
    pick(j);
    switchModel("GraphSAGE", 0);
  }
  const scene = {
    key: "story-" + c,
    chapter: c,
    i: c === 2 ? a : node,
    show: c === 2 ? pairSet : null,
    geo: c < 3,
    hero: c === 0,
    focus: [3, 4, 6].includes(c),
    pulse: c === 4,
    reveal: c === 3,
    spotlight: c === 6,
    pairCompare: c === 2,
    groups: c === 5 && colored ? primary?.map((x) => x.cluster) : null,
    hideEdges: c === 1 || c === 5,
    points: proj?.points,
    edges: c === 3 ? sorted : c === 2 ? (pairEdge ? [pairEdge] : []) : edges,
    noLabels: false,
    marks: c === 2 ? pairSet : null,
    pick: (j) => {
      if (c === 2) {
        compare(a, b);
        return;
      }
      select(j);
      if (c === 0 || c === 1 || c === 5 || c === 7) setPeek(j);
    },
  };
  const example = nodes[node];
  return (
    <main className="journey">
      <div className={"sticky ch" + c} ref={holder}>
        <Stage scene={scene} />
        <div className={"copy " + (!c ? "hero" : "")} key={c}>
          {c > 0 && (
            <div className="counter">
              {String(c + 1).padStart(2, "0")} <i />
              {chapters[c]}
            </div>
          )}
          {c === 0 && (
            <>
              <h1>
                Jelajahi
                <br />
                jaringan bahasa
                <br />
                <em>Nusantara.</em>
              </h1>
              <p>
                Lihat bagaimana {fmt(nodes.length, 0)} varietas bahasa saling
                terhubung lewat kemiripan kosakata, peta, dan pembelajaran graf.
              </p>
              <div className="heroActions">
                <CTA to="graph">Jelajahi jaringan</CTA>
                <a
                  className="watch"
                  href="#discover/2"
                  onClick={(e) => jump(e, 1)}
                >
                  <span>
                    <Play size={18} />
                  </span>
                  Cara kerja
                </a>
              </div>
            </>
          )}
          {c === 1 && (
            <>
              <h1>
                Satu kawasan,
                <br />
                <em>{fmt(nodes.length, 0)} varietas.</em>
              </h1>
              <p>
                Pilih titik di peta untuk mengenal bahasa dan lokasi yang
                tercatat di data ASJP. Wilayah penuturnya di dunia nyata bisa
                jauh lebih luas.
              </p>
              <div className="storyKey" aria-label="Legenda tampilan peta">
                <span>
                  <i className="keyDot" /> Titik varietas ASJP
                </span>
                <span>
                  <i className="keyLine" /> Hubungan leksikal
                </span>
                <span>
                  <i className="keyTerrain" /> Tekstur relief (dekoratif)
                </span>
              </div>
              <CTA to="atlas" onClick={() => open()}>
                Buka atlas
              </CTA>
            </>
          )}
          {c === 2 && (
            <>
              <h1>
                Seberapa mirip
                <br />
                <em>dua kata?</em>
              </h1>
              <p>
                Pilih satu konsep di bawah, lalu lihat bagaimana komputer
                menghitung perubahan bunyi antara Minangkabau dan Malay. Tiap
                ganti, sisip, atau hapus bernilai satu edit.
              </p>
              <Bands
                value={word}
                set={setWord}
                items={[
                  [0, "Mata"],
                  [1, "Hidung"],
                  [2, "Anjing"],
                ]}
              />
              {forms ? (
                <Alignment
                  a={forms.grid[a][concept][0]}
                  b={forms.grid[b][concept][0]}
                  labelA={clean(nodes[a].id)}
                  labelB={clean(nodes[b].id)}
                />
              ) : (
                <Loading />
              )}
              {pairEdge && (
                <div className="storyMeta">
                  Edge riset · LDND <b>{fmt(pairEdge.distance, 3)}</b> · bobot{" "}
                  <b>{fmt(pairEdge.weight, 3)}</b>
                </div>
              )}
              <p className="small">
                Transkripsi fonetik ASJPcode — bukan ejaan resmi dan bukan
                rekaman suara.
              </p>
              <button className="link" onClick={() => compare(a, b)}>
                Bandingkan semua konsep <ArrowRight size={16} />
              </button>
            </>
          )}
          {c === 3 && (
            <>
              <h1>
                Dari kata
                <br />
                <em>menjadi graf.</em>
              </h1>
              <p>
                Jarak LDND makin kecil berarti kosakata makin dekat. Geser
                jumlah tetangga terdekat yang ingin kamu hubungkan dari{" "}
                {clean(example.name)}.
              </p>
              <Slider
                name="Tetangga keluar (k)"
                min={1}
                max={12}
                step={1}
                value={count}
                set={setCount}
              />
              {sorted.length > 0 && (
                <div className="storyMeta">
                  Terdekat <b>{clean(nodes[sorted[0].target].id)}</b> (LDND{" "}
                  {fmt(sorted[0].distance, 3)}) · ke-{sorted.length}:{" "}
                  <b>{fmt(sorted.at(-1).distance, 3)}</b>
                </div>
              )}
              <p className="small">
                Ini baru pilihan tetangga awal (k). Saat disatukan dua arah
                (union k = {m.selection.choice.k}), jumlah koneksi akhir bisa
                lebih banyak. Bahasa tanpa garis langsung pun masih bisa berbagi
                kata.
              </p>
              <CTA to="knn" onClick={() => open()}>
                Uji kNN
              </CTA>
            </>
          )}
          {c === 4 && (
            <>
              <h1>
                Belajar dari
                <br />
                <em>tetangga.</em>
              </h1>
              <p>
                GraphSAGE merangkum ciri kosakata dari {by[node].length}{" "}
                tetangga {clean(example.name)}, lalu menggabungkannya dengan
                ciri bahasa ini sendiri menjadi vektor {cfg.dim} angka.
              </p>
              <div className="storyMeta">
                1. Fitur {cfg.svd}D → 2. <b>{by[node].length}</b> pesan dirata-rata →
                3. Vektor <b>{cfg.dim}D</b> baru
              </div>
              <CTA to="gnn" onClick={() => open()}>
                Masuk Studio GNN
              </CTA>
            </>
          )}
          {c === 5 && (
            <>
              <h1>
                Pola di balik
                <br />
                <em>kosakata.</em>
              </h1>
              <p>
                Setiap titik adalah satu bahasa dalam proyeksi 3D representasi
                model. Warna menandai kelompok pola yang ditemukan algoritma
                tanpa label rumpun.
              </p>
              <Bands
                value={colored}
                set={setColored}
                items={[
                  [false, "Embedding"],
                  [true, "Klaster"],
                ]}
              />
              {primary && (
                <div className="storyMeta">
                  {colored && (
                    <i
                      className="swatch"
                      style={{ background: tint(primary[node].cluster) }}
                    />
                  )}
                  {clean(example.name)} · Kelompok <b>#{primary[node].cluster}</b>{" "}
                  dari {clusterCount}
                  {clusterPeers.length > 0 && ` · mis. ${clusterPeers.join(", ")}`}
                </div>
              )}
              <p className="small">
                Kelompok ini hasil pola kosakata menurut GraphSAGE seed 0, bukan
                klasifikasi silsilah bahasa yang pasti.
              </p>
              <CTA to="embedding" onClick={() => open()}>
                Jelajahi embedding
              </CTA>
            </>
          )}
          {c === 6 && (
            <>
              <h1>
                Siapa yang
                <br />
                <em>berbeda?</em>
              </h1>
              <p>
                {clean(example.name)} mencatat {example.coverage} dari{" "}
                {m.counts.concepts} konsep dan berada di peringkat LOF{" "}
                {primary?.[node].lof_rank ?? "…"} dari {nodes.length}. Skor ini
                melihat kepadatan titik di ruang model, bukan menilai bahasa
                salah atau kurang asli.
              </p>
              {spotlightChoices.length > 1 && (
                <div className="storyPills" role="group" aria-label="Contoh kandidat LOF">
                  {spotlightChoices.map((idx) => (
                    <button
                      type="button"
                      key={idx}
                      aria-pressed={idx === node}
                      onClick={() => select(idx)}
                    >
                      {clean(nodes[idx].id)}
                      <small>#{primary?.[idx]?.lof_rank}</small>
                    </button>
                  ))}
                </div>
              )}
              {evidence && (
                <p className="small">
                  Masuk {m.top} teratas LOF pada {card?.seed_hits.lof || 0} dari{" "}
                  {cfg.seeds.length} seed. Buka bukti kosakata untuk melihat
                  alasannya secara nyata.
                </p>
              )}
              <CTA to="anomaly" onClick={() => open()}>
                Tinjau bukti
              </CTA>
            </>
          )}
          {c === 7 && (
            <>
              <h1>
                Saatnya
                <br />
                <em>meneliti.</em>
              </h1>
              <p>
                Kamu bisa langsung memilih bahasa dari daerahmu, membandingkan
                daftar katanya, atau melihat perbandingan metode secara lengkap.
              </p>
              <div className="storyQuickLinks">
                <a href="#languages" onClick={() => open()}>
                  Cari bahasa daerahmu <ArrowRight size={14} />
                </a>
                <a href="#lexical" onClick={() => open()}>
                  Bandingkan dua bahasa <ArrowRight size={14} />
                </a>
                <a href="#gnn" onClick={() => open()}>
                  Ikuti proses GNN <ArrowRight size={14} />
                </a>
              </div>
              <CTA to="overview" onClick={() => open()}>
                Masuk ruang riset
              </CTA>
            </>
          )}
        </div>
        {peek != null && (
          <button
            className="peek"
            onClick={() => {
              open(peek);
              location.hash = "languages";
            }}
          >
            {clean(nodes[peek].name)} · {nodes[peek].gc} · {nodes[peek].coverage}/
            {m.counts.concepts} <ArrowUpRight size={16} />
          </button>
        )}
        <footer>
          <a
            href={"#discover/" + (c === 7 ? 1 : c + 2)}
            onClick={(e) => jump(e, c === 7 ? 0 : c + 1)}
            className="scroll"
          >
            <ArrowDown size={21} />
            <span>
              {c === 7 ? "Kembali ke awal" : "Gulir untuk menjelajahi"}
            </span>
          </a>
          <nav className="progress" aria-label="Bab">
            <b>0{c + 1}</b>
            {chapters.map((label, k) => (
              <a
                key={label}
                aria-label={label}
                title={label}
                href={"#discover/" + (k + 1)}
                aria-current={k === c ? "step" : undefined}
                onClick={(e) => jump(e, k)}
              >
                <i />
              </a>
            ))}
            <span>08</span>
          </nav>
        </footer>
      </div>
    </main>
  );
}
