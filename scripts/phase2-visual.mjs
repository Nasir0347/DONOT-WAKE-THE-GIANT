import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { unzipSync } from "fflate";
const archives = [
  process.env.GIANT_VISUAL_BASELINE,
  process.env.GIANT_VISUAL_CANDIDATE ??
    "release/dont-wake-the-giant-standalone.zip",
].map((file) => unzipSync(readFileSync(file)));
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const evidence = process.env.GIANT_VISUAL_OUTPUT ?? "release/phase2-evidence";
try {
  const pictures = [];
  for (let variant = 0; variant < archives.length; variant++) {
    const page = await browser.newPage({
      viewport: { width: 907, height: 510 },
      deviceScaleFactor: 1,
    });
    await page.addInitScript((basic) => {
      const save = JSON.stringify({
        version: 1,
        settings: { reduced: true, quality: "medium" },
      });
      if (!basic) localStorage.setItem("dwg-save", save);
      else {
        window.CrazyGames = {
          SDK: {
            init: async () => {},
            environment: "local",
            data: { getItem: () => save, setItem: () => {} },
            game: {
              loadingStart() {},
              loadingStop() {},
              gameplayStart() {},
              gameplayStop() {},
            },
          },
        };
      }
    }, Boolean(process.env.GIANT_VISUAL_CANDIDATE));
    await page.route("https://giant-check.invalid/**", async (route) => {
      const path =
        new URL(route.request().url()).pathname.slice(1) || "index.html";
      const data = archives[variant][path];
      if (!data) return route.fulfill({ status: 404, body: "" });
      await route.fulfill({
        contentType: path.endsWith(".js")
          ? "text/javascript"
          : path.endsWith(".css")
            ? "text/css"
            : "text/html",
        body: Buffer.from(data),
      });
    });
    await page.goto("https://giant-check.invalid/?metrics");
    await page.locator('#interface[data-screen="play"]').waitFor();
    await page.waitForTimeout(1800);
    const screenshot = await page.locator("#scene canvas").screenshot({
      path: evidence + "/" + (variant ? "after" : "before") + "-visual.png",
    });
    pictures.push(screenshot.toString("base64"));
    await page.close();
  }
  const page = await browser.newPage();
  const diff = await page.evaluate(async (base64) => {
    const rgba = async (data) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, image.width, image.height).data;
    };
    const [before, after] = await Promise.all(base64.map(rgba));
    if (before.length !== after.length)
      throw Error("Visual comparison sizes differ");
    let largeDiff = 0;
    let total = 0;
    for (let i = 0; i < before.length; i += 4) {
      const max = Math.max(
        ...[0, 1, 2].map((j) => Math.abs(before[i + j] - after[i + j])),
      );
      total += max;
      if (max > 16) largeDiff++;
    }
    return {
      pixels: before.length / 4,
      pixelsOver16: largeDiff,
      meanMaxChannelDelta: total / (before.length / 4),
    };
  }, pictures);
  writeFileSync(
    evidence + "/visual-compare.json",
    JSON.stringify(diff, null, 2),
  );
  console.log(JSON.stringify(diff));
} finally {
  await browser.close();
}
