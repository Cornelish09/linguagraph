import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
  RotateCcw,
  Sparkles,
  Captions,
} from "lucide-react";
import { useApp } from "./store";
import { terms } from "./science.mjs";
import {
  STORY_AUDIO_SRC,
  STORY_DURATION,
  storyChapters,
  storyCues,
  activeChapterAt,
  activeSubtitleAt,
  activeCueIndexAt,
  formatClock,
} from "./director.mjs";
import StoryCinema from "./cinema.jsx";

const DirectorContext = createContext(null);
export const useDirector = () => useContext(DirectorContext);

function visibleRect(selector) {
  if (!selector) return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return null;
  return { el, rect: r };
}

function centerOf(rect) {
  return {
    x: Math.max(28, Math.min(window.innerWidth - 28, rect.left + rect.width * 0.5)),
    y: Math.max(28, Math.min(window.innerHeight - 28, rect.top + rect.height * 0.5)),
  };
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

  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showCC, setShowCC] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(STORY_DURATION);
  const [audioErr, setAudioErr] = useState(false);
  const [cueCommand, setCueCommand] = useState(null);

  const [cursor, setCursor] = useState({
    visible: false,
    x: 0,
    y: 0,
    label: "",
    clicking: false,
    rippleKey: 0,
  });

  const audioRef = useRef(null);
  const lastCueRef = useRef(-1);
  const timersRef = useRef([]);
  const highlightElRef = useRef(null);
  const seqRef = useRef(0);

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

  const clearHighlight = useCallback(() => {
    if (highlightElRef.current) {
      highlightElRef.current.classList.remove("ghostSpotlight");
      highlightElRef.current = null;
    }
  }, []);

  const applyHighlight = useCallback(
    (selector) => {
      clearHighlight();
      if (!selector) return;
      const el = document.querySelector(selector);
      if (el) {
        el.classList.add("ghostSpotlight");
        highlightElRef.current = el;
      }
    },
    [clearHighlight],
  );

  const moveGhostTo = useCallback((selector, label, click = false) => {
    const found = visibleRect(selector);
    if (!found) {
      setCursor((prev) => ({
        ...prev,
        visible: true,
        label: label || prev.label,
        clicking: false,
      }));
      return false;
    }
    const { x, y } = centerOf(found.rect);
    setCursor((prev) => ({
      visible: true,
      x,
      y,
      label: label || prev.label,
      clicking: click,
      rippleKey: click ? prev.rippleKey + 1 : prev.rippleKey,
    }));
    return true;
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
        clearHighlight();
        setCursor((c) => ({ ...c, visible: false, clicking: false }));
      });
      a.addEventListener("error", () => {
        setAudioErr(true);
        setPlaying(false);
      });
      audioRef.current = a;
    }
    return audioRef.current;
  }, [clearHighlight]);

  const executeCue = useCallback(
    (index) => {
      const cue = storyCues[index];
      if (!cue) return;
      clearTimers();
      lastCueRef.current = index;

      if (cue.model) switchModel(cue.model, cue.seed ?? 0);
      if (cue.variety) {
        const idx = core.index(cue.variety);
        if (idx >= 0) pick(idx);
      }
      if (cue.other) {
        const idx = core.index(cue.other);
        if (idx >= 0) setOther(idx);
      }

      const conceptIdx =
        typeof cue.concept === "string" ? terms.indexOf(cue.concept) : undefined;
      const cmd = {
        seq: ++seqRef.current,
        knnMode: cue.knnMode,
        knnK: cue.knnK,
        gnnStep: cue.gnnStep,
        concept: conceptIdx >= 0 ? conceptIdx : undefined,
        showLdnd: cue.showLdnd,
        replayAlign: cue.replayAlign,
        benchMetric: cue.benchMetric,
        finale: cue.finale,
      };
      setCueCommand(cmd);

      // Glide Ghost Cursor onto the exact on-screen Cinema element, then ripple & highlight!
      schedule(() => {
        if (cue.camAction && cam.current) {
          if (cue.camAction === "reset") cam.current.reset();
          else if (cue.camAction === "rotate") cam.current.rotate();
          else if (cue.camAction === "center" && cue.variety) {
            const idx = core.index(cue.variety);
            if (idx >= 0) cam.current.center(idx);
          }
        }
        if (cue.target) {
          moveGhostTo(cue.target, cue.label, false);
          if (cue.click) {
            schedule(() => {
              moveGhostTo(cue.target, cue.label, true);
              if (cue.highlight) applyHighlight(cue.highlight);
              else clearHighlight();
            }, 340);
          } else {
            if (cue.highlight) applyHighlight(cue.highlight);
            else clearHighlight();
          }
        } else {
          if (cue.highlight) applyHighlight(cue.highlight);
          else clearHighlight();
        }
      }, 110);
    },
    [
      clearTimers,
      core,
      pick,
      setOther,
      switchModel,
      cam,
      schedule,
      moveGhostTo,
      applyHighlight,
      clearHighlight,
    ],
  );

  const seekTo = useCallback(
    (targetSec, autoPlay = null) => {
      const a = ensureAudio();
      const clamped = Math.max(0, Math.min(duration - 0.1, targetSec));
      a.currentTime = clamped;
      setTime(clamped);
      setEnded(false);
      setInterrupted(false);

      const idx = activeCueIndexAt(clamped);
      if (idx >= 0) {
        // Apply chapter opening state first if jumping mid-chapter, then active cue
        const ch = storyCues[idx].chapter;
        const firstInCh = storyCues.findIndex((c) => c.chapter === ch);
        if (firstInCh >= 0 && firstInCh !== idx) {
          executeCue(firstInCh);
          schedule(() => executeCue(idx), 150);
        } else {
          executeCue(idx);
        }
      }
      if (autoPlay === true) {
        a.play()
          .then(() => setPlaying(true))
          .catch(() => setAudioErr(true));
      } else if (autoPlay === false) {
        a.pause();
        setPlaying(false);
      }
    },
    [ensureAudio, duration, executeCue, schedule],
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

      const restart = fromStart || ended || a.currentTime >= duration - 0.5 || !open;
      if (restart) {
        a.currentTime = 0;
        setTime(0);
        lastCueRef.current = -1;
        setCursor({
          visible: true,
          x: window.innerWidth * 0.55,
          y: window.innerHeight * 0.45,
          label: "Memulai Tur Cerita",
          clicking: false,
          rippleKey: 1,
        });
        schedule(() => executeCue(0), 160);
      } else {
        const idx = activeCueIndexAt(a.currentTime);
        if (idx >= 0) {
          moveGhostTo(storyCues[idx].target, storyCues[idx].label, false);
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
      schedule,
      executeCue,
      moveGhostTo,
    ],
  );

  const pauseTour = useCallback(
    (byUser = false) => {
      clearTimers();
      audioRef.current?.pause();
      setPlaying(false);
      if (byUser) setInterrupted(true);
      setCursor((c) => ({ ...c, clicking: false }));
    },
    [clearTimers],
  );

  const togglePlay = useCallback(() => {
    if (playing) pauseTour(false);
    else startTour(ended);
  }, [playing, pauseTour, startTour, ended]);

  const stopTour = useCallback(() => {
    clearTimers();
    clearHighlight();
    const exitChapter = storyChapters[activeChapterAt(audioRef.current?.currentTime || 0)];
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    lastCueRef.current = -1;
    setPlaying(false);
    setOpen(false);
    setEnded(false);
    setInterrupted(false);
    setTime(0);
    setCursor((c) => ({ ...c, visible: false, clicking: false }));
    if (exitChapter?.route && location.hash.slice(1).split("/")[0] !== exitChapter.route) {
      location.hash = exitChapter.route;
    }
  }, [clearTimers, clearHighlight]);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  }, []);

  const jumpChapter = useCallback(
    (deltaOrIndex, absolute = false) => {
      const cur = activeChapterAt(time);
      const nextIdx = absolute
        ? Math.max(0, Math.min(storyChapters.length - 1, deltaOrIndex))
        : Math.max(0, Math.min(storyChapters.length - 1, cur + deltaOrIndex));
      seekTo(storyChapters[nextIdx].start, playing || ended ? true : null);
    },
    [time, seekTo, playing, ended],
  );

  // Sync audio playback time -> cues & UI readout
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let lastPaint = 0;
    const tick = (now) => {
      const a = audioRef.current;
      if (a && !a.paused) {
        const t = a.currentTime;
        if (now - lastPaint > 80) {
          setTime(t);
          lastPaint = now;
        }
        const idx = activeCueIndexAt(t);
        if (idx >= 0 && idx !== lastCueRef.current) {
          executeCue(idx);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, executeCue]);

  // Polite user takeover on physical canvas drag / Escape / Space
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (!playing || !e.isTrusted) return;
      if (e.target.closest?.(".cinemaBar, .cinemaNotice, .tourLaunchBtn, .tourSidebarBtn")) {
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

  // Lock body scroll cleanly while Cinema Stage is open
  useEffect(() => {
    document.documentElement.classList.toggle("tourActive", open);
    return () => document.documentElement.classList.remove("tourActive");
  }, [open]);

  // Stop cleanly if user leaves Mode Cerita or goes back to Discover
  useEffect(() => {
    if (open && (viewMode !== "guided" || story)) {
      stopTour();
    }
  }, [open, viewMode, story, stopTour]);

  useEffect(() => {
    return () => {
      clearTimers();
      clearHighlight();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [clearTimers, clearHighlight]);

  const value = {
    open,
    playing,
    ended,
    interrupted,
    muted,
    showCC,
    setShowCC,
    time,
    duration,
    audioErr,
    cursor,
    cueCommand,
    chapterIndex: activeChapterAt(time),
    subtitle: activeSubtitleAt(time),
    startTour,
    pauseTour,
    togglePlay,
    stopTour,
    seekTo,
    jumpChapter,
    toggleMute,
  };

  return (
    <DirectorContext.Provider value={value}>
      {children}
    </DirectorContext.Provider>
  );
}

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
        <span>{dir.playing ? "Jeda Tur Cerita" : "Putar Tur Cerita"}</span>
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
        <strong>
          {dir.playing ? "Tur Cerita Berjalan" : "Putar Tur Cerita"}
        </strong>
        <small>Cinema interaktif + suara narator · 3 mnt</small>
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
  const {
    playing,
    ended,
    interrupted,
    muted,
    showCC,
    setShowCC,
    time,
    duration,
    audioErr,
    cursor,
    chapterIndex,
    subtitle,
    togglePlay,
    startTour,
    stopTour,
    seekTo,
    jumpChapter,
    toggleMute,
  } = dir;

  const ch = storyChapters[chapterIndex] || storyChapters[0];

  return (
    <>
      <StoryCinema director={dir} />

      {/* Animated Ghost Cursor & Click Ripple */}
      {cursor.visible && playing && (
        <div
          className={"ghostCursor" + (cursor.clicking ? " clicking" : "")}
          style={{
            transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
          }}
          aria-hidden="true"
        >
          <svg
            className="ghostArrow"
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
          >
            <path
              d="M4 3L11.8 24.2L15.1 15.8L23.5 12.5L4 3Z"
              fill="#60A5FF"
              stroke="#F5F7FA"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
          {cursor.clicking && (
            <span className="ghostRipple" key={cursor.rippleKey} />
          )}
          {cursor.label && (
            <span className="ghostTag">
              <Sparkles size={12} /> {cursor.label}
            </span>
          )}
        </div>
      )}

      {/* Polite top-center takeover / error pill (never covers bottom stage) */}
      {interrupted && !playing && !ended && (
        <div className="cinemaNotice">
          <span>Dijeda — eksplorasi bebas di layar</span>
          <button type="button" onClick={togglePlay}>
            <Play size={13} /> Lanjutkan
          </button>
        </div>
      )}
      {audioErr && (
        <div className="cinemaNotice error">
          <span>Audio belum bisa diputar otomatis</span>
          <button type="button" onClick={() => startTour(true)}>
            Putar lagi
          </button>
        </div>
      )}

      {/* Clean movie-grade floating subtitle (NO bulky card box!) */}
      {showCC && subtitle && !audioErr && (
        <div className="cinemaSubtitle" aria-live="polite">
          <span>{subtitle.text}</span>
        </div>
      )}

      {/* Ultra-slim 44px Cinema Control Pill with 8 hairline chapter bars */}
      <aside
        className="cinemaBar"
        role="region"
        aria-label="Kontrol Cinema Tur Cerita"
      >
        <div className="cinemaHairlines" role="tablist" aria-label="8 Bab Tur Cerita">
          {storyChapters.map((item, k) => {
            const span = item.end - item.start;
            const fill =
              time >= item.end
                ? 100
                : time <= item.start
                  ? 0
                  : ((time - item.start) / Math.max(0.1, span)) * 100;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={k === chapterIndex}
                className={
                  "hairSeg" +
                  (k === chapterIndex ? " active" : "") +
                  (time >= item.end ? " done" : "")
                }
                title={`${item.num}. ${item.title}`}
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
                <RotateCcw size={15} />
              ) : playing ? (
                <Pause size={15} />
              ) : (
                <Play size={15} />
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
              <SkipBack size={14} />
            </button>
            <button
              type="button"
              className="cIconBtn"
              aria-label="Bab berikutnya"
              title="Bab berikutnya"
              disabled={chapterIndex >= storyChapters.length - 1}
              onClick={() => jumpChapter(1)}
            >
              <SkipForward size={14} />
            </button>
            <span className="cChapterChip">
              <b>{ch.num}/8</b> {ch.title}
            </span>
          </div>

          <input
            className="cScrub"
            type="range"
            aria-label="Garis waktu audio"
            min={0}
            max={Math.floor(duration)}
            step={0.5}
            value={Math.min(duration, time)}
            onChange={(e) => seekTo(+e.target.value)}
          />

          <div className="cinemaRight">
            <span className="cClock mono">
              {formatClock(time)} / {formatClock(duration)}
            </span>
            <button
              type="button"
              className={"cIconBtn" + (showCC ? " on" : "")}
              aria-label={showCC ? "Sembunyikan subtitle" : "Tampilkan subtitle"}
              title={showCC ? "Sembunyikan subtitle" : "Tampilkan subtitle"}
              onClick={() => setShowCC((v) => !v)}
            >
              <Captions size={14} />
            </button>
            <button
              type="button"
              className="cIconBtn"
              aria-label={muted ? "Aktifkan suara" : "Bisukan suara"}
              title={muted ? "Aktifkan suara" : "Bisukan suara"}
              onClick={toggleMute}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            <button
              type="button"
              className="cExitBtn"
              aria-label="Keluar dari Tur Cerita"
              title="Eksplorasi bebas (Esc)"
              onClick={stopTour}
            >
              <X size={14} /> <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
