export const ID = "linguagraph-v1-001";
export const path = "./" + ID + "/";
export function assert(ok, reason) {
  if (!ok) throw new Error("Data tidak sesuai · " + reason);
}
export function validate(m, n, e, c) {
  const N = n.length;
  assert(
    m.schema_version === 2 &&
      m.experiment_id === ID &&
      m.provenance.experiment_id === ID &&
      c.experiment_id === ID,
    "identitas eksperimen",
  );
  assert(
    m.model_runs.includes(m.primary) &&
      Object.hasOwn(c.runs, m.primary) &&
      m.status,
    "run",
  );
  assert(
    m.counts.nodes === N &&
      new Set(n.map((x) => x.id)).size === N &&
      n.every(
        (x, i) =>
          x.index === i &&
          x.id &&
          x.gc &&
          x.coverage <= m.counts.concepts &&
          Math.abs(x.lat) <= 90 &&
          Math.abs(x.lon) <= 180,
      ),
    "node",
  );
  assert(
    m.counts.edges === e.length &&
      new Set(e.map((x) => x.source + ":" + x.target)).size === e.length &&
      e.every(
        (x) =>
          n[x.source] &&
          n[x.target] &&
          x.source < x.target &&
          x.weight > 0 &&
          x.weight <= 1 &&
          x.distance >= 0,
      ),
    "edge",
  );
  for (const [key, r] of Object.entries(m.resources))
    assert(r.path === key + ".json" && c.files[r.path] === r.sha256, key);
}
export const pairIndex = (i, j, n) =>
  i < j
    ? (i * (2 * n - i - 1)) / 2 + j - i - 1
    : (j * (2 * n - j - 1)) / 2 + i - j - 1;
export const fmt = (x, dec = 3) =>
  x == null
    ? "—"
    : x.toLocaleString("id-ID", {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec,
      });
export const clean = (s) => s.replaceAll("_", " ");
const normalized = (text) =>
  clean(text).trim().replace(/\s+/g, " ").toLowerCase();
export function matchVarieties(nodes, query) {
  const q = normalized(query);
  if (!q) return { hits: nodes, exact: -1 };
  const exact = [],
    prefix = [],
    contains = [];
  for (const n of nodes) {
    const fields = [n.id, n.name, n.gc].filter(Boolean).map(normalized);
    if (fields.includes(q)) exact.push(n);
    else if (fields.some((s) => s.startsWith(q))) prefix.push(n);
    else if (fields.some((s) => s.includes(q))) contains.push(n);
  }
  const hits = [...exact, ...prefix, ...contains];
  return { hits, exact: exact.length === 1 || hits.length === 1 ? 0 : -1 };
}
export const terms =
  "saya|kamu|kita|satu|dua|orang|ikan|anjing|kutu|pohon|daun|kulit|darah|tulang|tanduk|telinga|mata|hidung|gigi|lidah|lutut|tangan|payudara|hati|minum|melihat|mendengar|mati|datang|matahari|bintang|air|batu|api|jalan|gunung|malam|penuh|baru|nama".split(
    "|",
  );
export const runName = (model, seed) => "main-" + model + "-" + seed;
export const unique = (x) => Array.from(new Set(x));
export function align(a, b) {
  const m = a.length,
    n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => i + j),
  );
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
  const steps = [];
  for (let i = m, j = n; i || j;) {
    if (i && j && d[i][j] === d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1])) {
      steps.push([a[--i], b[--j], a[i] === b[j] ? "cocok" : "ganti"]);
    } else if (i && d[i][j] === d[i - 1][j] + 1)
      steps.push([a[--i], "–", "hapus"]);
    else steps.push(["–", b[--j], "sisip"]);
  }
  return {
    steps: steps.reverse(),
    edits: d[m][n],
    distance: d[m][n] / Math.max(1, m, n),
  };
}
export function neighborhood(edges, n) {
  const by = Array.from({ length: n }, () => []);
  for (const e of edges) {
    by[e.source].push({ ...e, to: e.target });
    by[e.target].push({ ...e, to: e.source });
  }
  return by.map((x) =>
    x.sort((a, b) => a.distance - b.distance || a.to - b.to),
  );
}
export function neighborsByDistance(pairs, n) {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => ({
      j,
      d: i === j ? null : pairs.distance[pairIndex(i, j, n)],
    }))
      .filter((x) => x.d != null)
      .sort((a, b) => a.d - b.d || a.j - b.j),
  );
}
export function construct(sorted, k, mode) {
  const n = sorted.length,
    rows = sorted.map((x) => x.slice(0, k));
  const radius = rows.map((x) => x.at(-1).d).sort((a, b) => a - b),
    sigma = (radius[Math.floor(n / 2)] + radius[Math.floor((n - 1) / 2)]) / 2;
  const edges = [],
    degree = new Uint16Array(n),
    root = Array.from({ length: n }, (_, i) => i);
  const find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
  for (let i = 0; i < n; i++)
    for (const { j, d } of rows[i]) {
      const reciprocal = rows[j].some((x) => x.j === i);
      if ((reciprocal && i > j) || (!reciprocal && mode === "mutual")) continue;
      degree[i]++;
      degree[j]++;
      root[find(i)] = find(j);
      edges.push({
        source: Math.min(i, j),
        target: Math.max(i, j),
        weight: Math.max(1e-12, Math.exp(-((d / sigma) ** 2))),
        distance: d,
      });
    }
  return {
    edges,
    degree,
    sigma,
    components: new Set(root.map((_, i) => find(i))).size,
    isolates: degree.filter((x) => !x).length,
  };
}
export function aggregate(x, net, i, adj, self = 1, neighbor = 1) {
  const mean = x[i].map(
    (_, j) => adj.reduce((a, e) => a + x[e.to][j], 0) / adj.length,
  );
  const z = net.self[i].map((v, k) =>
    Math.tanh(
      self * v +
        neighbor * mean.reduce((a, f, j) => a + f * net.weights[j][k], 0) +
        net.bias[k],
    ),
  );
  const length = Math.sqrt(z.reduce((s, v) => s + v * v, 1e-12));
  return { mean, z: z.map((v) => v / length) };
}
export function modes(forms, indices, c) {
  const counts = new Map();
  let observed = 0;
  for (const i of indices) {
    const words = new Set(forms.grid[i][c].map((w) => w.form));
    if (words.size) observed++;
    for (const word of words) counts.set(word, (counts.get(word) || 0) + 1);
  }
  const support = Math.max(0, ...counts.values());
  return {
    observed,
    support,
    words: [...counts.keys()].filter((k) => counts.get(k) === support).sort(),
  };
}
export const tint = (k) =>
  "hsl(" + ((k * 137.508 + 68) % 360) + " 91% " + [69, 58, 79][k % 3] + "%)";
