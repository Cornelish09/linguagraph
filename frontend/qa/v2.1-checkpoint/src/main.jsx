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
import { pages, Header, Nav } from "./ui";
import { runName } from "./science.mjs";
import Discover from "./story";
import "./base.css";
import "./work.css";
const Workspace = lazy(() => import("./workspace"));
function route() {
  return location.hash.slice(1).split("/")[0] || "discover";
}
function App({ core }) {
  const [page, setPage] = useState(route),
    story = page === "discover" || !pages[page];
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
  const compare = (a, b) => {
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
    document.title =
      (story ? "Jaringan bahasa Nusantara" : pages[page][2]) + " · LinguaGraph";
  }, [page, paused, reduced]);
  const state = {
    core,
    story,
    page,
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
          <Suspense fallback={<Loading />}>
            {metrics && predictions ? <Workspace /> : <Loading />}
          </Suspense>
        </div>
      )}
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
