import React, { useState, useMemo, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  Download,
  Languages as LanguagesIcon,
  Network,
  Search,
} from "lucide-react";
import { examples, nameOf } from "./reading";
import { TourLaunchButton, useDirector } from "./director.jsx";
import { useApp, useResource, Loading } from "./store";
import {
  Stat,
  Intro,
  Next,
  Bands,
  Models,
  Stage,
  Slider,
  Term,
  InsightBox,
} from "./ui";
import { Profile, Neighbors } from "./visual";
import { clean, fmt, matchVarieties, path } from "./science.mjs";
import { glossary, moduleMeta, benchmarkQuestions } from "./glossary.mjs";
import {
  overviewInsight,
  languageInsight,
  benchmarkInsight,
  methodInsight,
} from "./insights.mjs";

export function History({ history }) {
  const values = history.history,
    all = values.flatMap((x) => [x.train_pre_update, x.val_post_update]);
  const lo = Math.min(...all),
    hi = Math.max(...all),
    span = Math.max(1e-9, hi - lo);
  const point = (v, i) => [
    (i * 300) / Math.max(1, values.length - 1),
    105 - (94 * (v - lo)) / span,
  ];
  const selX = point(0, history.selected - 1)[0];
  const selY = point(values[history.selected - 1].val_post_update, 0)[1];
  return (
    <section className="history">
      <h3>Loss per epoch</h3>
      <svg
        viewBox="0 0 310 118"
        role="img"
        aria-label="Riwayat loss training dan validasi"
      >
        {[11, 58, 105].map((y) => (
          <path d={"M0 " + y + "H300"} stroke="#26374d" key={y} />
        ))}
        <line
          x1={selX}
          y1="8"
          x2={selX}
          y2="108"
          stroke="#60a5ff88"
          strokeDasharray="3 3"
        />
        {["train_pre_update", "val_post_update"].map((k, j) => (
          <polyline
            key={k}
            points={values.map((x, i) => point(x[k], i).join(",")).join(" ")}
            strokeWidth="2"
            fill="none"
            stroke={j ? "#d2e6ff" : "#237bff"}
          />
        ))}
        <circle
          cx={selX}
          cy={selY}
          r="4.2"
          fill="#fff"
          stroke="#146aff"
          strokeWidth="1.5"
        />
        <text x="298" y="10" textAnchor="end" fill="#89a1bf" fontSize="8">
          {fmt(hi, 3)}
        </text>
        <text x="298" y="102" textAnchor="end" fill="#89a1bf" fontSize="8">
          {fmt(lo, 3)}
        </text>
      </svg>
      <div className="row spread">
        <small>
          <em>Latih</em> / Validasi · epoch {history.selected}
        </small>
        <small>1 — {values.length} epoch</small>
      </div>
      <details>
        <summary>Rincian · epoch terpilih {history.selected}</summary>
        <p>
          Train sebelum pembaruan termasuk penalti. Validasi setelah pembaruan
          tanpa penalti.
        </p>
        {values.map((x) => (
          <Stat
            key={x.epoch}
            label={x.epoch}
            value={
              fmt(x.train_pre_update, 5) + " / " + fmt(x.val_post_update, 5)
            }
          />
        ))}
      </details>
    </section>
  );
}
function Languages() {
  const { core, guided, model, seed, i, pick, rows } = useApp();
  const { m, nodes, by } = core;
  const [q, set] = useState(""),
    [min, threshold] = useState(0),
    [order, sort] = useState("name");
  const result = useMemo(() => {
    const matched = matchVarieties(nodes, q).hits.filter(
      (n) => n.coverage >= min,
    );
    if (order !== "name") {
      return [...matched].sort((a, b) =>
        order === "coverage"
          ? b.coverage - a.coverage || a.id.localeCompare(b.id)
          : rows[a.index][order] - rows[b.index][order] || a.index - b.index,
      );
    }
    return q.trim()
      ? matched
      : [...matched].sort((a, b) => a.name.localeCompare(b.name));
  }, [nodes, q, min, order, rows]);
  const langIns = useMemo(
    () => languageInsight(core, rows, i, model, seed, guided),
    [core, rows, i, model, seed, guided],
  );
  const tagText = (n) =>
    order === "lof_rank"
      ? "L" + rows[n.index].lof_rank
      : order === "iforest_rank"
        ? "IF" + rows[n.index].iforest_rank
        : "#" + rows[n.index].cluster;
  return (
    <main className="instrument languages">
      <div className="sheet">
        <Intro
          title={
            guided
              ? moduleMeta.languages.guidedTitle
              : moduleMeta.languages.researchTitle
          }
        >
          {guided
            ? "Ketik nama bahasa atau kode pengenalnya. Angka setelah tanda # menunjukkan kelompok. Daftar ini hanya mencakup ragam dalam sampel ASJP versi 21."
            : "Temukan varietas berdasarkan nama atau Glottocode. Sampel terdiri atas 445 varietas Austronesia dalam jendela geografis eksperimen."}
        </Intro>
        <input
          aria-label="Cari varietas"
          type="search"
          value={q}
          placeholder="Contoh · Aceh, Minangkabau, atau achi1257"
          onChange={(e) => set(e.target.value)}
        />
        <div className="models">
          <Slider
            name="Cakupan minimum"
            min={0}
            max={m.counts.concepts}
            step={1}
            value={min}
            set={threshold}
          />
          <label>
            Urutkan
            <select value={order} onChange={(e) => sort(e.target.value)}>
              <option value="name">Nama</option>
              <option value="coverage">Kelengkapan kata</option>
              <option value="lof_rank">Peringkat LOF</option>
              <option value="iforest_rank">Peringkat IF</option>
              <option value="cluster">Klaster</option>
            </select>
          </label>
        </div>
        <small>{result.length} hasil</small>
        <div className="languageList">
          {result.map((n) => (
            <button
              key={n.id}
              className={"lang " + (i === n.index ? "chosen" : "")}
              onClick={() => {
                pick(n.index);
                if (innerWidth < 900)
                  document
                    .querySelector(".inspector")
                    .scrollIntoView({ block: "start" });
              }}
            >
              <b>{clean(n.id)}</b>
              <small>{n.gc}</small>
              <span>
                {n.coverage}/{m.counts.concepts}
              </span>
              <small>{tagText(n)}</small>
            </button>
          ))}
          {!result.length && (
            <div className="emptyState">
              <p>
                Tidak ada varietas yang cocok dengan pencarianmu. Coba nama lain
                atau Glottocode.
              </p>
              <button
                type="button"
                className="link"
                onClick={() => {
                  set("");
                  threshold(0);
                }}
              >
                Atur ulang pencarian
              </button>
            </div>
          )}
        </div>
      </div>
      <aside className="inspector">
        <InsightBox insight={langIns} compact />
        <Models />
        <Profile />
        <Next href="graph">Temukan di graf</Next>
        <Next href="atlas">Tampilkan di peta</Next>
        <Next href="lexical">Bandingkan kosakata</Next>
        <Next href="anomaly">Lihat pola tidak biasa</Next>
        <Neighbors list={by[i]} />
      </aside>
    </main>
  );
}
const measures = {
  auc: "AUC",
  ap: "Average Precision",
  silhouette: "Silhouette",
  nmi: "NMI d3",
  ari: "ARI d3",
  db: "Davies–Bouldin",
  ch: "Calinski–Harabasz",
  pair: "ARI antar-seed",
  lof_j5: "Jaccard LOF",
  iforest_j5: "Jaccard IF",
};
const chartKey = {
  auc: "AUC menunjukkan seberapa sering komputer memberi nilai lebih tinggi pada pasangan yang terhubung daripada pasangan yang tidak terhubung. Nilai 0,5 setara tebakan acak, dan 1 berarti urutannya selalu tepat.",
  ap: "Average Precision merangkum seberapa sering tebakan di bagian atas daftar benar saat kita menelusuri pasangan yang terhubung. Makin dekat ke 1, makin baik.",
  silhouette:
    "Angka mendekati 1 menunjukkan kelompok yang terpisah jelas. Angka mendekati 0 menunjukkan kelompok yang saling berdekatan.",
  nmi: "NMI menunjukkan seberapa banyak informasi yang sama antara pengelompokan komputer dan rujukan. Makin dekat ke 1, makin selaras.",
  ari: "ARI membandingkan siapa yang masuk kelompok yang sama dengan pengelompokan rujukan. Nilai 1 berarti cocok sempurna dan 0 setara kecocokan acak.",
  db: "Ukuran ini membandingkan lebar kelompok dengan jarak antar kelompok. Di sini batang yang lebih pendek lebih baik.",
  ch: "Angka lebih besar berarti jarak antar kelompok lebih besar dibandingkan sebaran di dalamnya.",
  pair: "ARI di sini membandingkan hasil antarulangan. Makin dekat ke 1, makin konsisten anggotanya.",
  lof_j5:
    "Jaccard membandingkan daftar pola menonjol antarulangan. Nilai 1 berarti daftar anggotanya sama dan 0 berarti tidak ada yang sama.",
};
function Chart({ metric, seed }) {
  const {
    guided,
    metrics,
    core: { m },
  } = useApp();
  const link = ["auc", "ap"].includes(metric),
    stability = ["pair", "lof_j5", "iforest_j5"].includes(metric);
  let data = m.models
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
            ? row[metric + "_mean"]
            : trial?.[metric],
        sd: !stability && seed === "mean" ? row[metric + "_std"] : null,
      };
    })
    .filter((t) => t.v != null)
    .sort((a, b) => (metric === "db" ? a.v - b.v : b.v - a.v));
  const max = Math.max(1, ...data.map((x) => x.v));
  return (
    <figure className="chart" key={metric + seed}>
      <figcaption className="spread row">
        <b>{measures[metric]}</b>
        <small>
          {stability
            ? "Rerata pasangan seed"
            : seed === "mean"
              ? "Rerata ± SD sampel"
              : "Seed " + seed}
        </small>
      </figcaption>
      {data.map(({ model, v, sd }, j) => {
        const pct = (v / max) * 100;
        const loPct = sd != null ? Math.max(0, ((v - sd) / max) * 100) : null;
        const hiPct = sd != null ? Math.min(100, ((v + sd) / max) * 100) : null;
        return (
          <div className={"barline " + (j === 0 ? "best" : "")} key={model}>
            <span>{model}</span>
            <div className="barTrack">
              <i style={{ width: pct + "%", "--at": j }} />
              {sd != null && sd > 0 && (
                <span
                  className="errBar"
                  aria-hidden="true"
                  style={{
                    left: loPct + "%",
                    width: Math.max(0.6, hiPct - loPct) + "%",
                  }}
                />
              )}
            </div>
            <b>
              {fmt(v, 4)}
              {sd != null && <small> ± {fmt(sd, 4)}</small>}
            </b>
          </div>
        );
      })}
      {guided && (
        <p>
          {chartKey[metric] || chartKey.lof_j5}{" "}
          {!stability &&
            seed === "mean" &&
            "Tanda ± menunjukkan seberapa besar hasil biasanya berbeda dari rata-rata."}
        </p>
      )}
      <p className="small">
        {stability
          ? "Hanya model berulang. Jaccard memakai " +
            m.top +
            " kandidat teratas."
          : link
            ? "Uji rekonstruksi dengan jumlah edge dan non-edge seimbang."
            : "Hanya partisi yang tersedia untuk pilihan ini. " +
              (metric === "db"
                ? "Lebih rendah lebih baik."
                : "Silhouette bergantung pada ruang representasi.")}
      </p>
    </figure>
  );
}
function Benchmark() {
  const { metrics, core, guided } = useApp();
  const dir = useDirector();
  const { cfg, m } = core;
  const [metric, set] = useState("auc"),
    [s, change] = useState("mean"),
    [history, h] = useState(0);
  useEffect(() => {
    const cmd = dir?.cueCommand;
    if (cmd?.benchMetric) set(cmd.benchMetric);
  }, [dir?.cueCommand?.seq]);
  const neural = useResource("neural-" + history);
  const stable = ["pair", "lof_j5", "iforest_j5"].includes(metric),
    held = metrics.held;
  const r = metrics.link.find((r) => r.variant === "main");
  const benchIns = useMemo(
    () => benchmarkInsight(core, metrics, metric, stable ? "mean" : s, guided),
    [core, metrics, metric, stable, s, guided],
  );
  const labels = {
    subset: "Konsep 32",
    omit: "Penghapusan acak",
    alt_k: "k alternatif",
    ldn: "LDN",
    two_layers: "Dua lapisan",
    main: "Kontrol",
  };
  return (
    <main className="sheet">
      <Intro
        title={
          guided
            ? moduleMeta.benchmark.guidedTitle
            : moduleMeta.benchmark.researchTitle
        }
      >
        {guided
          ? "Pilih pertanyaan di bawah untuk melihat metode mana yang memimpin pada ukuran tertentu. Metode yang unggul di satu ukuran belum tentu unggul di ukuran lainnya."
          : "Bandingkan hasil per metrik. Model yang paling baik memulihkan edge belum tentu menghasilkan klaster paling stabil."}
      </Intro>
      <div
        className="questionRow"
        role="group"
        aria-label="Pertanyaan perbandingan metode"
      >
        {benchmarkQuestions.map((item) => (
          <button
            type="button"
            key={item.id}
            data-tour={"bench-q-" + item.id}
            aria-pressed={metric === item.metric}
            onClick={() => set(item.metric)}
          >
            {guided ? item.question : item.label}
          </button>
        ))}
      </div>
      <InsightBox insight={benchIns} />
      <div className="models">
        <label>
          Metrik
          <select value={metric} onChange={(e) => set(e.target.value)}>
            {Object.entries(measures).map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {!stable && (
          <label>
            Pengulangan
            <select value={s} onChange={(e) => change(e.target.value)}>
              <option value="mean">Rerata</option>
              {cfg.seeds.map((v) => (
                <option value={v} key={v}>
                  Seed {v}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="columns">
        <Chart metric={metric} seed={s} />
        <section>
          <h2>Protokol uji</h2>
          <p>
            {cfg.seeds.length} split, masing-masing {r.n_positive} edge dan{" "}
            {r.n_negative} non-edge valid untuk uji. Model evaluasi hanya
            melihat graf latih. Skor AUC dan AP mengukur rekonstruksi graf
            turunan.
          </p>
          <p>
            Ward memakai {m.counts.nodes} varietas. NMI dan ARI eksternal d3
            memakai {metrics.clustering[0].d3_n} varietas setelah prediksi
            dibekukan. UPGMA dan kontrol deterministik hanya memiliki satu
            partisi penuh.
          </p>
          <Next href="method">Baca metode dan batasan</Next>
        </section>
      </div>
      <div className="columns">
        <section>
          <h2>Uji perubahan konfigurasi</h2>
          <p>
            Relatif terhadap GraphSAGE seed 0. Satu uji tiap perubahan. Jaccard
            memakai {m.top} teratas.
          </p>
          <div className="wordrow probeRow muted">
            <span>Perubahan</span>
            <span>ARI</span>
            <span>ρ LOF</span>
            <span>J LOF</span>
            <span>J IF</span>
          </div>
          {metrics.comparisons
            .filter((r) => r.model === "probe")
            .map((r) => (
              <div className="wordrow probeRow" key={r.b}>
                <span>
                  {r.b.startsWith("main")
                    ? r.b.split("-")[1]
                    : labels[r.b.split("-")[0]]}
                </span>
                <span>{fmt(r.ari)}</span>
                <span>{fmt(r.lof_rho)}</span>
                <span>{fmt(r.lof_j5)}</span>
                <span>{fmt(r.iforest_j5)}</span>
              </div>
            ))}
        </section>
        <section>
          <h2>Generalisasi leksikal</h2>
          <p>
            Setiap konsep kelima disisihkan. Pada {fmt(held.n_pairs, 0)}{" "}
            pasangan dari {held.n_nodes} varietas, korelasi Spearman terhadap
            LDND delapan konsep yang disisihkan lebih rendah untuk GraphSAGE.
          </p>
          <Stat
            label="GraphSAGE · jarak kosinus"
            value={fmt(held.sage_rho, 4)}
          />
          <Stat label="LDND langsung" value={fmt(held.ldnd_rho, 4)} />
          <p>
            Cohort dan seleksi topologi sudah menggunakan seluruh konsep. Hasil
            ini eksploratif dan pasangan tidak independen.
          </p>
        </section>
      </div>
      <div className="columns">
        <section>
          <h2>Pelatihan GraphSAGE</h2>
          <Bands
            value={history}
            set={h}
            items={cfg.seeds.map((v) => [v, "Seed " + v])}
          />
          {neural && <History history={neural.history.train} />}
        </section>
        <section>
          <h2>Stabilitas peringkat</h2>
          <p>
            Spearman rata-rata antar-seed. Variasi seed detektor IF dan
            embedding belum dipisahkan.
          </p>
          {metrics.stability.map((r) => (
            <Stat
              key={r.model}
              label={r.model + " · LOF / IF"}
              value={fmt(r.lof_rho) + " / " + fmt(r.iforest_rho)}
            />
          ))}
        </section>
      </div>
    </main>
  );
}
function ReadingOverview() {
  const {
    core: { m, nodes, edges, by },
    i,
    compare,
  } = useApp();
  const forms = useResource("forms");
  const peer = by[i][0]?.to;
  const shared = useMemo(
    () => examples(forms?.grid, i, peer),
    [forms, i, peer],
  );
  const word = shared[0];
  const name = nameOf(nodes[i]);
  const neighbor = peer == null ? null : nameOf(nodes[peer]);
  return (
    <>
      <div className="overviewSpread">
        <Stage
          scene={{
            key: "opening-map",
            opening: true,
            i,
            geo: true,
            hideEdges: false,
          }}
        />
        <section className="openingCopy">
          <div className="openingLabel">
            <Compass size={18} /> Jelajah Nusantara
          </div>
          <h1>
            Seberapa mirip
            <br />
            <em>bahasa kita?</em>
          </h1>
          <p>
            Bagaimana orang menyebut “air” atau “mata” di daerah lain? Pilih
            titik di peta untuk melihat contoh kata dari dua ragam bahasa.
          </p>
          <div className="openingActions">
            <TourLaunchButton variant="hero" />
            <a className="outline" href="#graph">
              Jelajahi jaringan <ArrowRight size={19} />
            </a>
            <a className="outline" href="#languages">
              <Search size={18} /> Cari bahasa
            </a>
          </div>
        </section>
        <div className="mapCaption">
          <span>Titik terpilih</span>
          <b>{name}</b>
        </div>
      </div>
      <dl className="mapFacts">
        <div>
          <dt>
            <LanguagesIcon />
            {fmt(nodes.length, 0)} ragam bahasa
          </dt>
          <dd>Satu titik menandai lokasi pencatatan satu ragam bahasa.</dd>
        </div>
        <div>
          <dt>
            <BookOpen />
            {m.counts.concepts} arti kata
          </dt>
          <dd>
            Kita membandingkan sebutan untuk arti yang sama di dua tempat.
          </dd>
        </div>
        <div>
          <dt>
            <Network />
            {fmt(edges.length, 0)} hubungan
          </dt>
          <dd>
            Garis menghubungkan ragam dengan kosakata yang mirip dalam sampel
            ini.
          </dd>
        </div>
      </dl>
      <section className="wordPreview" aria-live="polite">
        {word ? (
          <>
            <div>
              <h2>Bagaimana menyebut “{word.term}”?</h2>
              <p>
                Dari {m.counts.concepts} arti, {shared.length} tercatat di kedua
                daftar. Ini salah satu contoh yang paling mirip.
              </p>
            </div>
            <div className="wordPair">
              <div>
                {name}
                <b>{word.left}</b>
              </div>
              <div>
                {neighbor}
                <b>{word.right}</b>
              </div>
            </div>
            <button
              className="outline"
              onClick={() => compare(i, peer, word.index)}
            >
              Bandingkan kata <ArrowRight size={18} />
            </button>
            <small>
              Huruf di sini mewakili bunyi dalam sistem ASJP. Huruf besar dan
              kecil bisa melambangkan bunyi yang berbeda.
            </small>
          </>
        ) : (
          <p>
            {forms
              ? "Belum ada contoh bersama untuk pilihan ini. Pilih titik lain di peta."
              : "Memuat contoh kata…"}
          </p>
        )}
      </section>
    </>
  );
}

function Overview() {
  const { core, guided, metrics, i } = useApp();
  const { m, nodes, edges } = core;
  const win = (k) =>
    metrics.benchmark
      .filter((r) => r[k] != null)
      .sort((a, b) => b[k] - a[k])[0];
  const sage = metrics.benchmark.find((r) => r.model === "GraphSAGE");
  const ovInsight = useMemo(
    () => overviewInsight(core, metrics, guided),
    [core, metrics, guided],
  );
  return (
    <main className="sheet overview">
      {guided ? (
        <ReadingOverview />
      ) : (
        <div className="columns overviewHero">
          <section>
            <small className="mono">
              {m.experiment_id} · {m.status}
            </small>
            <h1>
              Jaringan bahasa <em>Nusantara.</em>
            </h1>
            <p>
              {nodes.length} varietas Austronesia, {m.counts.concepts} konsep
              ASJP dan {fmt(edges.length, 0)} hubungan berdasarkan kemiripan
              kosakata.
            </p>
            <div className="overviewKpis">
              <Stat label="Varietas" value={fmt(nodes.length, 0)} />
              <Stat label="Edge kNN" value={fmt(edges.length, 0)} />
              <Stat label="GraphSAGE AUC" value={fmt(sage.auc_mean, 4)} />
              <Stat
                label={win("auc_mean").model + " AUC"}
                value={fmt(win("auc_mean").auc_mean, 4)}
              />
            </div>
            <a className="primary" href="#graph">
              Telusuri graf <ArrowUpRight size={18} />
            </a>
          </section>
          <Stage scene={{ key: "overview", i, geo: true, hideEdges: false }} />
        </div>
      )}
      <InsightBox insight={ovInsight} />
      <div className="columns">
        <section>
          <h2>Apakah belajar dari tetangga membantu?</h2>
          {guided ? (
            <p>
              Sebagian garis sengaja disembunyikan. Komputer lalu mencoba
              menemukan kembali pasangan yang terhubung. GraphSAGE mendapat
              nilai AUC {fmt(sage.auc_mean, 4)}. Lihat batang di bawah untuk
              membandingkan hasilnya.
            </p>
          ) : (
            <p>
              GraphSAGE mencapai <Term id="auc">AUC</Term>{" "}
              {fmt(sage.auc_mean, 4)} — lebih tinggi daripada model tanpa pesan
              tetangga (FeatureOnly). Namun {win("auc_mean").model} unggul untuk
              rekonstruksi edge, dan {win("ari_mean").model} unggul untuk{" "}
              <Term id="ari">ARI</Term> eksternal. Keduanya penting sebagai
              pembanding jujur.
            </p>
          )}
          <Chart metric="auc" seed="mean" />
        </section>
        <section>
          <h2>Mulai eksplorasi</h2>
          <Next href="languages">Cari bahasa dari daerah Anda</Next>
          <Next href="lexical">Bandingkan dua daftar kata</Next>
          <Next href="gnn">Ikuti pesan GraphSAGE</Next>
          <Next href="anomaly">Periksa kandidat pencilan</Next>
          <Next href="benchmark">Bandingkan kinerja metode</Next>
          <h3>Apa yang belum bisa disimpulkan?</h3>
          <p>
            Graf dan klaster menunjukkan kemiripan kosakata di daftar kata ASJP.
            Klaim silsilah, kontak sejarah, atau peminjaman bahasa tetap butuh
            kajian linguistik terpisah.
          </p>
        </section>
      </div>
    </main>
  );
}
function Method() {
  const { core, guided } = useApp();
  const { m, cfg } = core;
  const { asjp, glottolog, historical_id } = m.provenance,
    choice = m.selection.choice;
  const metIns = useMemo(() => methodInsight(core, guided), [core, guided]);
  const topics = [
    [
      "01 · Pertanyaan penelitian",
      "Seberapa besar manfaat tambahan agregasi terlatih dibanding fitur leksikal dan agregasi tetap? Seberapa konsisten partisi dan peringkat pencilan ketika seed, graf, jarak dan konsep berubah?",
    ],
    [
      "02 · Data dan seleksi",
      "Keturunan aust1307 dalam kotak lintang " +
        cfg.bbox.slice(0, 2).join(" hingga ") +
        "° dan bujur " +
        cfg.bbox.slice(2).join(" hingga ") +
        "°. Entri PROTO dan bertanda punah dikeluarkan. Minimum " +
        cfg.min_concepts +
        " konsep, satu daftar terlengkap per Glottocode. Seri dipecahkan dengan ID ASJP. Titik mewakili lokasi sumber, bukan batas administrasi atau wilayah penutur.",
    ],
    [
      "03 · Preprocessing dan LDND",
      "Pemetaan eksplisit Parameter_ID ke Concepticon. ASJPcode peka kapitalisasi, termasuk na dan Nan. Modifier melekat pada posisi sebelumnya, ~ dan $ mengikat dua dan tiga komponen. Spasi diabaikan setelah tokenisasi. Maksimum " +
        cfg.max_synonyms +
        " sinonim unik menurut urutan sumber, tanpa Loan=true. Tiap jarak token ialah edit Levenshtein dibagi panjang terpanjang. Ambil rerata produk Kartesius sinonim. LDN merata-ratakan konsep yang sama. LDND membagi LDN dengan rerata seluruh pasangan konsep berbeda yang terurut dalam irisan. Perlu ≥ " +
        cfg.min_shared +
        " konsep bersama dan penyebut positif berhingga. Nilai dapat melebihi satu.",
    ],
    [
      "04 · Graf kNN berbobot",
      "Dari " +
        cfg.graph_k.join(", ") +
        ", union dan mutual diuji dengan dan tanpa penghubung komponen. Di antara graf terhubung alami berderajat minimum 5 dan densitas ≤ 0,06, pilih Jaccard edge tertinggi terhadap penghapusan setiap konsep kelima. Hasil " +
        choice.mode +
        " k=" +
        choice.k +
        ", Jaccard " +
        fmt(choice.stability, 4) +
        ". Bobot Gaussian exp(−(d/σ)²), σ = " +
        fmt(choice.sigma, 5) +
        " dari median jarak tetangga ke-k. Graf interaktif tidak melatih ulang model.",
    ],
    [
      "05 · GraphSAGE dan pembanding",
      "Unigram dan bigram token per konsep, normalisasi per bentuk dan per varietas, lalu SVD " +
        cfg.svd +
        " dimensi. GraphSAGE Mean memakai transformasi diri dan tetangga, tanh dan L2 ke " +
        cfg.dim +
        " dimensi. Tujuan BCE dengan logit " +
        cfg.neural.temperature +
        " kali hasil kali dalam, negatif 1:1. Pemilihan epoch memakai loss validasi. Tidak ada label, koordinat atau ID sebagai fitur prediktif. Pembanding mencakup Node2Vec, GraRep, SDNE, FeatureOnly, FixedMean, Lexical, UPGMA, Common Neighbors dan Adamic-Adar.",
    ],
    [
      "06 · Klaster dan pencilan",
      "Ward memaksimalkan silhouette pada vektor penuh ternormalisasi. Batas awal K " +
        cfg.ward.join("–") +
        " diperluas jika tercapai. Lexical masih di batas atas. UPGMA memakai LDND teramati. LOF memakai " +
        cfg.lof +
        " tetangga dan Isolation Forest " +
        cfg.trees +
        " pohon. Skor kontinu masing-masing diurutkan terpisah. Ambang " +
        fmt(cfg.top_fraction * 100, 0) +
        "% merupakan prioritas telaah. Margin leave-one-out Glottolog adalah analisis referensi terpisah.",
    ],
    [
      "07 · Evaluasi dan keterbatasan",
      "Pisahkan edge latih, validasi dan uji dengan spanning tree dipertahankan. Hanya pasangan valid digunakan. Pemilihan topologi serta fitur berasal dari cohort yang sama. Pengujian ini transduktif. NMI dan ARI eksternal memakai jalur lebih dalam dari d3 dengan grup minimal lima anggota setelah prediksi dibekukan. Ketidaklengkapan data, pilihan sinonim dan seed memengaruhi hasil. " +
        m.limitations.join(" "),
    ],
    [
      "08 · Cara membaca visual",
      "Globe memakai koordinat ASJP. Tata letak 3D graf memakai spring layout seed 42. Fokus lokal menata tetangga melingkar agar aliran pesan terbaca. PCA dihitung per embedding setelah pengurangan rerata dengan orientasi sumbu deterministik. Interpolasi hanya memindahkan titik antartampilan. ID klaster dan sumbu PCA spesifik untuk tiap run.",
    ],
    [
      "09 · Atribusi dan arsip",
      "Baseline " +
        historical_id +
        " karya Devika tetap terpisah. Newick historis belum dikonfirmasi. " +
        glottolog.citation +
        " dipakai sebagai kandidat rekonstruksi. Pengolahan LinguaGraph meliputi seleksi, tokenisasi, pemodelan, proyeksi dan visualisasi. Arsip penelitian lokal ini belum dipublikasikan. Status indeks dan kuartil belum diverifikasi.",
    ],
  ];
  const [allOpen, setAllOpen] = useState(false);
  const topicsBox = React.useRef(null);
  function toggleAll() {
    const next = !allOpen;
    setAllOpen(next);
    topicsBox.current?.querySelectorAll("details").forEach((el, k) => {
      el.open = next || k === 0;
    });
  }
  return (
    <main className="sheet method">
      <div className="row spread methodHead">
        <Intro
          title={
            guided
              ? moduleMeta.method.guidedTitle
              : moduleMeta.method.researchTitle
          }
        >
          Data percobaan {m.experiment_id} · skema v{m.schema_version} ·{" "}
          {m.status}
        </Intro>
        <button type="button" className="outline" onClick={toggleAll}>
          {allOpen ? "Tutup semua" : "Buka semua"}
        </button>
      </div>
      <InsightBox insight={metIns} />
      <div className="columns">
        <section ref={topicsBox}>
          {topics.map(([title, content], k) => (
            <details key={title} open={!k}>
              <summary>{title}</summary>
              <p>{content}</p>
            </details>
          ))}
          <div className="glossarySection">
            <h3>Glosarium istilah utama</h3>
            <div className="glossaryGrid">
              {Object.values(glossary).map((g) => (
                <div className="glossItem" key={g.term}>
                  <strong>{g.term}</strong>
                  <p>{g.short}</p>
                  {!guided && <small>{g.detail}</small>}
                </div>
              ))}
            </div>
          </div>
        </section>
        <section>
          <h2>Sumber & atribusi</h2>
          <p>
            {asjp.editors} · <a href={asjp.url}>ASJP {asjp.version}</a> ·{" "}
            <a href={"https://doi.org/" + asjp.doi}>{asjp.doi}</a>
          </p>
          <p>
            <a href={glottolog.url}>{glottolog.citation}</a> ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>{" "}
            untuk kedua sumber.
          </p>
          <p>
            Relief dan garis pantai dari{" "}
            <a href="https://www.naturalearthdata.com/about/terms-of-use/">
              Natural Earth
            </a>{" "}
            (domain publik). Tekstur diolah untuk visualisasi.
          </p>
          <h3>Referensi utama</h3>
          {[
            [
              "Nasution & Murakami · Klaster bahasa Indonesia",
              "https://repository.uir.ac.id/21150/1/J8.pdf",
            ],
            [
              "Wichmann dkk. · Jarak linguistik",
              "https://doi.org/10.1016/j.physa.2010.05.011",
            ],
            ["ASJPcode · Konvensi transkripsi", "https://asjp.clld.org/help"],
            ["Hamilton dkk. · GraphSAGE", "https://arxiv.org/abs/1706.02216"],
            ["Breunig dkk. · LOF", "https://doi.org/10.1145/335191.335388"],
            [
              "Liu dkk. · Isolation Forest",
              "https://doi.org/10.1109/ICDM.2008.17",
            ],
          ].map(([t, url]) => (
            <a className="next" key={url} href={url}>
              {t}
              <ArrowUpRight size={15} />
            </a>
          ))}
          <h3>Unduh artefak JSON</h3>
          {[
            "manifest",
            "schema",
            "config",
            "metrics",
            "nodes",
            "edges",
            "pairs",
            "predictions",
            "forms",
            "evidence",
            "catalog",
          ].map((k) => (
            <a className="next mono" key={k} download href={path + k + ".json"}>
              {k}.json
              <Download size={15} />
            </a>
          ))}
        </section>
      </div>
    </main>
  );
}
export default function Reports() {
  const { page } = useApp();
  return page === "overview" ? (
    <Overview />
  ) : page === "method" ? (
    <Method />
  ) : page === "languages" ? (
    <Languages />
  ) : (
    <Benchmark />
  );
}
