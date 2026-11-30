import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";

const base =
  process.env.GIANT_CAPTURE_URL ?? "http://127.0.0.1:4180/nested/game/";
const launch = {
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
};
const browser = await chromium.launch({ ...launch, channel: "chrome" });
const samples = [];
try {
  for (const [width, height, hasTouch] of [
    [1366, 768, false],
    [390, 844, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch,
      isMobile: hasTouch,
      deviceScaleFactor: 1,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base + "?metrics");
    await page.locator('#interface[data-screen="play"]').waitFor();
    await page.waitForTimeout(4000);
    const metrics = () => page.evaluate(() => window.gameMetrics());
    const before = await metrics();
    const transfer = await page.evaluate(() => ({
      firstContentfulPaint: performance.getEntriesByName(
        "first-contentful-paint",
      )[0]?.startTime,
      initialTransferBytes: performance
        .getEntriesByType("navigation")
        .concat(performance.getEntriesByType("resource"))
        .filter((entry) => entry.startTime < window.gameMetrics().firstPaint)
        .reduce((total, entry) => total + entry.transferSize, 0),
      initialDecodedBytes: performance
        .getEntriesByType("navigation")
        .concat(performance.getEntriesByType("resource"))
        .filter((entry) => entry.startTime < window.gameMetrics().firstPaint)
        .reduce((total, entry) => total + entry.decodedBodySize, 0),
    }));
    const restarts = hasTouch ? 5 : 50;
    for (let i = 0; i < restarts; i++) await page.keyboard.press("r");
    await page.waitForTimeout(650);
    const after = await metrics();
    assert.equal(after.n, 1);
    assert.equal(after.screen, "play");
    assert.equal(after.geometries, before.geometries);
    assert.equal(after.textures, before.textures);
    assert.deepEqual(errors, []);
    samples.push({
      width,
      height,
      hasTouch,
      restarts,
      before,
      after,
      ...transfer,
    });
    console.log(JSON.stringify(samples.at(-1)));
    await page.close();
  }
} finally {
  await browser.close();
}

const edge = await chromium.launch({ ...launch, channel: "msedge" });
try {
  const page = await edge.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => {
        throw new DOMException("Storage denied", "SecurityError");
      },
    });
  });
  await page.goto(base + "?metrics");
  await page.locator('#interface[data-screen="play"]').waitFor();
  await page.keyboard.press("p");
  await page.locator('#interface[data-screen="pause"]').waitFor();
  await page.keyboard.press("p");
  await page.locator('#interface[data-screen="play"]').waitFor();
  await page.evaluate(() => {
    const gl = document.querySelector("#scene canvas").getContext("webgl2");
    const extension = gl.getExtension("WEBGL_lose_context");
    if (!extension) throw Error("WEBGL_lose_context not available");
    window.restoreQAContext = () => extension.restoreContext();
    extension.loseContext();
  });
  await page.locator('#interface[data-screen="error"]').waitFor();
  await page.evaluate(() => window.restoreQAContext());
  await page.locator('#interface[data-screen="play"]').waitFor();
  console.log(
    "Edge: opened, paused and resumed with storage denied, then recovered from WebGL context loss.",
  );
} finally {
  await edge.close();
  writeFileSync(
    "release/performance-samples.json",
    JSON.stringify(samples, null, 2) + "\n",
  );
}
