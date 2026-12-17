import React, { useState } from "react";
import { ArrowUpRight, Download } from "lucide-react";
import { useApp, useResource, Loading } from "./store";
import { Stat, Intro, Next, Bands, Models, Stage, Slider } from "./ui";
import { Profile, Neighbors } from "./visual";
import { clean, fmt, runName, unique, path } from "./science.mjs";
import { findLanguages } from "./data.mjs";

export function History({ history }) {
  const values = history.history,
    all = values.flatMap((x) => [x.train_pre_update, x.val_post_update]);
  const lo = Math.min(...all),
    hi = Math.max(...all);
  const point = (v, i) => [
    (i * 300) / (values.length - 1),
    105 - (94 * (v - lo)) / (hi - lo),
  ];
  return (
    <section className="history">
      <h3>Loss per epoch</h3>
      <svg
        viewBox="0 0 310 114"
        role="img"
        aria-label="Riwayat loss training dan validasi"
      >
        {[11, 58, 105].map((y) => (
          <path d={"M0 " + y + "H300"} stroke="#26374d" key={y} />
        ))}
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
          cx={point(0, history.selected - 1)[0]}
          cy={point(values[history.selected - 1].val_post_update, 0)[1]}
          r="4"
          fill="#fff"
        />
      </svg>
      <div className="row spread">
        <small>
          <em>Latih</em> / Validasi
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
  const {
    core: { m, nodes, by },
    i,
    pick,
    rows,
  } = useApp();
  const [q, set] = useState(""),
    [min, threshold] = useState(0),
    [order, sort] = useState("name");
  const result = findLanguages(nodes, q.replaceAll(" ", "_")).filter(
    (n) => n.coverage >= min,
  );
  if (order !== "name")
    result.sort((a, b) =>
      order === "coverage"
        ? b.coverage - a.coverage
        : rows[a.index][order] - rows[b.index][order],
    );
  return (
    <main className="instrument languages">
      <div className="sheet">
        <Intro title="Penjelajah varietas">
          Temukan varietas berdasarkan nama atau Glottocode.
        </Intro>
        <input
          aria-label="Cari varietas"
          type="search"
          value={q}
          placeholder="Contoh · Aceh atau achi1257"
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
              <option value="coverage">Cakupan</option>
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
              <small>#{rows[n.index].cluster}</small>
            </button>
          ))}
          {!result.length && (
            <p>
              Tidak ada varietas yang cocok. Ubah kata pencarian atau cakupan.
            </p>
          )}
        </div>
      </div>
      <aside className="inspector">
        <Models />
        <Profile />
        <Next href="graph">Temukan di graf</Next>
        <Next href="atlas">Tampilkan di atlas</Next>
        <Next href="lexical">Bandingkan kosakata</Next>
        <Next href="anomaly">Lihat pencilan</Next>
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
function Chart({ metric, seed }) {
  const {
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
      {data.map(({ model, v, sd }, j) => (
        <div className={"barline " + (j === 0 ? "best" : "")} key={model}>
          <span>{model}</span>
          <div>
            <i style={{ width: (v / max) * 100 + "%", "--at": j }} />
          </div>
          <b>
            {fmt(v, 4)}
            {sd != null && <small> ± {fmt(sd, 4)}</small>}
          </b>
        </div>
      ))}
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
  const {
    metrics,
    core: { cfg, m },
    seed,
  } = useApp();
  const [metric, set] = useState("auc"),
    [s, change] = useState("mean"),
    [history, h] = useState(0);
  const neural = useResource("neural-" + history);
  const stable = ["pair", "lof_j5", "iforest_j5"].includes(metric),
    held = metrics.held;
  const r = metrics.link.find((r) => r.variant === "main");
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
      <Intro title="Benchmark ilmiah">
        Bandingkan hasil per metrik. Model yang paling baik memulihkan edge
        belum tentu menghasilkan klaster paling stabil.
      </Intro>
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
          <div className="wordrow muted">
            <span>Perubahan</span>
            <span>ARI</span>
            <span>J LOF</span>
            <span>J IF</span>
          </div>
          {metrics.comparisons
            .filter((r) => r.model === "probe")
            .map((r) => (
              <div className="wordrow" key={r.b}>
                <span>
                  {r.b.startsWith("main")
                    ? r.b.split("-")[1]
                    : labels[r.b.split("-")[0]]}
                </span>
                <span>{fmt(r.ari)}</span>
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
function Overview() {
  const {
    core: { m, nodes, edges },
    metrics,
    i,
  } = useApp();
  const win = (k) =>
    metrics.benchmark
      .filter((r) => r[k] != null)
      .sort((a, b) => b[k] - a[k])[0];
  const sage = metrics.benchmark.find((r) => r.model === "GraphSAGE");
  return (
    <main className="sheet overview">
      <div className="columns overviewHero">
        <section>
          <small className="mono">
            {m.experiment_id} · {m.status}
          </small>
          <h1>
            Jaringan bahasa <em>Nusantara.</em>
          </h1>
          <p>
            {nodes.length} varietas Austronesia, {m.counts.concepts} konsep ASJP
            dan {fmt(edges.length, 0)} hubungan berdasarkan kemiripan kosakata.
          </p>
          <a className="primary" href="#graph">
            Telusuri graf <ArrowUpRight size={18} />
          </a>
        </section>
        <Stage scene={{ key: "overview", i, geo: true, hideEdges: false }} />
      </div>
      <div className="columns">
        <section>
          <h2>Apakah belajar dari tetangga membantu?</h2>
          <p>
            GraphSAGE mencapai AUC {fmt(sage.auc_mean, 4)}.{" "}
            {win("auc_mean").model} unggul untuk rekonstruksi edge.{" "}
            {win("ari_mean").model} unggul untuk ARI eksternal. Keduanya memberi
            konteks bagi hasil GraphSAGE.
          </p>
          <Chart metric="auc" seed="mean" />
        </section>
        <section>
          <h2>Mulai eksplorasi</h2>
          <Next href="languages">Cari varietas</Next>
          <Next href="lexical">Bandingkan dua daftar kata</Next>
          <Next href="gnn">Ikuti pesan GraphSAGE</Next>
          <Next href="anomaly">Periksa kandidat pencilan</Next>
          <Next href="benchmark">Bandingkan kinerja model</Next>
          <h3>Batas interpretasi</h3>
          <p>
            Graf menunjukkan kemiripan kosakata. Klaim kekerabatan, kontak, atau
            peminjaman memerlukan bukti linguistik tambahan.
          </p>
        </section>
      </div>
    </main>
  );
}
function Method() {
  const {
    core: { m, cfg, catalog },
    metrics,
  } = useApp();
  const { asjp, glottolog, historical_id } = m.provenance,
    choice = m.selection.choice;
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
  return (
    <main className="sheet method">
      <Intro title="Metodologi & data">
        Panduan membaca riset {m.experiment_id} · skema v{m.schema_version} ·{" "}
        {m.status}
      </Intro>
      <div className="columns">
        <section>
          {topics.map(([title, content], k) => (
            <details key={title} open={!k}>
              <summary>{title}</summary>
              <p>{content}</p>
            </details>
          ))}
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
