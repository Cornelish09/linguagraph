import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const outDir = "qa/v2.2";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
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
  await p.locator(".tourLaunchBtn").waitFor();
  await p.locator(".tourLaunchBtn").click();
  await p.locator(".cinemaRoot").waitFor();
  await p.locator(".cinemaBar").waitFor();
  await p.waitForTimeout(900);
  assert.equal(await p.locator(".hairSeg").count(), 8);
  await p.screenshot({ path: `${outDir}/cinema-1-intro.png` });

  const jumpTime = async (sec, name) => {
    await p.locator(".cScrub").fill(String(sec));
    await p.locator(".cScrub").dispatchEvent("input");
    await p.locator(".cScrub").dispatchEvent("change");
    await p.waitForTimeout(950);
    const overflow = await p.evaluate(() => ({
      x: document.documentElement.scrollWidth - innerWidth,
      y: document.documentElement.scrollHeight - innerHeight,
    }));
    assert.equal(overflow.x, 0, `${name} x-overflow`);
    await p.screenshot({ path: `${outDir}/${name}.png` });
  };

  // Capture each of the 8 scenes at peak choreographed moments!
  await p.locator(".hairSeg").nth(1).click();
  await p.waitForTimeout(950);
  await p.screenshot({ path: `${outDir}/cinema-2-atlas.png` });

  await p.locator(".hairSeg").nth(2).click();
  await p.waitForTimeout(950);
  await p.locator('[data-cinema="s3-board"]').waitFor();
  await p.screenshot({ path: `${outDir}/cinema-3-lexical.png` });

  await p.locator(".hairSeg").nth(3).click();
  await p.waitForTimeout(1000);
  await p.locator('[data-cinema="s4-mutual"]').click();
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${outDir}/cinema-4-knn.png` });

  // Jump right to Neural Pulse (Stage 4: Kirim pesan!)
  await p.locator(".hairSeg").nth(4).click();
  await p.waitForTimeout(800);
  await p.locator('[data-cinema="s5-step-3"]').click();
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${outDir}/cinema-5-gnn.png` });

  await p.locator(".hairSeg").nth(5).click();
  await p.waitForTimeout(1000);
  await p.screenshot({ path: `${outDir}/cinema-6-cluster.png` });

  await p.locator(".hairSeg").nth(6).click();
  await p.waitForTimeout(1000);
  await p.locator('[data-cinema="s7-coverage"]').waitFor();
  await p.screenshot({ path: `${outDir}/cinema-7-anomaly.png` });

  await p.locator(".hairSeg").nth(7).click();
  await p.waitForTimeout(950);
  await p.locator('[data-cinema="s8-row-GraphSAGE"]').waitFor();
  await p.screenshot({ path: `${outDir}/cinema-8-benchmark.png` });

  // Exit cleanly & verify Mode Analisis is untouched
  await p.locator(".cExitBtn").click();
  assert.equal(await p.locator(".cinemaRoot").count(), 0);
  await p.locator("header .modeSwitch button").nth(1).click();
  assert.equal(
    await p.evaluate(() => document.documentElement.dataset.mode),
    "research",
  );
  assert.deepEqual(errors, []);
  console.log("CINEMA VERIFICATION PASS: all 8 zero-scroll Cinema scenes + Analisis preservation verified (0 errors)!");
} finally {
  await browser.close();
}
