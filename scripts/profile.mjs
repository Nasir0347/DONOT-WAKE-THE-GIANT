import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const base = process.env.GIANT_CAPTURE_URL ?? "http://127.0.0.1:4173/";
const samples = [];
try {
  for (const [width, height, touch] of [
    [1366, 768, false],
    [390, 844, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: 1,
    });
    await page.goto(base + "?metrics");
    await page.locator('#interface[data-screen="play"]').waitFor();
    await page.waitForTimeout(4400);
    const before = await page.evaluate(() => window.gameMetrics());
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("r");
      await page.waitForTimeout(120);
    }
    const after = await page.evaluate(() => window.gameMetrics());
    samples.push({ width, height, touch, before, after });
    await page.close();
  }
  writeFileSync(
    "docs/render-current.json",
    JSON.stringify(samples, null, 2) + "\n",
  );
  console.log(JSON.stringify(samples, null, 2));
} finally {
  await browser.close();
}
