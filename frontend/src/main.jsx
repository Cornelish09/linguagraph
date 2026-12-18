import React, {
  useEffect,
  useState,
  useRef,
  useMemo,
  useLayoutEffect,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  startup,
  Context,
  Boundary,
  useResource,
  Loading,
  Failure,
} from "./store";
import { pages, Header, Nav, GuidedTrail } from "./ui";
import { runName } from "./science.mjs";
import { moduleMeta } from "./glossary.mjs";
import { DirectorProvider, StoryOverlay } from "./director.jsx";
import Discover from "./story";
import "./base.css";
import "./work.css";
import "./reading.css";
import "./director.css";
const Workspace = lazy(() => import("./workspace"));
function route() {
  return location.hash.slice(1).split("/")[0] || "discover";
}
function readPref(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : v;
  } catch {
    return fallback;
  }
}
function writePref(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
function App({ core }) {
  const [page, setPage] = useState(route),
    story = page === "discover" || !pages[page];
  const [viewMode, setModeState] = useState(() =>
    readPref("linguagraph:viewMode", "guided") === "research"
      ? "research"
      : "guided",
  );
  const [trailOpen, setTrailState] = useState(
    () => readPref("linguagraph:trail", "0") !== "0",
  );
  const [large, setLarge] = useState(
    () => readPref("linguagraph:large", "0") === "1",
  );
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("largeReading", large);
    writePref("linguagraph:large", large ? "1" : "0");
  }, [large]);
  const [visited, setVisited] = useState(() => new Set([route()]));
  const guided = viewMode === "guided";
  const setViewMode = (next) => {
    const v = next === "research" ? "research" : "guided";
    setModeState(v);
    writePref("linguagraph:viewMode", v);
  };
  const setTrailOpen = (open) => {
    setTrailState(open);
    writePref("linguagraph:trail", open ? "1" : "0");
  };
  const [quality, setQuality] = useState("Balanced"),
    [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false),
    [reduced, setReduced] = useState(
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  const [i, setI] = useState(core.index("ACEH")),
    [other, setOther] = useState(core.index("MALAY"));
  const [raw, setModel] = useState("GraphSAGE"),
    [sd, setSeed] = useState(0);
  const model =
    page === "gnn" || (raw === "UPGMA" && page !== "cluster")
      ? "GraphSAGE"
      : raw;
  const seed = model === raw ? sd : 0,
    run = runName(model, seed);
  const metrics = useResource(story ? null : "metrics"),
    predictions = useResource(story ? null : "predictions");
  const cam = useRef(null);
  const switchModel = (name, s) => {
    setModel(name);
    setSeed(s);
  };
  const pick = (j) => {
    if (j === other) setOther(i);
    setI(j);
  };
  const [firstConcept, setFirstConcept] = useState(0);
  const compare = (a, b, concept = 0) => {
    setFirstConcept(concept);
    setI(a);
    setOther(b);
    location.hash = "lexical";
  };
  useEffect(() => {
    history.scrollRestoration = "manual";
    const change = () => {
      const p = route();
      if (p !== "discover") window.scrollTo({ top: 0, behavior: "instant" });
      setPage(p);
      setVisited((prev) => (prev.has(p) ? prev : new Set([...prev, p])));
    };
    window.addEventListener("hashchange", change);
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReduced(media.matches);
    media.addEventListener("change", motion);
    return () => {
      window.removeEventListener("hashchange", change);
      media.removeEventListener("change", motion);
    };
  }, []);
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("quiet", reduced || paused);
    document.documentElement.dataset.mode = viewMode;
    const title = story
      ? "Jaringan bahasa Nusantara"
      : moduleMeta[page]?.[guided ? "guidedTitle" : "researchTitle"] ||
        pages[page][2];
    document.title = title + " · LinguaGraph";
  }, [page, paused, reduced, viewMode, guided]);
  const state = {
    core,
    story,
    page,
    viewMode,
    setViewMode,
    guided,
    large,
    setLarge,
    trailOpen,
    setTrailOpen,
    visited,
    quality,
    setQuality,
    failed,
    fail: () => setFailed(true),
    retry: () => setFailed(false),
    paused,
    setPaused,
    reduced,
    setReduced,
    cam,
    i,
    pick,
    other,
    setOther,
    compare,
    firstConcept,
    run,
    seed,
    model,
    switchModel,
    metrics,
    predictions,
    rows: predictions?.[run],
  };
  return (
    <Context.Provider value={state}>
      <DirectorProvider>
        <a className="skip" href="#overview">
          Lewati cerita
        </a>
        <Header />
        <div className="shutter" key={page} aria-hidden="true" />
        {story ? (
          <Discover />
        ) : (
          <div className="workspace">
            <Nav />
            <div className="workBody">
              {guided && trailOpen && <GuidedTrail />}
              <Suspense fallback={<Loading />}>
                {metrics && predictions ? <Workspace /> : <Loading />}
              </Suspense>
            </div>
          </div>
        )}
        <StoryOverlay />
      </DirectorProvider>
    </Context.Provider>
  );
}
const root = createRoot(document.getElementById("root"));
root.render(<Loading />);
startup()
  .then((core) =>
    root.render(
      <Boundary>
        <App core={core} />
      </Boundary>,
    ),
  )
  .catch((error) => root.render(<Failure error={error} />));
