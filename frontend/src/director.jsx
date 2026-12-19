import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  RotateCcw,
  Captions,
} from "lucide-react";
import { useApp } from "./store";
import { terms } from "./science.mjs";
import {
  STORY_AUDIO_SRC,
  STORY_DURATION,
  storyChapters,
  storySubtitles,
  storyCues,
  activeChapterAt,
  activeSubtitleAt,
  activeCueIndexAt,
  stateAtTime,
  formatClock,
} from "./director.mjs";
import StoryCinema from "./cinema.jsx";

const DirectorContext = createContext(null);
export const useDirector = () => useContext(DirectorContext);

function targetPoint(selector, anchor = [0.85, 0.72]) {
  if (!selector) return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  const [ax, ay] = anchor;
  return {
    el,
    x: Math.max(20, Math.min(window.innerWidth - 20, r.left + r.width * ax)),
    y: Math.max(20, Math.min(window.innerHeight - 20, r.top + r.height * ay)),
  };
}

function subtitleIndexAt(t) {
  const sub = activeSubtitleAt(t);
  return sub ? storySubtitles.indexOf(sub) : -1;
}

export function DirectorProvider({ children }) {
  const {
    core,
    viewMode,
    setViewMode,
    story,
    pick,
    setOther,
    switchModel,
    cam,
    paused,
    setPaused,
  } = useApp();

  // Low-frequency UI states ONLY — high-frequency audio clock never triggers full-tree re-renders!
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showCC, setShowCC] = useState(true);
  const [duration, setDuration] = useState(STORY_DURATION);
  const [audioErr, setAudioErr] = useState(false);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [subtitleIdx, setSubtitleIdx] = useState(-1);
  const [cueCommand, setCueCommand] = useState(null);

  // Ghost Cursor target state (animated smoothly at 60fps via rAF in GhostCursor — 0 React frame renders!)
  const [cursorTarget, setCursorTarget] = useState({
    visible: false,
    x: 0,
    y: 0,
    label: "",
    clickTick: 0,
  });

  const audioRef = useRef(null);
  const timeRef = useRef(0);
  const clockSubsRef = useRef(new Set());
  const lastCueRef = useRef(-1);
  const lastChapterRef = useRef(0);
  const lastSubRef = useRef(-1);
  const timersRef = useRef([]);
  const focusElRef = useRef(null);
  const seqRef = useRef(0);

  const subscribeTime = useCallback((fn) => {
    clockSubsRef.current.add(fn);
    fn(timeRef.current);
    return () => clockSubsRef.current.delete(fn);
  }, []);

  const broadcastTime = useCallback((t) => {
    timeRef.current = t;
    for (const fn of clockSubsRef.current) fn(t);
    const ch = activeChapterAt(t);
    if (ch !== lastChapterRef.current) {
      lastChapterRef.current = ch;
      setChapterIndex(ch);
    }
    const si = subtitleIndexAt(t);
    if (si !== lastSubRef.current) {
      lastSubRef.current = si;
      setSubtitleIdx(si);
    }
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((x) => x !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearFocus = useCallback(() => {
    if (focusElRef.current) {
      focusElRef.current.classList.remove("ghostFocus");
      focusElRef.current = null;
    }
  }, []);

  const pulseFocus = useCallback(
    (selector, autoClearMs = 1500) => {
      clearFocus();
      if (!selector) return;
      const el = document.querySelector(selector);
      if (!el) return;
      el.classList.add("ghostFocus");
      focusElRef.current = el;
      if (autoClearMs > 0) {
        schedule(() => {
          if (focusElRef.current === el) clearFocus();
        }, autoClearMs);
      }
    },
    [clearFocus, schedule],
  );

  const aimCursor = useCallback((cue, click = false) => {
    if (!cue || cue.hideCursor || !cue.target) {
      setCursorTarget((prev) => ({ ...prev, visible: false, label: "" }));
      return;
    }
    const hit = targetPoint(cue.target, cue.anchor || [0.85, 0.72]);
    if (!hit) return;
    setCursorTarget((prev) => ({
      visible: true,
      x: hit.x,
      y: hit.y,
      label: click ? cue.label || "" : "",
      clickTick: click ? prev.clickTick + 1 : prev.clickTick,
    }));
  }, []);

  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      const a = new Audio(STORY_AUDIO_SRC);
      a.preload = "auto";
      a.addEventListener("loadedmetadata", () => {
        if (Number.isFinite(a.duration) && a.duration > 10) {
          setDuration(a.duration);
        }
      });
      a.addEventListener("ended", () => {
        setPlaying(false);
        setEnded(true);
        setInterrupted(false);
        clearFocus();
        setCursorTarget((c) => ({ ...c, visible: false, label: "" }));
      });
      a.addEventListener("error", () => {
        setAudioErr(true);
        setPlaying(false);
      });
      audioRef.current = a;
    }
    return audioRef.current;
  }, [clearFocus]);

  // Apply a cue or full accumulated state cleanly in ONE atomic update (zero double-firing!)
  const applyTimelineState = useCallback(
    (acc, animateCursor = true) => {
      const cue = acc.cue;
      if (!cue) return;
      clearTimers();
      clearFocus();
      lastCueRef.current = acc.cueIndex;

      if (acc.model) switchModel(acc.model, acc.seed ?? 0);
      if (acc.variety) {
        const idx = core.index(acc.variety);
        if (idx >= 0) pick(idx);
      }
      if (acc.other) {
        const idx = core.index(acc.other);
        if (idx >= 0) setOther(idx);
      }

      const conceptIdx =
        typeof acc.concept === "string"
          ? terms.indexOf(acc.concept)
          : undefined;
      setCueCommand({
        seq: ++seqRef.current,
        s1Beat: acc.s1Beat,
        mapMode: acc.mapMode,
        wordBeat: acc.wordBeat,
        knnView: acc.knnView,
        knnMode: acc.knnMode,
        knnK: acc.knnK,
        gnnStep: acc.gnnStep,
        clusterView: acc.clusterView,
        anomBeat: acc.anomBeat,
        concept: conceptIdx >= 0 ? conceptIdx : undefined,
        showLdnd: acc.showLdnd,
        replayAlign: Boolean(cue.replayAlign),
        benchMetric: acc.benchMetric,
        benchFocus: acc.benchFocus,
        finale: acc.finale,
      });

      schedule(() => {
        if (cue.hideCursor || acc.finale) {
          setCursorTarget((prev) => ({ ...prev, visible: false, label: "" }));
          if (cue.focusEl) pulseFocus(cue.focusEl, 1300);
          return;
        }
        if (animateCursor && cue.target) {
          aimCursor(cue, false);
          if (cue.click) {
            schedule(() => {
              aimCursor(cue, true);
              pulseFocus(cue.focusEl || cue.target, 700);
            }, 300);
          } else if (cue.focusEl) {
            schedule(() => pulseFocus(cue.focusEl, 1300), 240);
          }
        } else if (cue.focusEl) {
          pulseFocus(cue.focusEl, 1100);
        }
      }, 90);
    },
    [
      clearTimers,
      clearFocus,
      core,
      pick,
      setOther,
      switchModel,
      cam,
      schedule,
      aimCursor,
      pulseFocus,
    ],
  );

  const seekTo = useCallback(
    (targetSec, autoPlay = null) => {
      const a = ensureAudio();
      const clamped = Math.max(0, Math.min(duration - 0.1, targetSec));
      a.currentTime = clamped;
      broadcastTime(clamped);
      setEnded(false);
      setInterrupted(false);

      const acc = stateAtTime(clamped);
      applyTimelineState(acc, autoPlay !== false);

      if (autoPlay === true) {
        a.play()
          .then(() => setPlaying(true))
          .catch(() => setAudioErr(true));
      } else if (autoPlay === false) {
        a.pause();
        setPlaying(false);
      }
    },
    [ensureAudio, duration, broadcastTime, applyTimelineState],
  );

  const startTour = useCallback(
    (fromStart = false) => {
      setAudioErr(false);
      setEnded(false);
      setInterrupted(false);
      if (viewMode !== "guided") setViewMode("guided");
      if (paused) setPaused(false);
      setOpen(true);

      const a = ensureAudio();
      a.muted = muted;

      const restart =
        fromStart || ended || a.currentTime >= duration - 0.5 || !open;
      if (restart) {
        a.currentTime = 0;
        lastCueRef.current = -1;
        lastChapterRef.current = 0;
        lastSubRef.current = -1;
        setChapterIndex(0);
        setSubtitleIdx(subtitleIndexAt(0));
        broadcastTime(0);
        setCursorTarget({
          visible: false,
          x: window.innerWidth * 0.62,
          y: window.innerHeight * 0.48,
          label: "",
          clickTick: 0,
        });
        schedule(() => applyTimelineState(stateAtTime(0), true), 120);
      } else {
        const acc = stateAtTime(a.currentTime);
        if (acc.cue && !acc.cue.hideCursor && !acc.finale) {
          aimCursor(acc.cue, false);
        }
      }

      a.play()
        .then(() => setPlaying(true))
        .catch(() => setAudioErr(true));
    },
    [
      viewMode,
      setViewMode,
      paused,
      setPaused,
      ensureAudio,
      muted,
      ended,
      duration,
      open,
      broadcastTime,
      schedule,
      applyTimelineState,
      aimCursor,
    ],
  );

  const pauseTour = useCallback(
    (byUser = false) => {
      clearTimers();
      audioRef.current?.pause();
      setPlaying(false);
      if (byUser) setInterrupted(true);
      setCursorTarget((c) => ({ ...c, visible: false, label: "" }));
    },
    [clearTimers],
  );

  const togglePlay = useCallback(() => {
    if (playing) pauseTour(false);
    else startTour(ended);
  }, [playing, pauseTour, startTour, ended]);

  const stopTour = useCallback(() => {
    clearTimers();
    clearFocus();
    const exitChapter =
      storyChapters[activeChapterAt(audioRef.current?.currentTime || 0)];
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    lastCueRef.current = -1;
    lastChapterRef.current = 0;
    lastSubRef.current = -1;
    timeRef.current = 0;
    setPlaying(false);
    setOpen(false);
    setEnded(false);
    setInterrupted(false);
    setChapterIndex(0);
    setSubtitleIdx(-1);
    setCursorTarget((c) => ({ ...c, visible: false, label: "" }));
    if (
      exitChapter?.route &&
      location.hash.slice(1).split("/")[0] !== exitChapter.route
    ) {
      location.hash = exitChapter.route;
    }
  }, [clearTimers, clearFocus]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  }, []);

  const jumpChapter = useCallback(
    (deltaOrIndex, absolute = false) => {
      const cur = activeChapterAt(timeRef.current);
      const nextIdx = absolute
        ? Math.max(0, Math.min(storyChapters.length - 1, deltaOrIndex))
        : Math.max(0, Math.min(storyChapters.length - 1, cur + deltaOrIndex));
      seekTo(storyChapters[nextIdx].start, playing || ended ? true : null);
    },
    [seekTo, playing, ended],
  );

  // Smooth rAF audio clock — notifies ONLY lightweight HUD subscribers, ZERO full-tree re-renders!
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const a = audioRef.current;
      if (a && !a.paused) {
        const t = a.currentTime;
        broadcastTime(t);
        const idx = activeCueIndexAt(t);
        if (idx >= 0 && idx !== lastCueRef.current) {
          applyTimelineState(stateAtTime(t), true);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, broadcastTime, applyTimelineState]);

  // Polite user takeover on physical canvas interaction / Escape / Space
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (!playing || !e.isTrusted) return;
      if (
        e.target.closest?.(
          ".cinemaBar, .cinemaNotice, .cinemaTopExit, .tourLaunchBtn, .tourSidebarBtn",
        )
      ) {
        return;
      }
      if (e.target.closest?.("canvas")) {
        pauseTour(true);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") stopTour();
      if (
        e.key === " " &&
        !["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(e.target.tagName)
      ) {
        e.preventDefault();
        togglePlay();
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, playing, pauseTour, stopTour, togglePlay]);

  useEffect(() => {
    document.documentElement.classList.toggle("tourActive", open);
    return () => document.documentElement.classList.remove("tourActive");
  }, [open]);

  useEffect(() => {
    if (open && (viewMode !== "guided" || story)) {
      stopTour();
    }
  }, [open, viewMode, story, stopTour]);

  useEffect(() => {
    return () => {
      clearTimers();
      clearFocus();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [clearTimers, clearFocus]);

  const value = useMemo(
    () => ({
      open,
      playing,
      ended,
      interrupted,
      muted,
      showCC,
      setShowCC,
      duration,
      audioErr,
      chapterIndex,
      subtitle: subtitleIdx >= 0 ? storySubtitles[subtitleIdx] : null,
      cueCommand,
      cursorTarget,
      subscribeTime,
      startTour,
      pauseTour,
      togglePlay,
      stopTour,
      seekTo,
      jumpChapter,
      toggleMute,
    }),
    [
      open,
      playing,
      ended,
      interrupted,
      muted,
      showCC,
      duration,
      audioErr,
      chapterIndex,
      subtitleIdx,
      cueCommand,
      cursorTarget,
      subscribeTime,
      startTour,
      pauseTour,
      togglePlay,
      stopTour,
      seekTo,
      jumpChapter,
      toggleMute,
    ],
  );

  return (
    <DirectorContext.Provider value={value}>
      {children}
    </DirectorContext.Provider>
  );
}

/* --- Physics-damped 60fps Ghost Cursor (0 React re-renders per frame, 0 top-left flash!) --- */
const GhostCursor = React.memo(function GhostCursor({ target, active }) {
  const elRef = useRef(null);
  const posRef = useRef({
    x: typeof window !== "undefined" ? window.innerWidth * 0.62 : 600,
    y: typeof window !== "undefined" ? window.innerHeight * 0.48 : 360,
    ready: false,
  });
  const goalRef = useRef({ x: posRef.current.x, y: posRef.current.y });
  const [clicking, setClicking] = useState(false);
  const [caption, setCaption] = useState("");
  const [flipLeft, setFlipLeft] = useState(false);
  const shown = Boolean(active && target.visible);

  useEffect(() => {
    if (!target.visible) return;
    goalRef.current = { x: target.x, y: target.y };
    if (!posRef.current.ready) {
      posRef.current = { x: target.x, y: target.y, ready: true };
      if (elRef.current) {
        elRef.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
      }
    }
    setFlipLeft(target.x > window.innerWidth - 170);
  }, [target.x, target.y, target.visible]);

  // Brief tactile click pulse + auto-fading minimal label
  useEffect(() => {
    if (!target.clickTick) return;
    setClicking(true);
    setCaption(target.label || "");
    const t1 = setTimeout(() => setClicking(false), 420);
    const t2 = setTimeout(() => setCaption(""), 1350);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [target.clickTick, target.label]);

  // Critically damped exponential glide at native 60fps directly on DOM transform
  useEffect(() => {
    if (!shown) return;
    let raf = 0;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(48, now - last);
      last = now;
      const alpha = 1 - Math.exp(-dt / 95);
      const p = posRef.current;
      const g = goalRef.current;
      p.x += (g.x - p.x) * alpha;
      p.y += (g.y - p.y) * alpha;
      if (elRef.current) {
        elRef.current.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      }
      if (Math.hypot(g.x - p.x, g.y - p.y) > 0.35) {
        raf = requestAnimationFrame(step);
      } else {
        p.x = g.x;
        p.y = g.y;
        if (elRef.current) {
          elRef.current.style.transform = `translate3d(${g.x}px, ${g.y}px, 0)`;
        }
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [shown, target.x, target.y]);

  return (
    <div
      ref={elRef}
      style={{
        transform: `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)`,
      }}
      className={
        "ghostCursor" +
        (shown ? "" : " off") +
        (clicking ? " clicking" : "") +
        (flipLeft ? " flipLeft" : "")
      }
      aria-hidden="true"
    >
      <svg
        className="ghostArrow"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
      >
        <path
          d="M4 3L10.4 20.5L13.3 13.7L20.1 10.8L4 3Z"
          fill="#F5F7FA"
          stroke="#030712"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>
      {shown && clicking && (
        <span className="ghostRipple" key={target.clickTick} />
      )}
      {shown && caption && <span className="ghostTag mono">{caption}</span>}
    </div>
  );
});

/* --- Isolated Ultra-Slim Control Bar (owns clock & drag-buffered scrubber!) --- */
const CinemaControlBar = React.memo(function CinemaControlBar({
  playing,
  ended,
  muted,
  showCC,
  setShowCC,
  duration,
  chapterIndex,
  subscribeTime,
  togglePlay,
  startTour,
  seekTo,
  jumpChapter,
  toggleMute,
}) {
  const [liveTime, setLiveTime] = useState(0);
  const [draftTime, setDraftTime] = useState(null);
  const draggingRef = useRef(false);
  const draftValRef = useRef(0);

  useEffect(() => {
    let lastUi = 0;
    return subscribeTime((t) => {
      if (draggingRef.current) return;
      const now = performance.now();
      if (now - lastUi > 95 || t === 0) {
        lastUi = now;
        setLiveTime(t);
      }
    });
  }, [subscribeTime]);

  const shownTime = draftTime ?? liveTime;
  const ch = storyChapters[chapterIndex] || storyChapters[0];

  const commitScrub = useCallback(
    (val) => {
      draggingRef.current = false;
      setDraftTime(null);
      setLiveTime(val);
      seekTo(val);
    },
    [seekTo],
  );

  const beginDrag = useCallback(() => {
    draggingRef.current = true;
    draftValRef.current = shownTime;
    const onUp = () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      if (draggingRef.current) commitScrub(draftValRef.current);
    };
    const onCancel = () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      draggingRef.current = false;
      setDraftTime(null);
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  }, [shownTime, commitScrub]);

  return (
    <aside
      className="cinemaBar"
      role="region"
      aria-label="Kontrol Cerita Interaktif"
    >
      <div
        className="cinemaHairlines"
        role="tablist"
        aria-label="8 Bab Cerita"
      >
        {storyChapters.map((item, k) => {
          const span = item.end - item.start;
          const fill =
            shownTime >= item.end
              ? 100
              : shownTime <= item.start
                ? 0
                : ((shownTime - item.start) / Math.max(0.1, span)) * 100;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={k === chapterIndex}
              className={
                "hairSeg" +
                (k === chapterIndex ? " active" : "") +
                (shownTime >= item.end ? " done" : "")
              }
              title={`0${item.num} · ${item.title}`}
              onClick={() => jumpChapter(k, true)}
            >
              <i style={{ width: fill + "%" }} />
            </button>
          );
        })}
      </div>

      <div className="cinemaRow">
        <div className="cinemaLeft">
          <button
            type="button"
            className="cPlayBtn"
            aria-label={ended ? "Putar ulang" : playing ? "Jeda" : "Putar"}
            onClick={() => (ended ? startTour(true) : togglePlay())}
          >
            {ended ? (
              <RotateCcw size={14} />
            ) : playing ? (
              <Pause size={14} />
            ) : (
              <Play size={14} />
            )}
          </button>
          <button
            type="button"
            className="cIconBtn"
            aria-label="Bab sebelumnya"
            title="Bab sebelumnya"
            disabled={chapterIndex <= 0}
            onClick={() => jumpChapter(-1)}
          >
            <SkipBack size={13} />
          </button>
          <button
            type="button"
            className="cIconBtn"
            aria-label="Bab berikutnya"
            title="Bab berikutnya"
            disabled={chapterIndex >= storyChapters.length - 1}
            onClick={() => jumpChapter(1)}
          >
            <SkipForward size={13} />
          </button>
          <span className="cChapterChip">
            <b className="mono">0{ch.num}</b> {ch.title}
          </span>
        </div>

        <input
          className="cScrub"
          type="range"
          aria-label="Garis waktu cerita"
          min={0}
          max={Math.floor(duration)}
          step={0.5}
          value={Math.min(duration, shownTime)}
          onPointerDown={beginDrag}
          onChange={(e) => {
            const val = +e.target.value;
            draftValRef.current = val;
            if (draggingRef.current) setDraftTime(val);
            else commitScrub(val);
          }}
        />

        <div className="cinemaRight">
          <span className="cClock mono">
            {formatClock(shownTime)} / {formatClock(duration)}
          </span>
          <button
            type="button"
            className={"cIconBtn" + (showCC ? " on" : "")}
            aria-label={showCC ? "Sembunyikan subtitle" : "Tampilkan subtitle"}
            title={showCC ? "Sembunyikan subtitle" : "Tampilkan subtitle"}
            onClick={() => setShowCC((v) => !v)}
          >
            <Captions size={13} />
          </button>
          <button
            type="button"
            className="cIconBtn"
            aria-label={muted ? "Aktifkan suara" : "Bisukan suara"}
            title={muted ? "Aktifkan suara" : "Bisukan suara"}
            onClick={toggleMute}
          >
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
        </div>
      </div>
    </aside>
  );
});

export function TourLaunchButton({ variant = "hero" }) {
  const dir = useDirector();
  if (!dir) return null;
  if (variant === "sidebar") {
    return (
      <button
        type="button"
        className={"tourSidebarBtn" + (dir.playing ? " live" : "")}
        onClick={() => (dir.open ? dir.togglePlay() : dir.startTour(true))}
      >
        {dir.playing ? <Pause size={15} /> : <Play size={15} />}
        <span>{dir.playing ? "Jeda Cerita" : "Putar Cerita"}</span>
        <i className="eqBars" aria-hidden="true">
          <b />
          <b />
          <b />
        </i>
      </button>
    );
  }
  return (
    <button
      type="button"
      className={"primary tourLaunchBtn" + (dir.playing ? " live" : "")}
      onClick={() => (dir.open ? dir.togglePlay() : dir.startTour(true))}
    >
      <span className="tourIconWrap" aria-hidden="true">
        {dir.playing ? <Pause size={18} /> : <Play size={18} />}
      </span>
      <span className="tourBtnText">
        <strong>{dir.playing ? "Cerita Berjalan" : "Putar Cerita"}</strong>
        <small>Cinema interaktif · suara narator · 3 mnt</small>
      </span>
      <i className="eqBars" aria-hidden="true">
        <b />
        <b />
        <b />
      </i>
    </button>
  );
}

export function StoryOverlay() {
  const dir = useDirector();
  if (!dir || !dir.open) return null;

  return (
    <>
      <StoryCinema
        chapterIndex={dir.chapterIndex}
        cueCommand={dir.cueCommand}
        playing={dir.playing}
        pauseTour={dir.pauseTour}
        stopTour={dir.stopTour}
        startTour={dir.startTour}
      />

      <GhostCursor target={dir.cursorTarget} active={dir.playing} />

      {dir.interrupted && !dir.playing && !dir.ended && (
        <div className="cinemaNotice">
          <span>Dijeda</span>
          <button type="button" onClick={dir.togglePlay}>
            <Play size={12} /> Lanjutkan
          </button>
        </div>
      )}

      {dir.audioErr && (
        <div className="cinemaNotice error">
          <span>Audio tertunda</span>
          <button type="button" onClick={() => dir.startTour(true)}>
            Putar lagi
          </button>
        </div>
      )}

      {dir.showCC && dir.subtitle && !dir.audioErr && (
        <div className="cinemaSubtitle" aria-live="polite">
          <p>{dir.subtitle.text}</p>
        </div>
      )}

      <CinemaControlBar
        playing={dir.playing}
        ended={dir.ended}
        muted={dir.muted}
        showCC={dir.showCC}
        setShowCC={dir.setShowCC}
        duration={dir.duration}
        chapterIndex={dir.chapterIndex}
        subscribeTime={dir.subscribeTime}
        togglePlay={dir.togglePlay}
        startTour={dir.startTour}
        seekTo={dir.seekTo}
        jumpChapter={dir.jumpChapter}
        toggleMute={dir.toggleMute}
      />
    </>
  );
}
