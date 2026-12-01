import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  const states = (name) =>
    page
      .locator('#interface[data-screen="' + name + '"]')
      .waitFor({ timeout: 30000 });
  const metrics = () => page.evaluate(() => window.gameMetrics());
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const readyHeap = async () => {
    await cdp.send("HeapProfiler.collectGarbage");
    return (await cdp.send("Performance.getMetrics")).metrics.find(
      (item) => item.name === "JSHeapUsedSize",
    ).value;
  };
  await page.goto("http://127.0.0.1:4195/nested/game/?metrics&diagnostic");
  await states("play");
  await page
    .locator("#device-diagnostics")
    .filter({ hasText: "Startup" })
    .waitFor();
  const spawn = await metrics();
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(1200);
  await page.keyboard.up("ArrowUp");
  assert.ok((await metrics()).z < spawn.z);
  await page.keyboard.press("p");
  await states("pause");
  await page.keyboard.press("p");
  await states("play");
  const groups = [];
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press("r");
      await page.waitForTimeout(100);
    }
    groups.push({ stats: await metrics(), jsHeapAfterGc: await readyHeap() });
  }
  console.log(JSON.stringify({ groups }));
  assert.equal(groups[2].stats.geometries, groups[1].stats.geometries);
  assert.equal(groups[2].stats.textures, groups[1].stats.textures);
  await page.evaluate(() => {
    const ext = document
      .querySelector("#scene canvas")
      .getContext("webgl2")
      .getExtension("WEBGL_lose_context");
    window.restoreGiant = () => ext.restoreContext();
    ext.loseContext();
  });
  await states("error");
  await page.evaluate(() => window.restoreGiant());
  await states("play");
  console.log(
    "PASS Edge movement, pause, steady restart resource counts, and context restoration",
  );
} finally {
  await browser.close();
}
