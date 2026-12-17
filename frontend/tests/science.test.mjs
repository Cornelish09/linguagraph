import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import Ajv from "ajv/dist/2020.js";
import {
  validate,
  matchVarieties,
  ID,
  neighborhood,
  neighborsByDistance,
  construct,
  aggregate,
  pairIndex,
  align,
  modes,
  runName,
} from "../src/science.mjs";
const raw = (k) => fs.readFileSync("public/" + ID + "/" + k + ".json");
const read = (k) => JSON.parse(raw(k));
const [m, c, nodes, edges, pairs, forms] = [
  "manifest",
  "catalog",
  "nodes",
  "edges",
  "pairs",
  "forms",
].map(read);
const n = nodes.length,
  by = neighborhood(edges, n);
test("exact variety names and Glottocodes outrank substrings", () => {
  for (const node of nodes) {
    for (const q of [node.id.replaceAll("_", " ").toLowerCase(), node.gc]) {
      if (!q) continue;
      const { hits, exact } = matchVarieties(nodes, q);
      if (nodes.filter((r) => r.gc === q).length > 1) assert.equal(exact, -1);
      else assert.equal(hits[exact]?.id, node.id);
    }
  }
  assert.equal(
    matchVarieties(nodes, "  bajau   west COAST ").hits[0].gc,
    "west2560",
  );
});
test("partial, blank and missing search cannot silently pick a variety", () => {
  for (const q of ["bajau", " ", "x-does-not-exist"])
    assert.equal(matchVarieties(nodes, q).exact, -1);
  assert.equal(matchVarieties(nodes, "bajau").hits.length, 2);
});
test("contract schema, file digests and run IDs", () => {
  const ajv = new Ajv({ strict: false });
  const schema = read("schema");
  validate(m, nodes, edges, c);
  assert.ok(ajv.validate(schema, m));
  for (const [key, r] of Object.entries(m.resources)) {
    assert.ok(ajv.validate(schema.$defs[key], read(key)));
    assert.equal(r.sha256, c.files[r.path]);
  }
  for (const [name, sha] of Object.entries(c.files))
    assert.equal(
      createHash("sha256")
        .update(raw(name.slice(0, -5)))
        .digest("hex"),
      sha,
    );
});
test("refuse legacy, invalid endpoints and identifiers", () => {
  for (const change of [{ schema_version: 1 }, { experiment_id: "other" }])
    assert.throws(() => validate({ ...m, ...change }, nodes, edges, c));
  assert.throws(() =>
    validate(m, nodes, [{ ...edges[0], source: n }, ...edges.slice(1)], c),
  );
  assert.throws(() => validate(m, [nodes[1], ...nodes.slice(1)], edges, c));
});
test("pair indexing and valid mask", () => {
  let k = 0,
    count = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      assert.equal(pairIndex(i, j, n), k);
      assert.equal(pairIndex(j, i, n), k);
      if (pairs.distance[k] !== null) {
        count++;
        assert.ok(pairs.shared[k] >= readCfg.min_shared);
      }
      k++;
    }
  assert.equal(pairs.distance.length, k);
  assert.equal(m.counts.valid_pairs, count);
});
const readCfg = read("config");
test("kNN recomputes the actual graph and handles mutual", () => {
  const sorted = neighborsByDistance(pairs, n);
  const result = construct(sorted, m.selection.choice.k, "union");
  const lookup = new Map(result.edges.map((e) => [e.source * n + e.target, e]));
  assert.equal(result.components, m.selection.choice.components);
  assert.equal(lookup.size, edges.length);
  for (const e of edges)
    assert.ok(
      Math.abs(lookup.get(e.source * n + e.target).weight - e.weight) < 1e-10,
    );
  const mutual = construct(sorted, 5, "mutual");
  assert.ok(mutual.edges.length < edges.length);
  for (const e of mutual.edges)
    assert.ok(sorted[e.target].slice(0, 5).some((r) => r.j === e.source));
});
test("correct token alignment, mode ties and missing forms", () => {
  const a = align(["n", "a", "nd~"], ["a", "nd~", "u"]);
  assert.equal(a.edits, 2);
  assert.equal(align(["a"], ["A"]).distance, 1);
  assert.equal(align(["a"], ["a"]).distance, 0);
  assert.equal(modes(forms, [], 0).observed, 0);
  assert.deepEqual(
    modes({ grid: [[[{ form: "x" }]], [[{ form: "y" }]]] }, [0, 1], 0).words,
    ["x", "y"],
  );
  for (let i = 0; i < n; i++)
    assert.equal(
      nodes[i].coverage,
      forms.grid[i].filter((c) => c.length).length,
    );
});
test("all lexical evidence links resolve to actual tokens and means", () => {
  const mapping = new Map(forms.grid.flat(2).map((x) => [x.id, x]));
  for (const card of read("evidence"))
    for (const x of card.comparisons) {
      assert.equal(pairs.shared[pairIndex(card.index, x.index, n)], x.shared);
      for (const t of x.comparison) {
        const vals = t.left.flatMap((a) =>
          t.right.map(
            (b) => align(mapping.get(a).tokens, mapping.get(b).tokens).distance,
          ),
        );
        if (vals.length)
          assert.ok(
            Math.abs(vals.reduce((a, b) => a + b) / vals.length - t.ldn) <
              1e-10,
          );
        else assert.equal(t.ldn, null);
      }
    }
});
test("all trained GraphSAGE vectors reproduced with real projected inputs and controlled weights", () => {
  const x = read("features");
  for (const seed of readCfg.seeds) {
    const net = read("neural-" + seed);
    for (let i = 0; i < n; i++) {
      const { z } = aggregate(x, net, i, by[i]);
      assert.ok(z.every((v, j) => Math.abs(v - net.embedding[i][j]) < 1e-7));
    }
    assert.notDeepEqual(aggregate(x, net, 0, by[0], 1, 0).z, net.embedding[0]);
  }
});
test("all PCA sources and predictions match catalog", () => {
  const all = read("predictions");
  for (const [id, meta] of Object.entries(c.runs)) {
    const r = read(id);
    assert.equal(r.source, meta.source);
    assert.equal(r.points.length, n);
    assert.ok(
      r.points.every((p) => p.length === 3 && p.every(Number.isFinite)),
    );
    const rows = all.filter((x) => x.run === id);
    for (const det of ["lof", "iforest"])
      assert.equal(new Set(rows.map((x) => x[det + "_rank"])).size, n);
  }
});
test("per split AUC and AP reconcile with benchmark", () => {
  const metrics = read("metrics");
  for (const b of metrics.benchmark)
    for (const measure of ["auc", "ap"]) {
      const tests = metrics.link.filter(
        (r) => r.model === b.model && r.variant === "main",
      );
      if (tests.length)
        assert.ok(
          Math.abs(
            tests.reduce((s, t) => s + t[measure], 0) / tests.length -
              b[measure + "_mean"],
          ) < 1e-10,
        );
      else assert.equal(b[measure + "_mean"], null);
    }
});
test("v2.1 regression: Minangkabau-Malay chapter 3 arc is an actual research edge", () => {
  const a = nodes.findIndex((x) => x.id === "MINANGKABAU");
  const b = nodes.findIndex((x) => x.id === "MALAY");
  assert.ok(a >= 0 && b >= 0);
  const edge = edges.find(
    (e) =>
      (e.source === Math.min(a, b) && e.target === Math.max(a, b)),
  );
  assert.ok(edge, "Expected research edge between MINANGKABAU and MALAY");
  assert.ok(
    Math.abs(edge.distance - pairs.distance[pairIndex(a, b, n)]) < 1e-10,
  );
});
test("v2.1 regression: multi-word space/underscore search and counterfactual GNN shifts", () => {
  assert.equal(matchVarieties(nodes, "bajau west coast").hits[0].id, "BAJAU_WEST_COAST");
  assert.equal(matchVarieties(nodes, "bajau_west_coast").hits[0].id, "BAJAU_WEST_COAST");
  assert.equal(matchVarieties(nodes, "orang seletar").hits[0].id, "ORANG_SELETAR");
  const x = read("features");
  const net = read("neural-0");
  const base = aggregate(x, net, 0, by[0], 1, 1).z;
  const shifted = aggregate(x, net, 0, by[0], 1.5, 0.5).z;
  const l2 = Math.hypot(...base.map((v, j) => v - shifted[j]));
  assert.ok(l2 > 1e-4, "Counterfactual weights must alter the simulated embedding");
});
