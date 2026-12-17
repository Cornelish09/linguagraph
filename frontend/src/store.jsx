import React, { createContext, useContext, useState, useEffect } from "react";
import {
  ID,
  path,
  validate,
  assert,
  neighborhood,
  pairIndex,
} from "./science.mjs";
export const Context = createContext(null);
export const useApp = () => useContext(Context);
const cache = new Map();
let catalog, core;
async function load(key) {
  const file = key + ".json";
  const response = await fetch(path + file);
  if (!response.ok) throw Error(file + " · HTTP " + response.status);
  const bytes = await response.arrayBuffer();
  if (key !== "catalog") {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    assert(
      Array.from(new Uint8Array(digest), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("") === catalog.files[file],
      file,
    );
  }
  const obj = JSON.parse(new TextDecoder().decode(bytes));
  if (!core) return obj;
  const { nodes, edges, m } = core,
    n = nodes.length;
  if (key === "pairs") {
    assert(
      obj.distance.length === (n * (n - 1)) / 2 &&
        obj.shared.length === obj.distance.length &&
        obj.distance.filter((x) => x !== null).length === m.counts.valid_pairs,
      "matriks",
    );
    for (const e of edges)
      assert(
        Math.abs(obj.distance[pairIndex(e.source, e.target, n)] - e.distance) <
          1e-10,
        "LDND",
      );
  }
  if (key === "forms")
    assert(
      obj.mapping.length === m.counts.concepts &&
        obj.grid.length === n &&
        obj.grid.every(
          (r, i) =>
            r.length === obj.mapping.length &&
            r.filter((c) => c.length).length === nodes[i].coverage &&
            r.every((c) => c.every((w) => w.id && w.form && w.tokens.length)),
        ),
      "bentuk",
    );
  if (key === "evidence")
    assert(
      obj.every(
        (c) =>
          nodes[c.index].id === c.id &&
          c.comparisons.every(
            (x) =>
              c.neighbors.includes(x.index) &&
              x.comparison.length === m.counts.concepts,
          ),
      ),
      "bukti",
    );
  if (catalog.runs[key])
    assert(
      obj.source === catalog.runs[key].source &&
        obj.points.length === n &&
        obj.points.every((p) => p.length === 3 && p.every(Number.isFinite)),
      "PCA",
    );
  if (key === "metrics")
    assert(
      obj.benchmark.every((r) => m.models.includes(r.model)) &&
        obj.clustering.every((r) => m.model_runs.includes(r.run)),
      "benchmark",
    );
  if (key === "predictions") {
    const runs = Object.fromEntries(m.model_runs.map((k) => [k, []]));
    for (const p of obj) {
      assert(
        runs[p.run] &&
          !runs[p.run][p.index] &&
          nodes[p.index].id === p.id &&
          Number.isInteger(p.cluster) &&
          (!catalog.runs[p.run] ||
            ["lof", "iforest"].every(
              (d) =>
                Number.isFinite(p[d]) &&
                p[d + "_rank"] > 0 &&
                p[d + "_rank"] <= n,
            )),
        "prediksi",
      );
      runs[p.run][p.index] = p;
    }
    assert(
      Object.values(runs).every((r) => r.filter(Boolean).length === n),
      "panjang prediksi",
    );
    return runs;
  }
  return obj;
}
export function resource(key) {
  if (!cache.has(key))
    cache.set(
      key,
      load(key).catch((err) => {
        cache.delete(key);
        throw err;
      }),
    );
  return cache.get(key);
}
export async function startup() {
  if (!window.crypto.subtle)
    throw Error("Verifikasi data memerlukan HTTPS atau localhost.");
  catalog = await resource("catalog");
  assert(catalog.experiment_id === ID, "katalog");
  const [m, nodes, edges, layout, cfg] = await Promise.all(
    ["manifest", "nodes", "edges", "layout", "config"].map(resource),
  );
  validate(m, nodes, edges, catalog);
  assert(layout.length === nodes.length && cfg.experiment_id === ID, "layout");
  return (core = {
    m,
    nodes,
    edges,
    layout,
    cfg,
    catalog,
    by: neighborhood(edges, nodes.length),
    index: (id) => nodes.findIndex((x) => x.id === id),
  });
}
export function useResource(key) {
  const [result, set] = useState({});
  useEffect(() => {
    let live = true;
    if (key)
      resource(key)
        .then((value) => live && set({ key, value }))
        .catch((error) => live && set({ key, error }));
    return () => {
      live = false;
    };
  }, [key]);
  if (key && key === result.key) {
    if (result.error) throw result.error;
    return result.value;
  }
}
export function Loading() {
  return (
    <div className="loading" role="status">
      Memuat data penelitian…
    </div>
  );
}
export class Boundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? (
      <Failure error={this.state.error} />
    ) : (
      this.props.children
    );
  }
}
export function Failure({ error }) {
  return (
    <main className="failure" role="alert">
      <h2>Data belum berhasil dimuat</h2>
      <p>
        Coba muat ulang halaman ini. Jika masih gagal, kembali ke halaman awal
        untuk memulai ulang sesi.
      </p>
      <small className="mono">{error.message}</small>
      <div className="row">
        <button className="primary" onClick={() => location.reload()}>
          Coba lagi
        </button>
        <a className="outline" href="#discover/1">
          Kembali ke Discover
        </a>
      </div>
    </main>
  );
}
