import { chromium } from "playwright";
import sharp from "sharp";
import { preview } from "vite";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { cpus, platform, release } from "node:os";
import assert from "node:assert/strict";
import { ID, fmt } from "../src/science.mjs";
const base = "/LinguaGraph/",
  root = "http://127.0.0.1:5291" + base,
  folder = process.env.LINGUAGRAPH_QA_DIR
    ? process.env.LINGUAGRAPH_QA_DIR + "/"
    : "qa/";
mkdirSync(folder, { recursive: true });
const server = await preview({
  base,
  preview: { host: "127.0.0.1", port: 5291, strictPort: true },
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const visits = [],
  errors = [],
  warnings = [],
  screens = [],
  measures = [],
  flows = [];
const main = { width: 1440, height: 900 };
const report = {
  system: platform() + " " + release(),
  cpu: cpus()[0].model,
  chrome: browser.version(),
  base,
  measures,
  visits,
  errors,
  warnings,
  flows,
  screens,
  graphPixels: [],
};
const smoke = process.argv.includes("--smoke");
function log(item) {
  flows.push(item);
  console.log(item);
}
async function open(viewport, options = {}) {
  const p = await browser.newPage({ viewport, ...options });
  p.setDefaultTimeout(8500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 300));
    if (m.type() === "warning") warnings.push(m.text().slice(0, 200));
  });
  await p.addInitScript(() => {
    window.paintLog = { lcp: 0, cls: 0, rendered: 0, live: 0, peak: 0 };
    const log = window.paintLog;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) log.lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (!e.hadRecentInput) log.cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
    // One batched point draw per engine frame, independently of rAF callback rate.
    const proto = WebGL2RenderingContext.prototype,
      draw = proto.drawArrays;
    proto.drawArrays = function (mode, ...args) {
      if (mode === this.POINTS) log.rendered++;
      draw.call(this, mode, ...args);
      // Read during drawing, before the browser discards the back buffer.
      // Counting calls or RGB alone misses a completely transparent graph.
      if (!log.probe || (mode !== this.POINTS && mode !== this.LINES)) return;
      const w = this.drawingBufferWidth,
        h = this.drawingBufferHeight;
      const rgba = new Uint8Array(w * h * 4);
      this.readPixels(0, 0, w, h, this.RGBA, this.UNSIGNED_BYTE, rgba);
      let bright = 0,
        visible = 0;
      for (let k = 0; k < rgba.length; k += 4) {
        if (rgba[k + 2] <= 120) continue;
        bright++;
        if (rgba[k + 3] === 255) visible++;
      }
      if (mode === this.LINES) log.probe.lines = { bright, visible };
      else {
        log.probe.combined = { bright, visible };
        log.result = log.probe;
        log.probe = null;
      }
    };
    const f = window.requestAnimationFrame.bind(window),
      cancel = window.cancelAnimationFrame.bind(window),
      pending = new Set();
    window.requestAnimationFrame = (cb) => {
      const id = f((time) => {
        pending.delete(id);
        cb(time);
      });
      pending.add(id);
      log.peak = Math.max(log.peak, pending.size);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      cancel(id);
    };
    window.pendingFrames = () => pending.size;
  });
  return p;
}
function actions(p) {
  const wait = (ms) => p.waitForTimeout(ms),
    sel = (s) => p.locator(s),
    button = (name) => p.getByRole("button", { name, exact: true }).first();
  async function shot(name) {
    if (smoke) name = "smoke-" + name;
    await p.screenshot({ path: folder + name + ".png", timeout: 15000 });
    screens.push(name);
  }
  async function check(route) {
    const state = await p.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      canvas: document.querySelectorAll("canvas").length,
      alert: document.querySelector("[role=alert]")?.innerText,
      title: document.querySelector("h1")?.innerText,
      pending: window.pendingFrames(),
      heap: performance.memory?.usedJSHeapSize,
    }));
    visits.push({ route, width: p.viewportSize().width, ...state });
    assert.equal(
      state.overflow,
      0,
      route + " overflow at " + p.viewportSize().width,
    );
    assert.ok(
      state.title && !state.alert && state.canvas < 2,
      JSON.stringify(state),
    );
  }
  async function go(route, ms = 200) {
    await p.goto(root + "#" + route);
    await sel(route.startsWith("discover") ? ".journey" : "main h1")
      .first()
      .waitFor();
    await wait(ms);
    await check(route);
  }
  return { wait, sel, button, shot, check, go };
}
async function perf(p) {
  const { wait, sel, check } = actions(p);
  await p.goto(root);
  await sel("canvas").waitFor();
  await wait(2100);
  const rec = await p.evaluate(async () => {
    const log = window.paintLog;
    const canvas = document.querySelector("canvas");
    const gl = canvas.getContext("webgl2"),
      ext = gl?.getExtension("WEBGL_debug_renderer_info");
    const start = performance.now(),
      count = log.rendered;
    await new Promise((resolve) => setTimeout(resolve, 3100));
    const ms = performance.now() - start;
    return {
      viewport: [innerWidth, innerHeight],
      quality: canvas.dataset.quality,
      dpr: devicePixelRatio,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
      lcpMs: log.lcp,
      cls: log.cls,
      draws: log.rendered - count,
      ms,
      drawsPerSecond: (1000 * (log.rendered - count)) / ms,
      bytes: performance
        .getEntriesByType("resource")
        .reduce((s, e) => s + e.transferSize, 0),
    };
  });
  measures.push(rec);
  console.log(rec);
  await check("discover/1");
}
async function capture(p) {
  const cdp = await p.context().newCDPSession(p);
  const fps = 12,
    ff = spawn(
      "ffmpeg",
      [
        "-v",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-framerate",
        String(fps),
        "-i",
        "-",
        "-vf",
        "scale=1024:-2",
        "-pix_fmt",
        "yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-movflags",
        "+faststart",
        folder + "walkthrough.mp4",
      ],
      { windowsHide: true },
    );
  let start,
    frames = 0,
    last;
  const done = new Promise((resolve, reject) => {
    ff.on("exit", (x) => (x === 0 ? resolve() : reject(Error("ffmpeg " + x))));
    ff.on("error", reject);
  });
  ff.stderr.on("data", (b) => console.log(String(b)));
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    const t = metadata.timestamp;
    if (!start) start = t;
    const until = Math.round((t - start) * fps);
    while (frames < until && last && frames < fps * 90) {
      ff.stdin.write(last);
      frames++;
    }
    last = Buffer.from(data, "base64");
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 82,
    maxWidth: 1024,
    maxHeight: 640,
    everyNthFrame: 2,
  });
  return async () => {
    await cdp.send("Page.stopScreencast");
    await cdp.detach();
    ff.stdin.end(last);
    await done;
    report.videoFrames = frames + 1;
  };
}
async function walkthrough(p) {
  const { wait, sel, button, go, shot, check } = actions(p);
  await shot("hero");
  const stop = process.argv.includes("--record") ? await capture(p) : null;
  try {
    await p.getByText("Cara kerja", { exact: true }).click();
    await wait(1800);
    await sel(".ch1").waitFor();
    await shot("geographic");
    for (let c = 2; c <= 7; c++) {
      await sel(".progress a").nth(c).click();
      await sel(".ch" + c).waitFor();
      await wait(1180);
      if (c === 2) {
        await sel(".symbolLabels").waitFor();
        assert.ok(
          (await sel(".tag:not([hidden])").count()) >= 2,
          "Chapter 3 should label Minangkabau and Malay",
        );
        await button("Hidung").click();
        await wait(520);
      }
      if (c === 3) {
        await sel("input[type=range]").press("ArrowRight");
        await wait(550);
        await shot("chapter-4");
      }
      if (c === 5) {
        await button("Embedding").click();
        await wait(380);
        await button("Klaster").click();
        await wait(450);
        await shot("chapter-6");
      }
      if (c === 6) await shot("chapter-7");
      if (c === 4 || c === 2) await shot("chapter-" + (c + 1));
    }
    await p
      .getByText("Jelajahi data", { exact: true })
      .filter({ visible: true })
      .last()
      .click();
    await sel(".overview").waitFor();
    await wait(710);
    await shot("overview");
    await p.getByText("Ikuti pesan GraphSAGE").click();
    await button("Simulasi").click();
    await sel("select[aria-label=Kecepatan]").selectOption("2");
    await sel(".player button").nth(2).click();
    await wait(5600);
  } finally {
    if (stop) await stop();
  }
  log(
    "8 chapter links, lexical controls, kNN, cluster reveal, entry and neural playback",
  );
}
async function graphPixels(p, state, flat = false) {
  const canvas = p.locator(".networkView canvas");
  const stats = flat
    ? {}
    : await canvas.evaluate(async (canvas) => {
        const log = window.paintLog;
        log.result = null;
        log.probe = {};
        canvas.dispatchEvent(new PointerEvent("pointerleave"));
        for (let frame = 0; frame < 60 && !log.result; frame++)
          await new Promise(requestAnimationFrame);
        return log.result;
      });
  // Check the composited image as well. Exclude labels, buttons and the reticle.
  const png = await canvas.screenshot({
    scale: "css",
    style: ".networkView .stage > :not(canvas){visibility:hidden!important}",
  });
  const rgb = await sharp(png).removeAlpha().raw().toBuffer();
  let displayed = 0;
  for (let k = 0; k < rgb.length; k += 3)
    if (rgb[k + 2] > 140 && rgb[k + 2] - rgb[k] > 42) displayed++;
  report.graphPixels.push({ state, ...stats, displayed });
  assert.ok(displayed > 300, state + " missing visible graph in screenshot");
  if (!flat) {
    assert.ok(stats?.lines?.visible > 100, state + " missing opaque edges");
    assert.ok(
      stats.combined.visible > stats.lines.visible + 200,
      state + " missing visible nodes",
    );
    assert.equal(
      stats.combined.visible,
      stats.combined.bright,
      state + " transparent graph",
    );
  }
}
async function explore(p) {
  const { wait, sel, button, go, shot, check } = actions(p);
  await go("graph", 1100);
  await sel(".finder input").fill("achi1257");
  await sel(".finder input").press("Enter");
  await wait(950);
  await sel(".reading tbody tr").first().waitFor();
  assert.match(await sel(".reading").innerText(), /5 ragam bahasa/);
  await graphPixels(p, "ACEH / Cerita");
  await shot("cerita");
  await button("Pengaturan tampilan").click();
  assert.equal(
    await sel('.readerOptions [aria-label="Tema Cerita"]').count(),
    0,
  );
  await p.getByLabel("Perbesar teks Cerita").check();
  await button("Selesai").click();
  await p.reload();
  await sel(".reading tbody tr").first().waitFor();
  assert.equal(await sel("html.largeReading[data-mode=guided]").count(), 1);
  await button("Pengaturan tampilan").click();
  assert.equal(
    await sel("header .logo").evaluate((el) =>
      getComputedStyle(el).fontFamily.includes("Manrope"),
    ),
    true,
  );
  await p.getByLabel("Perbesar teks Cerita").uncheck();
  await button("Selesai").click();
  const example = await sel(".reading tbody th").first().innerText();
  await button("Bandingkan kata").click();
  await sel(".alignment").waitFor();
  assert.equal(await sel(".compareGrid h2").first().innerText(), example);
  await go("graph", 1000);
  await sel(".scopeSwitch button").last().click();
  await wait(1100);
  await graphPixels(p, "ACEH / Cerita lengkap");
  await sel("header .modeSwitch button").nth(1).click();
  await wait(1100);
  await graphPixels(p, "ACEH / network");
  await shot("graph");
  const canvas = sel("canvas");
  const box = await canvas.boundingBox();
  const { x, y, width: w, height: h } = box;
  const tag = await sel(".tag:not([hidden])").first().boundingBox();
  await p.mouse.move(tag.x, tag.y);
  await sel(".tip").waitFor();
  await p.mouse.click(tag.x, tag.y);
  await p.mouse.move(x + w * 0.4, y + h * 0.6);
  await p.mouse.down();
  await p.mouse.move(x + w * 0.65, y + h * 0.51, { steps: 8 });
  await p.mouse.up();
  await button("Perbesar").click();
  await wait(450);
  const moved = await sel(".tag")
    .first()
    .evaluate((node) => node.style.transform);
  await button("Atur ulang kamera").click();
  await wait(950);
  assert.notEqual(
    await sel(".tag")
      .first()
      .evaluate((node) => node.style.transform),
    moved,
  );
  await button("Layar penuh").click();
  await sel(".stage.full").waitFor();
  await p.keyboard.press("Escape");
  const finder = sel(".finder input"),
    profile = sel(".profile h2");
  await finder.fill("bint1245");
  await finder.press("Enter");
  await button("Fokus tetangga").click();
  await wait(1050);
  assert.equal(await profile.innerText(), "BINATAUNA");
  await graphPixels(p, "BINATAUNA / neighbors");
  await shot("binatauna");
  for (const mode of ["2D", "3D"]) {
    await button(mode).click();
    await sel(
      'canvas[data-quality="' + (mode === "2D" ? "2D" : "Balanced") + '"]',
    ).waitFor();
    await wait(1050);
    assert.equal(await profile.innerText(), "BINATAUNA");
    await graphPixels(p, "BINATAUNA / " + mode, mode === "2D");
  }
  await button("Lihat seluruh graf").click();
  log(
    "opaque edge and point pixels, composited network and neighbors, 2D and WebGL return",
  );
  await p.getByLabel("Seed").selectOption("2");
  for (const q of ["MALANG", "MALAY"]) {
    await finder.click();
    await finder.fill(q.toLowerCase());
    await finder.press("Enter");
    assert.equal(await profile.innerText(), q);
  }
  await finder.click();
  await finder.fill("bajau");
  await finder.press("Enter");
  assert.equal(await profile.innerText(), "MALAY");
  await finder.press("ArrowDown");
  await finder.press("ArrowDown");
  await finder.press("Enter");
  assert.equal(await profile.innerText(), "INDONESIAN BAJAU");
  for (const key of ["Escape", "Tab"]) {
    await finder.click();
    await finder.fill("bali");
    await finder.press(key);
    assert.equal(await finder.getAttribute("aria-expanded"), "false");
    assert.equal(await profile.innerText(), "INDONESIAN BAJAU");
  }
  await finder.click();
  await finder.fill("west2560");
  await sel(".hits button").first().click();
  assert.equal(await profile.innerText(), "BAJAU WEST COAST");
  assert.equal(await p.getByLabel("Seed").inputValue(), "2");
  await button("Fokus tetangga").click();
  await wait(950);
  await shot("graph-focus");
  await button("Lihat seluruh graf").click();
  await sel(".slider input").first().press("End");
  await button("Atur ulang").click();
  assert.equal(await sel(".slider input").first().inputValue(), "0");
  assert.equal(await profile.innerText(), "BAJAU WEST COAST");
  await p.getByLabel("Seed").selectOption("0");
  log(
    "exact, ambiguous, keyboard, cancel, tab, click, seed preservation, local focus and filter reset",
  );
  await sel(".finder input").fill("gayo1244");
  await sel(".finder input").press("Enter");
  await sel(".profile h2").filter({ hasText: "GAYO" }).waitFor();
  await sel("input[type=range]").first().press("ArrowRight");
  await sel(".neighbors .icon").first().click();
  await sel("header .modeSwitch button").nth(0).click();
  await sel(".alignment").waitFor();
  await sel(".insightBox").waitFor();
  await sel(".lexHighlights").waitFor();
  await sel(".alignLegend").waitFor();
  // Verify inline glossary Term popover opens and closes on Escape
  await sel(".termBtn").first().click();
  await sel(".termPop").waitFor();
  await p.keyboard.press("Escape");
  assert.equal(await sel(".termPop").count(), 0);
  await wait(520);
  await shot("lexical");
  // Test Guided <-> Research mode switch preserves selected varieties without reload
  assert.equal(
    await p.evaluate(() => document.documentElement.dataset.mode),
    "guided",
  );
  await sel(".trailRestore").click();
  await sel(".guidedTrail").waitFor();
  await sel("header .modeSwitch button").nth(1).click();
  assert.equal(
    await p.evaluate(() => document.documentElement.dataset.mode),
    "research",
  );
  await sel(".figures").waitFor();
  assert.equal(await sel(".guidedTrail").count(), 0);
  await shot("lexical-research");
  await sel("header .modeSwitch button").nth(0).click();
  assert.equal(
    await p.evaluate(() => document.documentElement.dataset.mode),
    "guided",
  );
  await button("Tukar varietas").click();
  await button("Penjelajah kata").click();
  await sel("input[type=search]").fill("GAYO");
  await sel(".wordrow.all").last().click();
  await sel(".symbols").waitFor();
  log(
    "hover and pick, orbit, zoom/reset, fullscreen/Escape, search, edge comparison, alignment, glossary popover, Guided/Research switch, word index",
  );
  await go("knn");
  await sel(".hist").waitFor();
  const initial = await sel(".inspector .stat b").first().textContent();
  await button("Mutual").click();
  await sel("h3").filter({ hasText: "Mutual" }).first().waitFor();
  assert.notEqual(
    await sel(".inspector .stat b").first().textContent(),
    initial,
  );
  await sel(".simBanner").waitFor();
  await sel("input[type=range]").press("ArrowRight");
  await wait(1000);
  await shot("knn");
  await sel(".simBanner button").click();
  await wait(500);
  assert.equal(await sel(".inspector .stat b").first().textContent(), initial);
  await go("gnn");
  await sel(".history").waitFor();
  await button("Simulasi").click();
  assert.ok(
    (await sel(".simState").innerText()).includes("Rekonstruksi eksak"),
  );
  const gain = sel(".slider input").last();
  await gain.press("ArrowLeft");
  const delta = sel(".stat").filter({ hasText: "Selisih L2" }).locator("b");
  assert.notEqual(await delta.innerText(), "0,000000");
  assert.ok(
    (await sel(".simState.counterfactual").innerText()).includes(
      "counterfactual",
    ),
  );
  await button("Pulihkan bobot relatif").click();
  assert.equal(await delta.innerText(), "0,000000");
  await button("Berikutnya").click();
  await button("Sebelumnya").click();
  await sel(".player button").nth(2).click();
  await wait(550);
  await sel(".player button").nth(2).click();
  await p.getByLabel("Tahap simulasi").selectOption("3");
  await sel(".gnnExplain").waitFor();
  assert.ok((await sel(".gnnExplain").innerText()).includes("pulsa cahaya"));
  await sel(".player button").nth(2).click();
  await wait(750);
  await sel(".inspector").evaluate((el) => (el.scrollTop = 0));
  await shot("gnn");
  await sel("header .modeSwitch button").nth(1).click();
  await wait(320);
  await sel(".inspector").evaluate((el) => (el.scrollTop = 0));
  await shot("gnn-research");
  await sel("header .modeSwitch button").nth(0).click();
  await sel(".player button").nth(2).click();
  log(
    "kNN recalculation, baseline restore, actual history, counterfactual indicator, exact reconstruction at defaults, simulation steps",
  );
  await go("embedding", 900);
  await p.getByLabel("Model").selectOption("GraRep");
  await p.getByLabel("Seed").selectOption("2");
  await button("PCA 2D").click();
  await button("PCA 3D").click();
  await p.getByLabel("Model").selectOption("GraphSAGE");
  await wait(1000);
  await shot("embedding");
  await go("cluster", 850);
  await p.getByLabel("Model").selectOption("GraRep");
  await wait(400);
  assert.notEqual(
    await p.getByLabel("Bandingkan keanggotaan").inputValue(),
    "main-GraRep-0",
    "Cluster comparison must not self-compare GraRep-0",
  );
  await p.getByLabel("Model").selectOption("GraphSAGE");
  await wait(400);
  await sel(".inspector label")
    .filter({ hasText: "Kelompok ·" })
    .locator("select")
    .selectOption({ index: 1 });
  await wait(940);
  await shot("cluster");
  await go("anomaly", 820);
  await button("Isolation Forest").click();
  await sel(".ranks button").first().click();
  await button("LOF").click();
  await sel(".ranks button").first().click();
  await wait(980);
  await shot("anomaly");
  await p.getByRole("button", { name: /23 teratas/ }).click();
  assert.equal(await sel(".ranks button").count(), 23);
  await p.getByRole("button", { name: /Semua/ }).click();
  await button("Buka bukti & sumber").click();
  await sel(".forms").waitFor();
  await go("benchmark", 730);
  await sel(".questionRow button").nth(1).click();
  assert.equal(await p.getByLabel("Metrik").inputValue(), "silhouette");
  await sel(".questionRow button").nth(0).click();
  assert.equal(await p.getByLabel("Metrik").inputValue(), "auc");
  const metrics = JSON.parse(readFileSync("public/" + ID + "/metrics.json"));
  const best = metrics.benchmark.sort((a, b) => b.auc_mean - a.auc_mean)[0];
  assert.ok(
    (await sel(".barline.best").innerText()).includes(fmt(best.auc_mean, 4)),
  );
  assert.ok((await sel(".errBar").count()) > 0, "Expected SD error whiskers");
  assert.ok((await sel(".insightBox").innerText()).includes(best.model));
  await shot("benchmark");
  await p.getByLabel("Metrik").selectOption("ari");
  await p.getByLabel("Pengulangan").selectOption("1");
  await go("atlas", 980);
  await shot("atlas");
  // Verify cluster colors on Atlas do not suffer full additive whiteout.
  const atlasPng = await sel("canvas").screenshot({ scale: "css" });
  const atlasRgb = await sharp(atlasPng).removeAlpha().raw().toBuffer();
  let chromaPx = 0,
    clippedWhitePx = 0;
  for (let k = 0; k < atlasRgb.length; k += 3) {
    const r = atlasRgb[k],
      g = atlasRgb[k + 1],
      b = atlasRgb[k + 2];
    const hi = Math.max(r, g, b),
      lo = Math.min(r, g, b);
    if (hi > 120 && hi - lo > 45) chromaPx++;
    if (r > 248 && g > 248 && b > 248) clippedWhitePx++;
  }
  report.atlasChroma = { chromaPx, clippedWhitePx };
  assert.ok(
    chromaPx > clippedWhitePx * 5,
    "Atlas cluster colors should stay vivid without whiteout: " +
      JSON.stringify({ chromaPx, clippedWhitePx }),
  );
  await sel("input[type=checkbox]").last().check();
  await go("languages");
  await sel("input[type=search]").fill("bajau west");
  assert.ok((await sel(".languageList .lang").count()) >= 1);
  await shot("languages");
  await sel("input[type=search]").fill("none-no-result");
  await p.getByText(/Tidak ada varietas/).waitFor();
  await button("Atur ulang pencarian").click();
  assert.equal(await sel(".languageList .lang").count(), 445);
  await go("method");
  assert.ok((await sel(".glossaryGrid .glossItem").count()) >= 15);
  await button("Buka semua").click();
  assert.equal(await sel(".method details[open]").count(), 9);
  await button("Tutup semua").click();
  await shot("method");
  await sel("summary").nth(2).click();
  const download = p.waitForEvent("download");
  await sel("a[download]").first().click();
  assert.equal((await download).suggestedFilename(), "manifest.json");
  log(
    "embedding, seed switching, cluster self-compare guard, anomaly top-23 filter & evidence, benchmark SD whiskers & parity, atlas non-whiteout chroma, language search reset, method expand/collapse, download",
  );
}
async function devices() {
  const p = await open(
    { width: 375, height: 812 },
    { isMobile: true, hasTouch: true },
  );
  const { wait, shot, go, sel, check, button } = actions(p);
  try {
    await perf(p);
    await shot("mobile");
    for (const [width, height] of [
      [320, 640],
      [375, 812],
      [768, 1024],
      [1024, 768],
      [1440, 900],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height });
      await go("discover/1", 600);
      if (width === 320) await shot("compact");
      for (const route of [
        "gnn",
        "lexical",
        "benchmark",
        "graph",
        "anomaly",
        "cluster",
        "languages",
        "method",
        "overview",
        "knn",
        "embedding",
        "atlas",
      ]) {
        await go(route, 250);
        if (route === "overview") {
          await wait(650);
          const view = await sel(".overviewSpread").evaluate((el) => {
            const title = el.querySelector("h1").getBoundingClientRect();
            const label = el
              .querySelector(".tag:not([hidden]) span")
              ?.getBoundingClientRect();
            return {
              labelClear: Boolean(
                label && (label.left > title.right || label.top > title.bottom),
              ),
              theme: getComputedStyle(el).backgroundColor,
            };
          });
          assert.ok(view.labelClear, "Title and map label at " + width);
          assert.equal(view.theme, "rgb(4, 8, 17)");
          if (width === 375 || width === 1024) await shot("ringkasan-" + width);
        }
        if (route === "graph" && width <= 375) {
          await wait(1050);
          assert.equal(await sel(".atlasGraph .tag:not([hidden])").count(), 6);
          await shot("cerita-" + width);
        }
      }
      if (width === 375) await shot("mobile-atlas");
    }
    log("6 viewports, 12 modules and Discover");
  } finally {
    await p.close();
  }
}
async function lifecycle(p) {
  const { wait, sel, button, go, check } = actions(p);
  await go("discover/3", 1100);
  // Verify mode preference persists across reload
  await sel("header .modeSwitch button").nth(1).click();
  await p.reload();
  await sel(".ch2").waitFor();
  assert.equal(
    await p.evaluate(() => document.documentElement.dataset.mode),
    "research",
  );
  await sel("header .modeSwitch button").nth(0).click();
  assert.equal(
    await p.evaluate(() => document.documentElement.dataset.mode),
    "guided",
  );
  await p.mouse.move(300, 400);
  await p.mouse.wheel(0, 900);
  await sel(".ch3").waitFor();
  await p.mouse.wheel(0, -900);
  await sel(".ch2").waitFor();
  await sel(".progress a").nth(0).click();
  await wait(1100);
  await p.goBack();
  await sel(".ch2").waitFor();
  await p.goForward();
  await sel(".ch0").waitFor();
  await button("Jeda animasi").click();
  await wait(740);
  assert.equal(await p.evaluate(() => window.pendingFrames()), 0);
  await button("Lanjutkan animasi").click();
  await button("Pengaturan tampilan").click();
  const select = sel("dialog select");
  for (const option of ["Low", "High", "Ultra", "2D", "Balanced"]) {
    await select.selectOption(option);
    await sel('canvas[data-quality="' + option + '"]').waitFor();
    await wait(240);
  }
  await p.getByLabel("Kurangi gerakan").check();
  await button("Selesai").click();
  await go("graph", 750);
  const loss = await sel("canvas").evaluate((canvas) => {
    const ext = canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context");
    if (ext) ext.loseContext();
    return !!ext;
  });
  if (loss) {
    await sel('canvas[data-quality="2D"]').waitFor();
    await graphPixels(p, "context loss / Canvas 2D", true);
    await button("Pengaturan tampilan").click();
    await button("Coba WebGL kembali").click();
    await button("Selesai").click();
    await sel("canvas[data-quality=Balanced]").waitFor();
    await graphPixels(p, "context recovery / WebGL");
  }
  report.contextLoss = loss;
  for (let i = 0; i < 3; i++) {
    await go("atlas", 350);
    await go("lexical", 350);
    assert.equal(await sel("canvas").count(), 0);
  }
  await wait(700);
  assert.equal(await p.evaluate(() => window.pendingFrames()), 0);
  log(
    "subpath reload, native forward/backward wheel and browser history, pause, quality levels, reduced motion, context loss and repeated routes",
  );
  const bad = await open(main);
  const mask = "**/" + ID + "/manifest.json";
  await bad.route(mask, (route) =>
    route.fulfill({ json: { schema_version: 1 } }),
  );
  await bad.goto(root);
  await bad.getByRole("alert").waitFor();
  await bad.unroute(mask);
  await bad.getByText("Coba lagi").click();
  await bad.locator(".hero").waitFor();
  await bad.close();
  log("corrupted manifest rejected and retry recovers");
}
try {
  const p = await open(main);
  await perf(p);
  if (smoke) {
    for (const r of [
      "discover/3",
      "discover/5",
      "discover/6",
      "gnn",
      "graph",
      "overview",
    ]) {
      await actions(p).go(r, 1350);
      await actions(p).shot(r.replace("/", "-"));
    }
    await p.setViewportSize({ width: 320, height: 640 });
    for (const r of [
      "discover/1",
      "discover/3",
      "gnn",
      "lexical",
      "benchmark",
    ]) {
      await actions(p).go(r, 1200);
      await actions(p).shot("compact-" + r.replace("/", "-"));
    }
  } else {
    if (!process.argv.includes("--workspace")) await walkthrough(p);
    await explore(p);
    await lifecycle(p);
    await p.close();
    await devices();
  }
  assert.deepEqual(errors, []);
  report.complete = true;
} finally {
  console.log(errors, warnings.slice(0, 4));
  writeFileSync(
    folder + (smoke ? "smoke" : "results") + ".json",
    JSON.stringify(report, null, 2),
  );
  await browser.close();
  await server.close();
}
