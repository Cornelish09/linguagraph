import React, { useState, useMemo, useEffect } from "react";
import { ArrowLeftRight } from "lucide-react";
import { useApp, useResource, Loading } from "./store";
import { NodeSelect, Intro, Bands, Icon, Stat, Next } from "./ui";
import { pairIndex, terms, clean, fmt, align } from "./science.mjs";
import { Alignment } from "./story";
export default function Lexical() {
  const {
    core: { nodes, by },
    i,
    pick,
    other,
    setOther,
  } = useApp();
  const forms = useResource("forms"),
    pairs = useResource("pairs"),
    ldn = useResource("ldn");
  const [wide, setWide] = useState(false),
    [q, search] = useState(""),
    [c, set] = useState(0),
    [type, filter] = useState("all");
  const [la, l] = useState(0),
    [rb, r] = useState(0);
  useEffect(() => {
    l(0);
    r(0);
  }, [i, other]);
  const list = useMemo(() => {
    if (!forms) return [];
    const { grid, mapping } = forms;
    return mapping.map((_, j) => {
      const a = grid[i][j],
        b = grid[other][j];
      const scores = a.flatMap((v) =>
        b.map((w) => align(v.tokens, w.tokens).distance),
      );
      return {
        a,
        b,
        j,
        ld: scores.length
          ? scores.reduce((s, v) => s + v, 0) / scores.length
          : null,
      };
    });
  }, [forms, i, other]);
  const wordHits = useMemo(() => {
    if (!forms) return [];
    const ql = q.toLowerCase();
    return nodes.filter(
      (n) =>
        clean(n.id).toLowerCase().includes(ql) ||
        forms.grid[n.index][c].some((w) => w.form.includes(q)),
    );
  }, [forms, nodes, q, c]);
  if (!forms || !pairs || !ldn) return <Loading />;
  const { grid, mapping } = forms;
  const position = pairIndex(i, other, nodes.length),
    dist = pairs.distance[position];
  const left = grid[i][c],
    right = grid[other][c],
    A = left[la] || left[0],
    B = right[rb] || right[0];
  const edge = by[i].find((e) => e.to === other);
  function select(j) {
    set(j);
    l(0);
    r(0);
  }
  return (
    <main className="sheet">
      <Intro title="Laboratorium kosakata">
        Bandingkan transkripsi ASJPcode. Huruf besar dan kecil dapat mewakili
        bunyi berbeda.
      </Intro>
      <Bands
        value={wide}
        set={setWide}
        items={[
          [false, "Dua varietas"],
          [true, "Penjelajah kata"],
        ]}
      />
      {!wide ? (
        <>
          <div className="pairselect">
            <NodeSelect
              label="Varietas pertama"
              value={i}
              onChange={pick}
              exclude={other}
            />
            <Icon
              title="Tukar varietas"
              icon={ArrowLeftRight}
              onClick={() => pick(other)}
            />
            <NodeSelect
              label="Pembanding"
              value={other}
              onChange={setOther}
              exclude={i}
            />
          </div>
          {by[i].length > 0 && (
            <div className="quickPeers" aria-label="Tetangga graf terdekat">
              <small>Tetangga {clean(nodes[i].id)}:</small>
              {by[i].slice(0, 5).map((e) => (
                <button
                  type="button"
                  key={e.to}
                  aria-pressed={e.to === other}
                  onClick={() => setOther(e.to)}
                >
                  {clean(nodes[e.to].id)} <small>{fmt(e.distance, 3)}</small>
                </button>
              ))}
            </div>
          )}
          <div className="figures">
            <Stat
              label="Konsep bersama"
              value={pairs.shared[position] + " / " + mapping.length}
            />
            <Stat
              label="LDN"
              title="Rerata jarak edit ternormalisasi pada konsep bersama"
              value={fmt(ldn[position], 5)}
            />
            <Stat
              label="LDND"
              title="LDN dibagi rerata jarak lintas konsep"
              value={fmt(dist, 5)}
            />
            <Stat
              label="Bobot edge"
              value={edge ? fmt(edge.weight, 5) : "Tanpa edge"}
            />
          </div>
          {dist === null && (
            <p role="status">
              Pasangan tidak memenuhi syarat jarak. Nilai kosong tidak diartikan
              sebagai nol.
            </p>
          )}
          <div className="compareGrid">
            <section>
              <div className="row spread">
                <h2>{terms[c]}</h2>
                <small>
                  ASJP {mapping[c].ID} · {mapping[c].Name}
                </small>
              </div>
              <div className="forms">
                {[
                  [left, A, l, i],
                  [right, B, r, other],
                ].map(([words, active, choose, id]) => (
                  <div key={id}>
                    <small>
                      {clean(nodes[id].id)} · {nodes[id].coverage}/
                      {mapping.length}
                    </small>
                    <div className="words">
                      {words.map((w, j) => (
                        <button
                          key={w.id}
                          onClick={() => choose(j)}
                          aria-pressed={w === active}
                        >
                          {w.form}
                        </button>
                      ))}
                      {!active && "Tidak tercatat"}
                    </div>
                    {active && (
                      <small>
                        {active.id}
                        <br />
                        Source {active.source || "tidak tersedia"}
                      </small>
                    )}
                  </div>
                ))}
              </div>
              {A && B ? (
                <Alignment
                  a={A}
                  b={B}
                  labelA={clean(nodes[i].id)}
                  labelB={clean(nodes[other].id)}
                />
              ) : (
                <p>Konsep tidak tersedia pada kedua sisi secara lengkap.</p>
              )}
              <Stat
                label="Rerata seluruh pasangan sinonim"
                value={fmt(list[c].ld, 5)}
              />
              <p className="small">
                Bentuk di atas bisa dipilih. Penyelarasan memperlihatkan satu
                pasangan token. LDND memakai seluruh konsep bersama dan seluruh
                pasangan sinonim yang dipertahankan.
              </p>
              <Next href="method">Metode penghitungan jarak</Next>
            </section>
            <section>
              <label>
                Tampilkan
                <select value={type} onChange={(e) => filter(e.target.value)}>
                  <option value="all">Semua konsep</option>
                  <option value="missing">Data kosong</option>
                  <option value="common">Konsep bersama</option>
                </select>
              </label>
              <div className="wordlist">
                <div className="wordrow muted">
                  <span>Konsep</span>
                  <span>A</span>
                  <span>B</span>
                  <span>Jarak</span>
                </div>
                {list
                  .filter(
                    (x) =>
                      type === "all" ||
                      (type === "missing" ? x.ld == null : x.ld != null),
                  )
                  .map(({ a, b, j, ld }) => (
                    <button
                      key={j}
                      className={"wordrow " + (c === j ? "chosen" : "")}
                      onClick={() => select(j)}
                    >
                      <span>{terms[j]}</span>
                      <span>{a.map((x) => x.form).join(", ") || "—"}</span>
                      <span>{b.map((x) => x.form).join(", ") || "—"}</span>
                      <span>{fmt(ld, 2)}</span>
                    </button>
                  ))}
                {type === "missing" &&
                  pairs.shared[position] === mapping.length && (
                    <p>Tidak ada konsep yang kosong.</p>
                  )}
              </div>
            </section>
          </div>
        </>
      ) : (
        <>
          <div className="models">
            <label>
              Konsep
              <select value={c} onChange={(e) => select(+e.target.value)}>
                {terms.map((x, j) => (
                  <option value={j} key={j}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cari bentuk atau nama
              <input
                type="search"
                value={q}
                onChange={(e) => search(e.target.value)}
                placeholder="ASJPcode peka kapitalisasi"
              />
            </label>
          </div>
          <p>
            Pilih baris lain untuk membandingkannya dengan {clean(nodes[i].id)}.
          </p>
          <div className="wordlist">
            <div className="wordrow all muted">
              <span>Varietas</span>
              <span>Bentuk</span>
              <span>ID bentuk</span>
              <span>Source</span>
            </div>
            {wordHits.map((n) => {
              const words = grid[n.index][c];
              return (
                <button
                  key={n.id}
                  className="wordrow all"
                  disabled={n.index === i}
                  onClick={() => {
                    setOther(n.index);
                    setWide(false);
                  }}
                >
                  <span>{clean(n.id)}</span>
                  <span>{words.map((w) => w.form).join(", ") || "—"}</span>
                  <span>{words.map((w) => w.id).join(", ")}</span>
                  <span>{words.map((w) => w.source || "—").join(", ")}</span>
                </button>
              );
            })}
            {!wordHits.length && <p>Tidak ada hasil.</p>}
          </div>
        </>
      )}
    </main>
  );
}
