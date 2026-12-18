import React, { useState, useMemo, useEffect, useRef } from "react";
import { ArrowLeftRight } from "lucide-react";
import { useApp, useResource, Loading } from "./store";
import { useDirector } from "./director.jsx";
import {
  NodeSelect,
  Intro,
  Bands,
  Icon,
  Stat,
  Next,
  Term,
  InsightBox,
} from "./ui";
import { pairIndex, terms, clean, fmt, align } from "./science.mjs";
import { moduleMeta } from "./glossary.mjs";
import { lexicalInsight } from "./insights.mjs";
import { Alignment } from "./story";

export default function Lexical() {
  const {
    core,
    guided,
    i,
    pick,
    other,
    setOther,
    firstConcept,
  } = useApp();
  const { nodes, by } = core;
  const forms = useResource("forms"),
    pairs = useResource("pairs"),
    ldn = useResource("ldn");
  const [wide, setWide] = useState(false),
    [q, search] = useState(""),
    [c, set] = useState(firstConcept),
    [type, filter] = useState("all");
  const dir = useDirector();
  const drawerRef = useRef(null);
  const [replayNonce, setReplayNonce] = useState(0);
  const [la, l] = useState(0),
    [rb, r] = useState(0);
  useEffect(() => {
    l(0);
    r(0);
  }, [i, other]);
  useEffect(() => {
    const cmd = dir?.cueCommand;
    if (!cmd) return;
    if (cmd.concept !== undefined) {
      setWide(false);
      set(cmd.concept);
      l(0);
      r(0);
    }
    if (cmd.replayAlign) setReplayNonce((n) => n + 1);
    if (cmd.drawerOpen !== undefined && drawerRef.current) {
      drawerRef.current.open = Boolean(cmd.drawerOpen);
    }
  }, [dir?.cueCommand?.seq]);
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
  const insight = useMemo(
    () => lexicalInsight(core, forms, pairs, ldn, i, other, list, guided),
    [core, forms, pairs, ldn, i, other, list, guided],
  );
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
  const hl = insight?.highlights;
  function select(j) {
    set(j);
    l(0);
    r(0);
  }
  return (
    <main className="sheet">
      <Intro
        title={
          guided
            ? moduleMeta.lexical.guidedTitle
            : moduleMeta.lexical.researchTitle
        }
      >
        {guided ? (
          <>
            Pilih dua bahasa untuk melihat kosakata mana yang sama, mirip, dan
            berbeda. Bentuk kata memakai transkripsi bunyi{" "}
            <Term id="asjpcode">ASJPcode</Term> yang peka huruf besar/kecil.
          </>
        ) : (
          <>
            Bandingkan transkripsi <Term id="asjpcode">ASJPcode</Term> antar
            varietas. Huruf besar dan kecil mewakili simbol bunyi berbeda.
          </>
        )}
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
              label={guided ? "Bahasa pertama" : "Varietas pertama"}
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
              label={guided ? "Bahasa pembanding" : "Pembanding"}
              value={other}
              onChange={setOther}
              exclude={i}
            />
          </div>
          {by[i].length > 0 && (
            <div className="quickPeers" aria-label="Tetangga graf terdekat">
              <small>Tetangga graf {clean(nodes[i].id)}:</small>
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

          <InsightBox insight={insight} />

          {hl && (
            <div className="lexHighlights" aria-label="Sorotan perbandingan kata">
              <div className="hlGroup">
                <small>
                  Bentuk identik (jarak 0 · {hl.identical.length} konsep)
                </small>
                <div className="hlPills">
                  {hl.identical.length ? (
                    hl.identical.slice(0, 5).map((x) => (
                      <button
                        type="button"
                        key={x.j}
                        className={c === x.j ? "active" : ""}
                        onClick={() => select(x.j)}
                      >
                        {terms[x.j]} <b>{x.a[0].form}</b>
                      </button>
                    ))
                  ) : (
                    <span className="muted">
                      Belum ada konsep berjarak tepat 0
                    </span>
                  )}
                </div>
              </div>
              <div className="hlGroup">
                <small>Paling dekat namun berbeda simbol</small>
                <div className="hlPills">
                  {hl.closestNonId.length ? (
                    hl.closestNonId.map((x) => (
                      <button
                        type="button"
                        key={x.j}
                        className={c === x.j ? "active" : ""}
                        onClick={() => select(x.j)}
                      >
                        {terms[x.j]} <b>{fmt(x.ld, 2)}</b>
                      </button>
                    ))
                  ) : (
                    <span className="muted">Semua konsep bersama identik</span>
                  )}
                </div>
              </div>
              <div className="hlGroup">
                <small>
                  Paling berbeda{hl.missing > 0 ? ` · ${hl.missing} konsep kosong` : ""}
                </small>
                <div className="hlPills">
                  {hl.mostDiff.slice(0, 3).map((x) => (
                    <button
                      type="button"
                      key={x.j}
                      className={c === x.j ? "active" : ""}
                      onClick={() => select(x.j)}
                    >
                      {terms[x.j]} <b>{fmt(x.ld, 2)}</b>
                    </button>
                  ))}
                  {hl.missingConcepts.length > 0 && (
                    <button
                      type="button"
                      className="missingPill"
                      onClick={() => {
                        filter("missing");
                        select(hl.missingConcepts[0].j);
                      }}
                    >
                      Lihat {hl.missing} kosong
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {guided ? (
            <details className="techDrawer" ref={drawerRef}>
              <summary>
                Lihat cara menghitung perbedaan ·{" "}
                {pairs.shared[position]}/{mapping.length} konsep · LDND{" "}
                {fmt(dist, 3)}
                {edge ? ` · Bobot ${fmt(edge.weight, 3)}` : " · Tanpa garis"}
              </summary>
              <div className="figures">
                <Stat
                  label="Konsep dapat dibandingkan"
                  value={pairs.shared[position] + " / " + mapping.length}
                />
                <Stat
                  label={<Term id="ldn">LDN</Term>}
                  value={fmt(ldn[position], 5)}
                />
                <Stat
                  label={<Term id="ldnd">LDND</Term>}
                  value={fmt(dist, 5)}
                />
                <Stat
                  label={<Term id="bobot">Kekuatan hubungan</Term>}
                  value={edge ? fmt(edge.weight, 5) : "Tanpa edge"}
                />
              </div>
              <p className="small">
                Nilai LDN dan LDND lebih kecil berarti bentuk kata lebih dekat.
                LDND bukan persentase dan secara matematis dapat melebihi 1.
              </p>
            </details>
          ) : (
            <div className="figures">
              <Stat
                label="Konsep bersama"
                value={pairs.shared[position] + " / " + mapping.length}
              />
              <Stat
                label={<Term id="ldn">LDN</Term>}
                title="Rerata jarak edit ternormalisasi pada konsep bersama"
                value={fmt(ldn[position], 5)}
              />
              <Stat
                label={<Term id="ldnd">LDND</Term>}
                title="LDN dibagi rerata jarak lintas konsep"
                value={fmt(dist, 5)}
              />
              <Stat
                label={<Term id="bobot">Bobot edge</Term>}
                value={edge ? fmt(edge.weight, 5) : "Tanpa edge"}
              />
            </div>
          )}

          {dist === null && (
            <p role="status">
              Pasangan ini belum memenuhi syarat penghitungan LDND (butuh minimal
              20 konsep bersama dengan penyebut valid). Nilai kosong tidak pernah
              dianggap nol.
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
                      {!active && <span className="muted">Tidak tercatat</span>}
                    </div>
                    {active && (
                      <small>
                        {active.id}
                        <br />
                        Source {active.source || "tidak tersedia (ID CLDF saja)"}
                      </small>
                    )}
                  </div>
                ))}
              </div>
              {A && B ? (
                <>
                  <Alignment
                    key={A.id + "-" + B.id + "-" + replayNonce}
                    a={A}
                    b={B}
                    labelA={clean(nodes[i].id)}
                    labelB={clean(nodes[other].id)}
                  />
                  <div className="alignLegend" aria-label="Arti warna penyelarasan">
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
                </>
              ) : (
                <p>
                  Konsep ini tidak tercatat di kedua bahasa sehingga belum dapat
                  diselaraskan.
                </p>
              )}
              <Stat
                label="Rerata seluruh pasangan sinonim konsep ini"
                value={fmt(list[c].ld, 5)}
              />
              <p className="small">
                Kamu bisa mengklik bentuk kata di atas jika ada sinonim. Papan
                simbol menampilkan satu pasangan terpilih, sedangkan jarak LDND
                menggunakan seluruh konsep bersama dan seluruh sinonim yang
                dipertahankan.
              </p>
              <Next href="method">Cara jarak kata dihitung</Next>
            </section>
            <section>
              <label>
                Tampilkan
                <select value={type} onChange={(e) => filter(e.target.value)}>
                  <option value="all">Semua konsep ({mapping.length})</option>
                  <option value="common">
                    Konsep bersama ({pairs.shared[position]})
                  </option>
                  <option value="missing">
                    Data kosong ({mapping.length - pairs.shared[position]})
                  </option>
                </select>
              </label>
              <div className="wordlist">
                <div className="wordrow muted">
                  <span>Konsep</span>
                  <span>{clean(nodes[i].id)}</span>
                  <span>{clean(nodes[other].id)}</span>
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
                      data-tour={"concept-" + terms[j]}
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
                    <p>
                      Seluruh {mapping.length} konsep tersedia pada kedua
                      bahasa.
                    </p>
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
              Cari bentuk atau nama bahasa
              <input
                type="search"
                value={q}
                onChange={(e) => search(e.target.value)}
                placeholder="ASJPcode peka kapitalisasi"
              />
            </label>
          </div>
          <p>
            Klik salah satu baris untuk langsung membandingkannya dengan{" "}
            {clean(nodes[i].id)}.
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
            {!wordHits.length && (
              <p>
                Tidak ada bahasa atau bentuk kata yang cocok. Coba kata lain
                atau periksa huruf besar/kecil ASJPcode.
              </p>
            )}
          </div>
        </>
      )}
    </main>
  );
}
