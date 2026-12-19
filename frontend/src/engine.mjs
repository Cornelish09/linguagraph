import { renderer } from "./render.mjs";
import { clean, fmt, tint } from "./science.mjs";
import { Color, SRGBColorSpace } from "three";
const PI = Math.PI,
  rad = PI / 180,
  clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b)),
  lerp = (a, b, t) => a + (b - a) * t;
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const selectedBlue = [0.24, 0.78, 1],
  neighborBlue = [0.11, 0.37, 1];
const blue = [0.041, 0.31, 1],
  bright = [0.12, 0.64, 1],
  ice = [0.57, 0.84, 1],
  white = [0.83, 0.93, 1];
const colors = new Map();
function color(k) {
  if (!colors.has(k))
    colors.set(
      k,
      new Color()
        .setHSL(
          ((k * 137.508 + 68) % 360) / 360,
          0.91,
          [0.69, 0.58, 0.79][k % 3],
        )
        .toArray(),
    );
  return colors.get(k);
}
function normalise(points, show) {
  const view = show?.size > 1 ? [...show].map((j) => points[j]) : points;
  const center = [0, 1, 2].map(
    (k) =>
      (Math.min(...view.map((p) => p[k])) +
        Math.max(...view.map((p) => p[k]))) /
      2,
  );
  const shifted = points.map((p) => p.map((x, k) => x - center[k]));
  const s = Math.max(
    ...shifted
      .filter((_, j) => !show || show.size < 2 || show.has(j))
      .map(([x, y, z]) => Math.hypot(x, y, z)),
    1e-9,
  );
  return shifted.map((p) => p.map((x) => x / s));
}
const initial = () => ({ zoom: 1, dx: 0, dy: 0, yaw: 0, pitch: 0 });
export function engine(host, canvas, level, data, lost) {
  const { nodes, layout, index } = data,
    n = nodes.length;
  const flat = level === "2D",
    topo = normalise(layout);
  const intro = [index("MINANGKABAU"), index("MALANG"), index("BALI")].filter(
    (x) => x >= 0,
  );
  let labels = Array.from(host.querySelectorAll(".tag")),
    targetRing = host.querySelector(".targetRing"),
    tooltip = host.querySelector(".tip");
  const ranks = nodes
    .map((n) => n.index)
    .sort((a, b) => data.by[b].length - data.by[a].length);
  const coords = nodes.map(() => ({ x: 0, y: 0, z: 0, a: 0 })),
    prev = nodes.map(() => ({})),
    prevG = {};
  let S,
    frame = 0,
    dead = false,
    moving = false,
    prevGeo = false,
    start = 0,
    then = 0,
    entered = 0,
    auto = 0,
    ratio = 1,
    zooming = false;
  let hover = -1,
    hoverEdge = null,
    down = null,
    cam = initial(),
    goal = initial(),
    adj = new Set(),
    space = topo,
    seedTime = 0,
    frameBox = { cx: 0, cy: 0 };
  const draw = renderer(canvas, level, wake, lost);
  const globe = { x: 0, y: 0, r: 1, a: 0, lat: 0, lon: 0, tilt: 0 };
  function wake() {
    if (!frame && !dead && !document.hidden && S)
      frame = requestAnimationFrame(paint);
  }
  function copy() {
    coords.forEach((p, i) => Object.assign(prev[i], p));
    Object.assign(prevG, globe);
    prevGeo = !!S?.geo;
    start = performance.now();
    moving = true;
  }
  function update(next) {
    if (!next) {
      S = null;
      return;
    }
    const sceneChange = !S || S.key !== next.key;
    const selectionChange = S?.i !== next.i;
    const topology = S?.edges !== next.edges;
    const focusChange = Boolean(S && S.focus !== next.focus);
    const pairChange = Boolean(
      next.cinema &&
        (S?.cinemaPair?.[0] !== next.cinemaPair?.[0] ||
          S?.cinemaPair?.[1] !== next.cinemaPair?.[1] ||
          S?.cinemaPairMode !== next.cinemaPairMode),
    );
    const camGoalChange = Boolean(
      next.cinema &&
        next.camGoal &&
        (!S?.camGoal ||
          S.camGoal.yaw !== next.camGoal.yaw ||
          S.camGoal.pitch !== next.camGoal.pitch ||
          S.camGoal.zoom !== next.camGoal.zoom),
    );
    if (!S) {
      entered = performance.now();
      auto = 0;
    }
    if (
      sceneChange ||
      selectionChange ||
      topology ||
      focusChange ||
      pairChange ||
      S?.step !== next.step ||
      S?.plane !== next.plane ||
      S?.points !== next.points ||
      S?.show !== next.show
    ) {
      const cinemaStepOnly =
        next.cinema &&
        S &&
        !sceneChange &&
        !selectionChange &&
        !topology &&
        !focusChange &&
        S.show === next.show &&
        S.points === next.points &&
        S.plane === next.plane &&
        S.step !== next.step;
      const cinemaGeoOnly =
        next.cinema &&
        S &&
        !sceneChange &&
        S.geo &&
        next.geo &&
        S.opening === next.opening;
      const fixedLayout =
        cinemaGeoOnly ||
        (S &&
          !sceneChange &&
          !focusChange &&
          !next.story &&
          !next.focus &&
          S.show === next.show &&
          S.points === next.points &&
          S.plane === next.plane) ||
        (cinemaStepOnly && (S.step < 4) === (next.step < 4));
      if (!S) moving = false;
      else if (!fixedLayout) copy();
      if (sceneChange || selectionChange || S?.show !== next.show) {
        const point = coords[next.i];
        if (next.cinema) {
          if (sceneChange && !next.camGoal) goal = initial();
        } else if (
          sceneChange ||
          next.focus ||
          S?.show !== next.show ||
          point.x < 45 ||
          point.x > canvas.clientWidth - 30 ||
          point.y < 45 ||
          point.y > canvas.clientHeight - 70
        ) {
          if (fixedLayout) copy();
          goal = initial();
          cam = { ...goal };
        }
        hover = -1;
        hoverEdge = null;
        tooltip.hidden = true;
      }
      if (topology) {
        hoverEdge = null;
        tooltip.hidden = true;
      }
      if (
        sceneChange ||
        topology ||
        selectionChange ||
        pairChange ||
        focusChange ||
        S?.step !== next.step
      )
        seedTime = performance.now();
      adj = new Set(
        next.edges
          .filter((e) => e.source === next.i || e.target === next.i)
          .map((e) => (e.source === next.i ? e.target : e.source)),
      );
      space =
        next.points || next.show
          ? normalise(next.points || layout, next.show)
          : topo;
    }
    if (next.cinema && next.camGoal && (sceneChange || camGoalChange)) {
      goal = { ...initial(), ...next.camGoal };
    }
    S = next;
    wake();
  }
  function paint(now) {
    frame = 0;
    if (!S || dead || document.hidden) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const {
      hero,
      story,
      geo,
      focus,
      i,
      edges,
      show,
      groups,
      reduced,
      paused,
      pulse,
      marks,
      plane,
    } = S;
    const still = reduced || paused;
    const dt = Math.min(45, now - then);
    then = now;
    if (!still) auto += dt;
    const camTau = S.cinema && !down ? 320 : 70;
    let settling = false;
    for (const k in goal) {
      if (Math.abs(cam[k] - goal[k]) > 0.0001) {
        cam[k] = lerp(cam[k], goal[k], still ? 1 : 1 - Math.exp(-dt / camTau));
        settling = true;
      } else cam[k] = goal[k];
    }
    if (!settling) zooming = false;
    const t =
      still || !moving
        ? 1
        : ease(clamp((now - start) / (story ? 920 : S.cinema ? 960 : 580)));
    if (t >= 1) moving = false;
    const birth = still || !hero ? 1 : clamp((now - entered) / 1460);
    const opening = 1 - ease(birth);
    const mobile = story && w < 740;
    const small = Math.min(w, h);
    const drift =
      (story || (S.cinema && (S.opening || !S.geo))) &&
      !still &&
      !down &&
      !hovering()
        ? Math.sin(auto * (S.cinema ? 0.0002 : 0.00031)) *
          (S.cinema ? (S.opening ? 0.018 : 0.03) : 0.042)
        : 0;
    const { yaw, pitch, dx, dy, zoom } = cam;
    let cx =
        w *
        (story && !mobile
          ? 0.713
          : S.cinema && !S.opening && w >= 860
            ? 0.39
            : 0.5),
      cy = h * (mobile ? 0.326 : S.cinema ? 0.48 : 0.51);
    const parallax =
      story && !still ? clamp(scrollY / h - S.chapter, -1, 1) : 0;
    cy -= parallax * h * 0.08;
    const r =
      (hero
        ? mobile
          ? w * 1.21
          : Math.min(w * 1.02, h * 1.3)
        : mobile
          ? w * 0.98
          : Math.min(w * (story ? 0.68 : 1.03), h * 1.4)) *
      zoom *
      (1 + opening * 0.24);
    const target = {
      x: (hero ? w * (mobile ? 0.55 : 0.83) : cx) + dx,
      y:
        (hero && !flat ? (mobile ? h * 0.293 + r * 0.71 : r + h * 0.11) : cy) +
        dy,
      r,
      lat: clamp((hero && !flat ? -45 : -3) * rad + pitch, -1.47, 1.47),
      lon: (hero && !mobile ? 125 : 118) * rad + yaw + drift + opening * 0.16,
      tilt: flat ? 0 : hero ? 0.045 : 0.035,
      a: geo ? 1 : 0,
    };
    // Frame the same geographic projection across the introductory spread.
    // The responsive layout stacks the map under the text on small screens.
    const wideMap =
      S.opening &&
      (getComputedStyle(host).position === "absolute" ||
        (S.cinema && w >= 860));
    if (S.opening) {
      const wide = wideMap;
      target.r = Math.min(w * (wide ? 0.59 : 1), h * 1.61) * zoom;
      target.x = w * (wide ? 0.745 : 0.5) + dx;
      target.y = h * 0.52 + dy;
      if (!flat) {
        target.y += target.r * 0.71;
        target.lat = clamp(-48 * rad + pitch, -1.47, 1.47);
        target.tilt = 0.09;
      }
    }
    if (flat && hero) {
      target.x = cx;
      target.lat = -2 * rad;
      target.r = Math.min(w * 0.88, h * 1.03) * zoom;
    }
    if (!geo && t < 1) {
      for (const k in target) if (k !== "a") target[k] = prevG[k];
      target.r *= 1 + t * 0.18;
    }
    for (const k in target)
      globe[k] = t === 1 ? target[k] : lerp(prevG[k], target[k], t);
    const g = globe,
      ct = Math.cos(g.tilt),
      st = Math.sin(g.tilt),
      cp = Math.cos(g.lat),
      sp = Math.sin(g.lat);
    const network = S.network && !focus;
    const reveal = still || !network ? 1 : ease(clamp((now - entered) / 860));
    const ry =
        flat || plane
          ? 0
          : yaw +
            drift +
            parallax * 0.34 +
            (network ? 0.82 - (1 - reveal) * 0.46 : 0),
      rx = flat || plane ? 0 : pitch + (network ? -0.2 : 0.1);
    const ca = Math.cos(ry),
      sa = Math.sin(ry),
      cb = Math.cos(rx),
      sb = Math.sin(rx);
    if (S.reading && focus) cy = h * 0.5 + (w <= 455 ? 39 : 12);
    else if (focus && !story) cy = h * (S.lab ? 0.455 : 0.48);
    let size =
      Math.min(
        w * (story && !mobile ? 0.31 : S.cinema && w >= 860 ? 0.36 : 0.49),
        h * (mobile ? 0.215 : S.cinema ? 0.41 : 0.455),
      ) * zoom;
    frameBox.cx = cx;
    frameBox.cy = cy;
    // Fit a single uniformly scaled projection. Preserve the relative geometry
    // and manual pan/zoom even when rotating a long, narrow branch.
    if (network) {
      let x0 = Infinity,
        y0 = Infinity,
        x1 = -Infinity,
        y1 = -Infinity;
      for (let j = 0; j < n; j++) {
        if (show && !show.has(j)) continue;
        const [a, b, c] = space[j],
          zz = c * ca - a * sa;
        const scale = flat ? 1 : 1 + 0.18 * (zz * cb + b * sb);
        const x = (a * ca + c * sa) * scale,
          y = (b * cb - zz * sb) * scale;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      if (Number.isFinite(x0)) {
        const compact = w < 520;
        const top = S.reading ? (w <= 455 ? 123 : 80) : compact ? 74 : 42,
          bottom = S.reading ? 65 : compact ? 82 : 106;
        const left = compact ? 20 : 84,
          right = compact ? 20 : 46;
        size =
          Math.min(
            (w - left - right) / Math.max(0.45, x1 - x0),
            Math.max(80, h - top - bottom) / Math.max(0.42, y1 - y0),
          ) *
          zoom *
          (0.83 + 0.17 * reveal);
        frameBox.cx = (w + left - right) / 2;
        frameBox.cy = (h + top - bottom) / 2;
        cx = frameBox.cx - (size * (x0 + x1)) / 2;
        cy = frameBox.cy + (size * (y0 + y1)) / 2;
      }
    } else if (S.network && !S.reading) {
      cy = h * 0.46;
      frameBox.cy = cy;
    }
    const narrow = w < 540;
    const focusXScale = story ? (mobile ? 0.88 : 1) : narrow ? 0.84 : 1.12;
    const focusYScale = S.lab ? (narrow ? 0.82 : 0.84) : narrow ? 0.84 : 0.9;
    let ring = 0;
    for (let j = 0; j < n; j++) {
      const p = coords[j],
        node = nodes[j];
      let x,
        y,
        z = 0,
        alpha = show && !show.has(j) ? 0 : 1;
      if (geo) {
        const dl = node.lon * rad - g.lon,
          lat = node.lat * rad;
        const xx = flat ? dl : Math.sin(dl) * Math.cos(lat);
        const yy = flat
          ? lat - g.lat
          : Math.sin(lat) * cp - Math.cos(dl) * Math.cos(lat) * sp;
        z = flat ? 1 : Math.sin(lat) * sp + Math.cos(dl) * Math.cos(lat) * cp;
        x = g.x + g.r * (xx * ct - yy * st);
        y = g.y - g.r * (xx * st + yy * ct);
        if (z < 0) alpha = 0;
      } else {
        let [a, b, c] = space[j];
        const local = focus && (adj.has(j) || j === i);
        if (local && !S.reading) {
          const angle = 2 * PI * (ring / Math.max(1, adj.size)) + 0.25;
          const dist =
            j === i
              ? 0
              : (0.64 + 0.11 * Math.sin(ring * 17)) *
                (S.lab && S.step >= 4 ? 0.82 : 1);
          a = Math.cos(angle) * dist * focusXScale;
          b = Math.sin(angle) * dist * focusYScale;
          c = j === i ? 0 : 0.24 * Math.sin(angle * 3);
          if (j !== i) ring++;
        } else if (focus && S.reading && !local) {
          alpha *= 0.24;
          a *= 2.45;
          b *= 2.55;
        } else if (focus && !local) {
          alpha *= S.network ? 0.085 : 0.4;
          a *= 1.38;
          b *= 1.38;
        }
        const xx = a * ca + c * sa,
          zz = c * ca - a * sa,
          yy = b * cb - zz * sb;
        z = flat || plane ? 0 : zz * cb + b * sb;
        const s = size * (1 + 0.18 * z);
        x = cx + dx + xx * s;
        y = cy + dy - yy * s;
        if (local && S.reading) {
          const angle = PI / 2 + (2 * PI * ring) / Math.max(1, adj.size) + ry;
          const radius = j === i ? 0 : zoom;
          x = cx + dx + Math.cos(angle) * radius * w * 0.31;
          y =
            cy +
            dy -
            Math.sin(angle) *
              radius *
              Math.max(43, (h - (w <= 455 ? 258 : 203)) * 0.435) *
              Math.max(0.68, Math.cos(0.65 * rx));
          if (j !== i) ring++;
        }
      }
      if (S.lab && S.step === 0 && j !== i) alpha *= 0.18;
      if (t < 1 && !(S.cinema && prevGeo && geo)) {
        const f = ease(clamp(t * 1.13 - (0.13 * (j % 23)) / 22));
        x = lerp(prev[j].x, x, f);
        y = lerp(prev[j].y, y, f) - Math.sin(f * PI) * 0.07 * small;
        alpha = lerp(prev[j].a, alpha, f);
      }
      p.x = x;
      p.y = y;
      p.z = z;
      p.a = alpha * clamp((birth - (0.34 * (node.lon - 94)) / 50) * 3);
      if (network) p.a *= clamp(reveal * 3 - (j % 13) / 13);
    }
    draw.begin(w, h, globe, edges.length, n, S.reading ? 1 : 0);
    const localView = S.network && focus;
    const active = hover >= 0 ? hover : i;
    const age = still ? 1 : clamp((now - seedTime) / 910);
    const traveling = pulse && !still;
    for (let m = 0; m < edges.length; m++) {
      const e = edges[m],
        central = e.target === i || e.source === i,
        hot =
          e === hoverEdge ||
          e === S.selectedEdge ||
          e.target === active ||
          e.source === active;
      let a = coords[e.source],
        b = coords[e.target];
      if (a.a * b.a < 0.001 || (S.hideEdges && !hot)) continue;
      if (e.source === i) {
        const tmp = a;
        a = b;
        b = tmp;
      }
      const opacity =
        (S.opening && !hot
          ? 0.26 + 0.38 * e.weight
          : S.cinema && S.cinemaPair
            ? 0.055
            : hot && !hero
              ? 0.99
              : focus
                ? 0.4
                : geo
                  ? 0.13 + e.weight * 0.16
                  : network
                    ? hover >= 0 || hoverEdge
                      ? 0.08
                      : 0.24 + 0.38 * e.weight
                    : 0.17 + 0.39 * e.weight) *
        (focus && !central ? 0.85 : 1) *
        Math.min(a.a, b.a);
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      if (S.reading) {
        const lit = central || e === S.selectedEdge || e === hoverEdge;
        const ink =
          e === hoverEdge || e === S.selectedEdge ? white : lit ? bright : blue;
        const strength = Math.min(a.a, b.a);
        draw.line(
          a.x,
          a.y,
          b.x,
          b.y,
          ink,
          (lit ? 0.98 : focus ? 0.29 : 0.26) * strength,
        );
        if (lit && length > 0) {
          for (const offset of [-2, -1, -0.5, 0.5, 1, 2]) {
            const u = (offset * dy) / length,
              v = (-offset * dx) / length;
            draw.line(
              a.x + u,
              a.y + v,
              b.x + u,
              b.y + v,
              ink,
              (strength * 0.26) / Math.abs(offset),
            );
          }
        }
        continue;
      }
      const lift = Math.min(length * 0.183, small * 0.17) * g.a;
      const segments = g.a > 0.01 && length > 13 ? draw.steps : 1;
      const life = still
        ? 1
        : hero
          ? clamp((birth - 0.19 - (0.45 * (m % 31)) / 30) * 3.1)
          : network && reveal < 1
            ? clamp((reveal - 0.15 - (m % 13) * 0.02) * 1.8)
            : (S.reveal || (S.lab && S.step === 1)) && central
              ? clamp(age * 2 - (m % 7) / 7)
              : 1;
      const ink =
        e === hoverEdge || e === S.selectedEdge
          ? white
          : localView && central
            ? [0.23, 0.74, 1]
            : hot && !hero
              ? network
                ? ice
                : bright
              : blue;
      let x = a.x,
        y = a.y;
      for (let f = 1; f <= segments; f++) {
        const v = (f / segments) * life;
        const X = a.x + dx * v,
          Y = a.y + dy * v - 4 * lift * v * (1 - v);
        draw.line(x, y, X, Y, ink, opacity);
        if (localView && central && length > 2 && !flat) {
          // A soft rim gives the direct connections enough contrast at high DPR.
          const nx = dy / length,
            ny = -dx / length;
          for (let k = 1; k <= 3; k++) {
            const a = (opacity * 0.3) / (k * k);
            draw.line(
              x + nx * k,
              y + ny * k,
              X + nx * k,
              Y + ny * k,
              bright,
              a,
            );
            draw.line(
              x - nx * k,
              y - ny * k,
              X - nx * k,
              Y - ny * k,
              bright,
              a,
            );
          }
        }
        x = X;
        y = Y;
      }
      if (
        (traveling && central) ||
        (S.network && central && age < 1) ||
        (S.pairCompare && !still && length > 16) ||
        (hero && !still && length > 65 && m % 7 === 0)
      ) {
        if (traveling && central) {
          // Flagship Neural Pulse: staggered directional comets flowing strictly neighbor -> center.
          const waves = S.lab ? 2 : 1;
          for (let wv = 0; wv < waves; wv++) {
            const f =
              (auto * 0.00054 * (S.speed || 1) + m * 0.173 + wv * 0.5) % 1;
            const X = a.x + dx * f,
              Y = a.y + dy * f - 4 * lift * f * (1 - f);
            const fade = Math.sin(f * PI);
            const t1 = Math.max(0, f - 0.12),
              t2 = Math.max(0, f - 0.22);
            const X1 = a.x + dx * t1,
              Y1 = a.y + dy * t1 - 4 * lift * t1 * (1 - t1);
            const X2 = a.x + dx * t2,
              Y2 = a.y + dy * t2 - 4 * lift * t2 * (1 - t2);
            draw.line(X2, Y2, X1, Y1, bright, 0.55 * fade);
            draw.line(X1, Y1, X, Y, white, 0.96 * fade);
            draw.dot(X, Y, S.lab ? 31 : 28, white, 0.96 * fade);
            draw.dot(X, Y, S.lab ? 46 : 40, bright, 0.42 * fade);
          }
        } else if (S.pairCompare) {
          const f = (auto * 0.00042) % 1;
          const X = a.x + dx * f,
            Y = a.y + dy * f - 4 * lift * f * (1 - f);
          draw.dot(X, Y, 18, ice, Math.sin(f * PI) * 0.95);
        } else {
          const f = S.network
            ? 1 - ease(age)
            : (auto * 0.00052 * (S.speed || 1) + m * 0.173) % 1;
          const X = a.x + dx * f,
            Y = a.y + dy * f - 4 * lift * f * (1 - f);
          draw.dot(
            X,
            Y,
            hero ? 11 : 16,
            ice,
            S.network ? Math.sin(age * PI) : 1,
          );
          if (S.network && age < 1 && reveal > 0.95) {
            const tail = Math.min(
              1,
              f + Math.min(0.28, 36 / Math.max(1, length)),
            );
            draw.line(
              X,
              Y,
              a.x + dx * tail,
              a.y + dy * tail,
              ice,
              Math.sin(age * PI),
            );
          }
        }
      }
    }
    // Cinema Hero Pair Arc: blazing cross-ocean bridge OR adjacent contrast beacons!
    if (S.cinema && S.cinemaPair && S.cinemaPair.length === 2) {
      const pa = coords[S.cinemaPair[0]],
        pb = coords[S.cinemaPair[1]];
      if (pa && pb && pa.a > 0.1 && pb.a > 0.1) {
        const dx = pb.x - pa.x,
          dy = pb.y - pa.y;
        const len = Math.hypot(dx, dy);
        const lift = Math.min(len * 0.24, small * 0.21);
        const segs = Math.max(18, draw.steps || 24);
        const life = still ? 1 : ease(clamp((now - seedTime) / 860));
        const isBridge = S.cinemaPairMode === "bridge";
        const arcInk = isBridge ? ice : [1, 0.72, 0.25];
        const glowInk = isBridge ? bright : [0.95, 0.58, 0.18];
        let x0 = pa.x,
          y0 = pa.y;
        for (let f = 1; f <= segs; f++) {
          const v = (f / segs) * life;
          const X = pa.x + dx * v,
            Y = pa.y + dy * v - 4 * lift * v * (1 - v);
          if (isBridge || f % 2 === 1) {
            draw.line(x0, y0, X, Y, arcInk, 0.98);
            if (len > 2 && !flat) {
              const nx = dy / len,
                ny = -dx / len;
              for (const k of [-2, -1, 1, 2]) {
                draw.line(
                  x0 + nx * k,
                  y0 + ny * k,
                  X + nx * k,
                  Y + ny * k,
                  glowInk,
                  (isBridge ? 0.36 : 0.22) / Math.abs(k),
                );
              }
            }
          }
          x0 = X;
          y0 = Y;
        }
        if (isBridge && !still && len > 20) {
          for (let wv = 0; wv < 2; wv++) {
            const f = ((auto * 0.00052 + wv * 0.5) % 1) * life;
            const X = pa.x + dx * f,
              Y = pa.y + dy * f - 4 * lift * f * (1 - f);
            const fade = Math.sin((f / Math.max(0.01, life)) * PI);
            draw.dot(X, Y, 30, white, 0.96 * fade);
            draw.dot(X, Y, 48, bright, 0.42 * fade);
          }
        }
        const pulseR = 16 + 2.5 * (0.5 + 0.5 * Math.sin(auto * 0.0014));
        for (const ep of [pa, pb]) {
          draw.ring(ep.x, ep.y, pulseR, arcInk, 0.72, 24);
          draw.dot(ep.x, ep.y, 40, glowInk, 0.36);
          draw.dot(ep.x, ep.y, 22, white, 0.96);
        }
      }
    }
    const centerP = coords[i];
    const centerR = (w < 420 ? 84 : w < 540 ? 106 : 168) * 0.19;
    const nbrR = (w < 420 ? 48 : w < 540 ? 56 : 78) * 0.19;
    // GPU-batched choreography rings for Studio GNN 7 steps & Anomaly spotlight.
    if (S.lab && centerP.a > 0.2) {
      const cyc = (auto * 0.001 * (S.speed || 1)) % 1;
      const alphaGain = clamp((S.alpha ?? 1) / 2, 0.15, 1);
      const betaGain = clamp((S.beta ?? 1) / 2, 0.15, 1);
      if (S.step === 0) {
        draw.ring(
          centerP.x,
          centerP.y,
          centerR * (1.28 + 0.18 * Math.sin(auto * 0.003)),
          ice,
          0.65,
          32,
          true,
        );
      } else if (S.step === 1) {
        for (const j of adj) {
          const np = coords[j];
          if (np.a < 0.2) continue;
          draw.ring(
            np.x,
            np.y,
            nbrR * (1.15 + 0.35 * ease(age)),
            bright,
            0.55 * (1 - 0.35 * age),
            20,
          );
        }
      } else if (S.step === 2) {
        const wave = 0.5 + 0.5 * Math.sin(auto * 0.0045 * (S.speed || 1));
        draw.ring(
          centerP.x,
          centerP.y,
          centerR * (1.2 + 0.22 * wave),
          white,
          0.55 + 0.3 * wave,
          28,
        );
        for (const j of adj) {
          const np = coords[j];
          if (np.a < 0.2) continue;
          draw.ring(
            np.x,
            np.y,
            nbrR * (1.18 + 0.26 * (1 - wave)),
            ice,
            0.48 + 0.28 * (1 - wave),
            18,
          );
        }
      } else if (S.step === 3 && !still) {
        draw.ring(
          centerP.x,
          centerP.y,
          centerR * (1.12 + 0.42 * cyc),
          ice,
          0.6 * (1 - cyc),
          32,
        );
      } else if (S.step === 4) {
        for (let k = 0; k < 2; k++) {
          const ph = (cyc + k * 0.5) % 1;
          const rIn = centerR * (2.6 - 1.55 * ease(ph));
          draw.ring(
            centerP.x,
            centerP.y,
            rIn,
            ice,
            0.68 * Math.sin(ph * PI),
            32,
            true,
          );
        }
      } else if (S.step === 5) {
        const spin = 0.5 + 0.5 * Math.sin(auto * 0.005 * (S.speed || 1));
        draw.ring(
          centerP.x,
          centerP.y,
          centerR * (1.15 + 0.24 * alphaGain),
          white,
          0.35 + 0.55 * alphaGain,
          32,
        );
        draw.ring(
          centerP.x,
          centerP.y,
          centerR * (1.55 + 0.35 * betaGain + 0.1 * spin),
          bright,
          0.25 + 0.55 * betaGain,
          36,
          true,
        );
      } else if (S.step === 6) {
        draw.ring(centerP.x, centerP.y, centerR * 1.32, white, 0.78, 36);
        draw.ring(
          centerP.x,
          centerP.y,
          centerR * (1.58 + 0.08 * Math.sin(auto * 0.0028)),
          ice,
          0.42,
          36,
          true,
        );
      }
    } else if (S.spotlight && centerP.a > 0.2) {
      const pulseR = still ? 0 : Math.sin(auto * 0.0028) * 0.08;
      draw.ring(
        centerP.x,
        centerP.y,
        centerR * (1.36 + pulseR),
        ice,
        0.72,
        36,
        true,
      );
      draw.ring(centerP.x, centerP.y, centerR * 1.66, bright, 0.34, 36);
    }
    const compactScale = clamp(small / 640, 0.72, 1);
    for (let j = 0; j < n; j++) {
      const p = coords[j];
      if (p.a <= 0.001) continue;
      const chosen = j === i && !hero,
        marked = marks?.has(j);
      if (S.reading) {
        const near = adj.has(j);
        if (chosen || hover === j || (near && focus)) {
          const s = chosen
            ? focus
              ? clamp(small * 0.32, 124, 213)
              : 66
            : hover === j
              ? 82
              : clamp(small * 0.11, 47, 72);
          draw.sphere(p.x, p.y, s, chosen ? selectedBlue : neighborBlue, p.a);
        } else {
          draw.dot(
            p.x,
            p.y,
            focus ? 14 : near ? 32 : 20,
            blue,
            p.a * (focus ? 0.66 : 0.93),
          );
        }
        continue;
      }
      if (groups && !focus && !hero) {
        const ink = color(groups[j]);
        const baseMarker =
          (geo ? 16 : 19) * compactScale + (geo ? 0 : 2.5 * p.z);
        const ms = chosen
          ? baseMarker * 1.45
          : marked
            ? baseMarker * 1.24
            : hover === j
              ? baseMarker * 1.38
              : baseMarker;
        const na =
          p.a *
          (network && !chosen && hover !== j && !adj.has(j)
            ? hover >= 0
              ? 0.36
              : 0.84 + 0.14 * p.z
            : 0.96);
        draw.marker(p.x, p.y, ms, ink, na);
        if (marked && geo) draw.ring(p.x, p.y, ms * 0.62, ice, 0.76 * p.a, 18);
        if (chosen || hover === j)
          draw.dot(p.x, p.y, ms * 2.15, ink, 0.56 * p.a);
        continue;
      }
      const s = S.opening
        ? chosen
          ? 52
          : hover === j
            ? 40
            : w < 860
              ? 13
              : 17
        : hero
          ? intro.includes(j)
            ? mobile
              ? 35
              : 72
            : (mobile ? 5 : 10) +
              Math.min(19, data.by[j].length * (mobile ? 0.76 : 1.14))
          : chosen
            ? focus
              ? w < 420
                ? 84
                : w < 540
                  ? 106
                  : 168
              : 60
            : marked
              ? 40
              : focus && adj.has(j)
                ? w < 420
                  ? 48
                  : w < 540
                    ? 56
                    : 78
                : groups
                  ? 24 * compactScale
                  : network
                    ? adj.has(j)
                      ? 36
                      : 16 + Math.min(12, data.by[j].length * 0.85) + 6 * p.z
                    : 23 + 7 * p.z;
      const ink = groups
        ? color(groups[j])
        : marked
          ? ice
          : network && adj.has(j)
            ? ice
            : chosen || hover === j || (intro.includes(j) && hero)
              ? bright
              : blue;
      const isFocalSphere = focus && (chosen || adj.has(j));
      const drawNode = isFocalSphere ? draw.sphere : draw.dot;
      const inPair = S.cinema && S.cinemaPair && S.cinemaPair.includes(j);
      const pairDim = S.cinema && S.cinemaPair && !inPair ? 0.32 : 1;
      drawNode(
        p.x,
        p.y,
        inPair ? Math.max(s, 30) : hover === j ? s * 1.35 : s,
        inPair ? white : ink,
        p.a *
          pairDim *
          (network && !chosen && hover !== j && !adj.has(j)
            ? hover >= 0
              ? 0.37
              : 0.8 + 0.19 * p.z
            : 1),
      );
      if ((chosen && !focus) || marked || (hero && intro.includes(j)))
        draw.dot(p.x, p.y, s * 1.38, ink, 0.39 * p.a * pairDim);
    }
    draw.end();
    if (targetRing) {
      const p = coords[i];
      targetRing.hidden = focus || Boolean(S.cinema) || p.a < 0.3;
      targetRing.style.transform =
        "translate3d(" + Math.round(p.x) + "px," + Math.round(p.y) + "px,0)";
    }
    const list = hero
      ? intro
      : S.cinema && S.cinemaPair
        ? [...S.cinemaPair]
        : S.pairCompare && S.show
          ? [...S.show]
          : focus && !(S.lab && S.step === 0)
            ? [i, ...[...adj].slice(0, 8)]
            : [i];
    if (network && w >= 580 && h >= 400 && !moving && reveal > 0.9) {
      // Label a few spatially separated nodes, prioritising high degree.
      for (const j of ranks) {
        const p = coords[j];
        if (
          p.a < 0.95 ||
          p.x < 92 ||
          p.y < 90 ||
          p.y > h - 124 ||
          p.x > w - 165 ||
          clean(nodes[j].id).length > 15
        )
          continue;
        if (
          list.some(
            (k) =>
              Math.abs(coords[k].x - p.x) < 176 &&
              Math.abs(coords[k].y - p.y) < 118,
          )
        )
          continue;
        list.push(j);
        if (list.length >= 5) break;
      }
    }
    labels.forEach((el, k) => {
      const j = list[k],
        p = coords[j];
      const hide =
        !p ||
        (wideMap && p.x < w * 0.47) ||
        (S.reading &&
          focus &&
          k > 0 &&
          (p.y < (w <= 455 ? 141 : 91) ||
            p.y > h - 84 ||
            p.x < w * 0.15 ||
            p.x > w * 0.85 ||
            (adj.size > 6 && w < 610))) ||
        p.a < 0.42 ||
        p.y < 26 ||
        p.y > h - 55 ||
        p.x < 12 ||
        p.x > w - 12 ||
        (w < 530 &&
          k > 0 &&
          !hero &&
          !S.pairCompare &&
          !(S.cinema && S.cinemaPair) &&
          !(S.reading && adj.size <= 6)) ||
        (k > 0 &&
          !hero &&
          !network &&
          !S.pairCompare &&
          !(S.cinema && S.cinemaPair) &&
          adj.size > 9) ||
        S.noLabels ||
        (mobile && hero && k === 1);
      el.hidden = hide;
      if (hide) return;
      const title = clean(nodes[j].id);
      if (el.lastChild.textContent !== title) el.lastChild.textContent = title;
      const dir = hero
        ? k === 0
          ? "up"
          : k === 1
            ? "left"
            : "down"
        : S.cinema && S.cinemaPair
          ? p.x > w * 0.55
            ? "left"
            : k === 0
              ? "up"
              : "down"
          : S.pairCompare
            ? k === 0
              ? "down"
              : "up"
            : p.x > w - 206 && p.x > w / 2
            ? p.y > h - (S.network ? 166 : 80)
              ? "upperLeft"
              : "left"
            : p.y < 76
              ? "down"
              : "up";
      el.dataset.dir = dir;
      if (S.reading && focus) {
        const centered =
          k === 0 &&
          title.length <= 4 &&
          small >= 425 &&
          small > Math.min(640, w * 0.55) &&
          !flat;
        el.dataset.dir = centered
          ? "center"
          : k > 0 && p.y < coords[i].y
            ? "above"
            : "below";
      }
      el.classList.toggle("landmark", !!network && k > 0);
      el.classList.toggle("mainTag", k === 0 && focus);
      const lx = S.cinema ? Math.round(p.x) : p.x;
      const ly = S.cinema ? Math.round(p.y) : p.y;
      el.style.transform = "translate3d(" + lx + "px," + ly + "px,0)";
      el.style.opacity = clamp((birth - 0.54) * 3) * p.a;
    });
    if (
      moving ||
      settling ||
      birth < 1 ||
      (!still &&
        (story ||
          (S.cinema && (S.opening || !S.geo || S.cinemaPair)) ||
          pulse ||
          S.lab ||
          S.spotlight ||
          S.pairCompare ||
          ((S.network || S.reveal || (S.lab && S.step === 1)) && age < 1)))
    )
      wake();
  }
  function hovering() {
    return hover >= 0;
  }
  function pick(x, y) {
    if (!S) return -1;
    let d = S.network ? 81 : 196,
      hit = -1;
    if (S.focus) {
      for (const j of [S.i, ...adj]) {
        const p = coords[j];
        if (p.a < 0.5) continue;
        const size =
          (j === S.i ? 34 : 16) * (canvas.clientWidth < 500 ? 0.65 : 1);
        if (Math.hypot(p.x - x, p.y - y) <= size) return j;
      }
    }
    coords.forEach((p, j) => {
      if (
        p.a < 0.2 ||
        (S.show && !S.show.has(j)) ||
        (S.network && S.focus && j !== S.i && !adj.has(j))
      )
        return;
      const dist = (x - p.x) ** 2 + (y - p.y) ** 2;
      if (dist < d) {
        d = dist;
        hit = j;
      }
    });
    return hit;
  }
  function edgeAt(x, y) {
    if (!S?.inspect) return null;
    let best = null,
      error = S.focus ? 49 : 30;
    for (const e of S.edges) {
      if (S.focus && e.source !== S.i && e.target !== S.i) continue;
      const a = coords[e.source],
        b = coords[e.target],
        dx = b.x - a.x,
        dy = b.y - a.y;
      if (a.a < 0.3 || b.a < 0.3 || !(dx || dy)) continue;
      const t = ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy);
      if (t < 0 || t > 1) continue;
      const d = (a.x + dx * t - x) ** 2 + (a.y + dy * t - y) ** 2;
      if (d < error) {
        best = e;
        error = d;
      }
    }
    return best;
  }
  function zoom(k) {
    goal = { ...goal, zoom: clamp(goal.zoom * k, 0.38, 9) };
    zooming = true;
    wake();
  }
  function reset() {
    goal = initial();
    wake();
  }
  function center(i) {
    if (!S) return;
    if (S.geo) {
      const mobile = S.story && canvas.clientWidth < 740;
      const baseLon = S.hero && !mobile ? 125 : 118;
      const baseLat = S.hero && !flat ? -45 : -3;
      goal = {
        ...initial(),
        yaw: (nodes[i].lon - baseLon) * rad,
        pitch:
          (nodes[i].lat - baseLat) * rad +
          (S.opening && !flat ? 45 * rad - Math.asin(0.71) : 0),
        zoom: S.cinema ? Math.max(cam.zoom, 1.52) : Math.max(cam.zoom, 2.25),
      };
    } else {
      const p = coords[i],
        w = canvas.clientWidth,
        h = canvas.clientHeight;
      const z = Math.max(cam.zoom, 1.65);
      const relX = (p.x - cam.dx - frameBox.cx) / Math.max(0.01, cam.zoom);
      const relY = (p.y - cam.dy - frameBox.cy) / Math.max(0.01, cam.zoom);
      const targetCx = S.cinema && w >= 860 ? frameBox.cx : w * 0.5;
      goal = {
        ...cam,
        zoom: z,
        dx: targetCx - (frameBox.cx + relX * z),
        dy: h * 0.5 - (frameBox.cy + relY * z),
      };
    }
    wake();
  }
  const signal = new AbortController();
  const on = (target, key, fn, opts = {}) =>
    target.addEventListener(key, fn, { ...opts, signal: signal.signal });
  on(canvas, "pointerdown", (e) => {
    if (!S || !e.isPrimary || e.button === 1) return;
    down = {
      id: e.pointerId,
      primary: e.button === 0,
      hit: pick(e.offsetX, e.offsetY),
      x: e.clientX,
      y: e.clientY,
      cam: { ...cam },
      pan: e.shiftKey || e.button === 2 || S.pan || flat || S.plane,
      moved: false,
    };
    canvas.setPointerCapture(e.pointerId);
  });
  on(canvas, "contextmenu", (e) => e.preventDefault());
  on(canvas, "pointermove", (e) => {
    if (!S) return;
    if (down) {
      if (down.id !== e.pointerId) return;
      let dx = e.clientX - down.x,
        dy = e.clientY - down.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) down.moved = true;
      if (!down.moved) return;
      hover = -1;
      tooltip.hidden = true;
      const c = down.cam;
      goal = down.pan
        ? { ...c, dx: c.dx + dx, dy: c.dy + dy }
        : {
            ...c,
            yaw: c.yaw + dx * (S.geo ? -1 / globe.r : 0.007),
            pitch: c.pitch + dy * (S.geo ? 1 / globe.r : 0.007),
          };
    } else {
      hover = pick(e.offsetX, e.offsetY);
      hoverEdge = hover === -1 ? edgeAt(e.offsetX, e.offsetY) : null;
      tooltip.hidden = hover < 0 && !hoverEdge;
      canvas.style.cursor = hover >= 0 || hoverEdge ? "pointer" : "grab";
      if (hover >= 0 || hoverEdge) {
        tooltip.textContent =
          S.reading || S.opening
            ? hoverEdge
              ? clean(nodes[hoverEdge.source].id) +
                " ↔ " +
                clean(nodes[hoverEdge.target].id)
              : clean(nodes[hover].name)
            : hoverEdge
              ? clean(nodes[hoverEdge.source].id) +
                " ↔ " +
                clean(nodes[hoverEdge.target].id) +
                " · LDND " +
                fmt(hoverEdge.distance, 4) +
                " · bobot " +
                fmt(hoverEdge.weight, 4)
              : clean(nodes[hover].name) +
                " (" +
                nodes[hover].gc +
                ")" +
                (S.groups
                  ? " · Klaster #" + S.groups[hover]
                  : " · " + data.by[hover].length + " tetangga");
        const tw = tooltip.offsetWidth || 190,
          th = tooltip.offsetHeight || 38;
        tooltip.style.left =
          clamp(e.offsetX + 12, 8, Math.max(8, canvas.clientWidth - tw - 8)) +
          "px";
        tooltip.style.top =
          clamp(
            e.offsetY - th - 10,
            8,
            Math.max(8, canvas.clientHeight - th - 8),
          ) + "px";
      }
    }
    wake();
  });
  on(canvas, "pointerup", (e) => {
    if (!down || down.id !== e.pointerId) return;
    const hit = down.hit;
    if (
      down.primary &&
      !down.moved &&
      Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6
    ) {
      if (hit >= 0) S?.pick(hit);
      else {
        const edge = edgeAt(e.offsetX, e.offsetY);
        if (edge) S?.inspect?.(edge);
      }
    }
    down = null;
    wake();
  });
  on(canvas, "pointercancel", (e) => {
    if (down?.id === e.pointerId) down = null;
  });
  on(canvas, "pointerleave", () => {
    hoverEdge = null;
    hover = -1;
    tooltip.hidden = true;
    wake();
  });
  on(
    canvas,
    "wheel",
    (e) => {
      if (S && !S.story && !e.ctrlKey) {
        e.preventDefault();
        zoom(Math.exp(-e.deltaY * 0.0015));
      }
    },
    { passive: false },
  );
  on(document, "visibilitychange", () => {
    if (!document.hidden) then = performance.now();
    wake();
  });
  on(
    window,
    "scroll",
    () => {
      if (S?.story) wake();
    },
    { passive: true },
  );
  const observer = new ResizeObserver(wake);
  observer.observe(canvas);
  return {
    update,
    reset,
    zoom,
    center,
    rotate: () => {
      goal = { ...goal, yaw: goal.yaw + 0.31 };
      wake();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      signal.abort();
      observer.disconnect();
      draw.dispose();
    },
  };
}
