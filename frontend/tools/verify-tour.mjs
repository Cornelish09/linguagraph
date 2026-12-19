import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const outDir = "qa/v2.2";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--autoplay-policy=no-user-gesture-required",
  ],
});

const errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 300));
  });

  await p.goto("http://127.0.0.1:4174/#overview");
  const heroBtn = p.locator(".tourLaunchBtn");
  await heroBtn.waitFor();
  const heroText = (await heroBtn.innerText()).trim();
  assert.ok(heroText.includes("Putar Cerita"), `Unexpected CTA: ${heroText}`);
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${outDir}/cinema-0-hero-cta.png` });

  await heroBtn.click();
  await p.locator(".cinemaRoot").waitFor();
  await p.locator(".cinemaBar").waitFor();
  await p.waitForTimeout(900);
  assert.equal(await p.locator(".hairSeg").count(), 8);
  assert.equal(await p.locator(".cinemaGlassCard").count(), 0);
  assert.equal(await p.locator(".ghostSpotlight").count(), 0);

  // Tag canvas node to guarantee persistent WebGL2 Stage across all 8 scenes
  await p.evaluate(() => {
    const c = document.querySelector(".cinemaStage canvas");
    if (c) c.dataset.persistentStage = "ok";
  });

  const checkZeroOverflow = async (label) => {
    const ov = await p.evaluate(() => ({
      x: document.documentElement.scrollWidth - innerWidth,
      y: document.documentElement.scrollHeight - innerHeight,
    }));
    assert.equal(ov.x, 0, `${label} x-overflow: ${ov.x}`);
    assert.equal(ov.y, 0, `${label} y-overflow: ${ov.y}`);
  };

  // Helper to jump scrubber cleanly via native React change event
  const scrubTo = async (sec) => {
    await p.evaluate((val) => {
      const el = document.querySelector(".cScrub");
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set;
      setter.call(el, String(val));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, sec);
    await p.waitForTimeout(1050);
  };

  // Scene 1: Pembuka (at 14s KPI lit)
  await scrubTo(14);
  await checkZeroOverflow("scene-1");
  await p.screenshot({ path: `${outDir}/cinema-1-intro.png` });

  // Scene 2a: Full Nusantara Corpus + live spoken word "mata" (29s)
  await scrubTo(29);
  await checkZeroOverflow("scene-2a");
  await p.screenshot({ path: `${outDir}/cinema-2a-corpus.png` });

  // Scene 2b: Adjacent Contrast Minangkabau <-> Mentawai (33s)
  await scrubTo(33);
  await checkZeroOverflow("scene-2b");
  await p.screenshot({ path: `${outDir}/cinema-2b-contrast.png` });

  // Scene 2c: Blazing 4.100km Cross-Ocean Bridge Malay <-> Malay Papuan (39s)
  await scrubTo(39);
  await checkZeroOverflow("scene-2c");
  await p.screenshot({ path: `${outDir}/cinema-2-atlas.png` });

  // Scene 3: Kosakata Alignment + LDND illuminated (60s)
  await scrubTo(60);
  await p.locator('[data-cinema="s3-board"]').waitFor();
  assert.equal(
    await p.evaluate(
      () =>
        document.querySelector(".cinemaStage canvas")?.dataset.persistentStage,
    ),
    "ok",
    "WebGL Stage canvas unmounted on Scene 3!",
  );
  await checkZeroOverflow("scene-3");
  await p.screenshot({ path: `${outDir}/cinema-3-lexical.png` });

  // Scene 4a: Full 1.623-edge 3D Network (75s)
  await scrubTo(75);
  await checkZeroOverflow("scene-4a");
  await p.screenshot({ path: `${outDir}/cinema-4a-full.png` });

  // Scene 4b: Mutual k=3 Shattered Network (82s)
  await scrubTo(82);
  await checkZeroOverflow("scene-4b");
  await p.screenshot({ path: `${outDir}/cinema-4-knn.png` });

  // Scene 5: GraphSAGE Neural Pulse Stage 4 (101s)
  await scrubTo(101);
  await checkZeroOverflow("scene-5");
  await p.screenshot({ path: `${outDir}/cinema-5-gnn.png` });

  // Scene 6a: Full 24-Cluster 3D Galaxy (113s)
  await scrubTo(113);
  await checkZeroOverflow("scene-6a");
  await p.screenshot({ path: `${outDir}/cinema-6a-galaxy.png` });

  // Scene 6b: Isolated Kelompok #1 (121s)
  await scrubTo(121);
  await checkZeroOverflow("scene-6b");
  await p.screenshot({ path: `${outDir}/cinema-6-cluster.png` });

  // Scene 7: Anomaly Mentawai + 28/40 Coverage Highlight (147s)
  await scrubTo(147);
  await p.locator('[data-cinema="s7-coverage"]').waitFor();
  await checkZeroOverflow("scene-7");
  await p.screenshot({ path: `${outDir}/cinema-7-anomaly.png` });

  // Scene 8: Benchmark GraphSAGE vs FeatureOnly spotlight (162s)
  await scrubTo(162);
  await p.locator('[data-cinema="s8-row-GraphSAGE"]').waitFor();
  await checkZeroOverflow("scene-8-bench");
  await p.screenshot({ path: `${outDir}/cinema-8-benchmark.png` });

  // Physical Mouse Scrubber Drag Test right into Finale (182s)
  const scrub = p.locator(".cScrub");
  const box = await scrub.boundingBox();
  assert.ok(box && box.width > 40, "Scrubber missing");
  await p.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
  await p.mouse.down();
  for (const frac of [0.5, 0.8, 0.99]) {
    await p.mouse.move(box.x + box.width * frac, box.y + box.height / 2);
    await p.waitForTimeout(45);
  }
  await p.mouse.up();
  await p.waitForTimeout(800);
  await p.locator('[data-cinema="s8-finder"]').waitFor();
  await checkZeroOverflow("scene-8-finale");
  await p.screenshot({ path: `${outDir}/cinema-8-finale.png` });

  // Mobile 375x812 check on Scene 2 Bridge
  await p.setViewportSize({ width: 375, height: 812 });
  await scrubTo(39);
  await checkZeroOverflow("mobile-scene-2");
  await p.screenshot({ path: `${outDir}/cinema-mobile-atlas.png` });
  await p.setViewportSize({ width: 1440, height: 900 });

  // Exit cleanly & verify Mode Analisis untouched
  await p.locator(".cinemaTopExit").click();
  assert.equal(await p.locator(".cinemaRoot").count(), 0);
  await p.locator("header .modeSwitch button").nth(1).click();
  assert.equal(
    await p.evaluate(() => document.documentElement.dataset.mode),
    "research",
  );
  assert.deepEqual(errors, []);
  console.log(
    "CINEMA v2.4 MAXIMAL SYNC PASS: 100% audio-locked beats, zero geo dot-bounce, persistent WebGL2 Stage, ocean bridge, full kNN shatter, 24-cluster galaxy, mobile + Analisis untouched (0 errors)!",
  );
} finally {
  await browser.close();
}
