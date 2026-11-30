import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const base = process.env.GIANT_REVIEW_URL ?? "http://127.0.0.1:4187/review/";
const output = "release/visual-review";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const matrix = [
  ["desktop", 1366, 768, false],
  ["mobile-portrait", 390, 844, true],
  ["mobile-landscape", 844, 390, true],
  ["tablet", 820, 1180, true],
];
const gallery = [];
const errors = [];
const action = (page, id) =>
  page.locator(`[data-action="${id}"]`).last().click();
const fixture = (page, name) =>
  page.evaluate((name) => window.giantVisualReview(name), name);

async function take(page, dir, name, screen) {
  if (screen)
    await page.locator(`#interface[data-screen="${screen}"]`).waitFor();
  await page.waitForTimeout(160);
  await page.screenshot({
    path: join(output, dir, name + ".png"),
    timeout: 45000,
  });
  gallery.push({ device: dir, screenshot: name, screen: screen ?? "loading" });
  console.log(dir + "/" + name);
}
try {
  for (const [dir, width, height, touch] of matrix) {
    if (
      process.env.GIANT_REVIEW_DEVICE &&
      process.env.GIANT_REVIEW_DEVICE !== dir
    )
      continue;
    mkdirSync(join(output, dir), { recursive: true });
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: 1,
    });
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(60000);
    if (process.env.GIANT_REVIEW_REFRESH === "1") {
      await page.goto(base);
      await page.locator('#interface[data-screen="play"]').waitFor();
      await action(page, "pause");
      await action(page, "home");
      await action(page, "modes");
      await take(page, dir, "10-game-modes", "modes");
      await action(page, "home");
      await action(page, "shop");
      await take(page, dir, "11-skin-shop", "shop");
      await page.close();
      continue;
    }
    await page.route("**/*.js", (route) => route.abort());
    await page.goto(base);
    await page.locator(".boot").waitFor();
    await take(page, dir, "01-loading");
    await page.unroute("**/*.js");
    await page.goto(base + "?visual-review");
    await page.waitForFunction(
      () => typeof window.giantVisualReview === "function",
    );
    await take(page, dir, "03-first-mission", "play");
    await action(page, "pause");
    await action(page, "controls");
    await take(page, dir, "04-tutorial", "controls");
    await take(page, dir, "13-controls", "controls");
    await action(page, "close-controls");
    await take(page, dir, "14-pause", "pause");
    await action(page, "home");
    await take(page, dir, "02-main-menu", "home");
    await page.evaluate(() =>
      localStorage.setItem(
        "dwg-save",
        JSON.stringify({
          version: 1,
          intro: true,
          coins: 240,
          stars: { 1: 3, 2: 2, 3: 3, 4: 2, 5: 3, 6: 3, 7: 2 },
        }),
      ),
    );
    await page.reload();
    await page.waitForFunction(
      () => typeof window.giantVisualReview === "function",
    );
    await action(page, "worlds");
    await take(page, dir, "08-world-selection", "worlds");
    await action(page, "world:0");
    await take(page, dir, "09-mission-selection", "levels");
    await action(page, "home");
    for (const [id, name, screen] of [
      ["modes", "10-game-modes", "modes"],
      ["shop", "11-skin-shop", "shop"],
      ["settings", "12-settings", "settings"],
      ["achievements", "17-achievements", "achievements"],
      ["credits", "18-credits", "credits"],
    ]) {
      await action(page, id);
      await take(page, dir, name, screen);
      await action(page, "home");
    }
    await action(page, "modes");
    await action(page, "mode:daily");
    await take(page, dir, "19-daily-challenge", "daily");
    for (const [id, name, screen] of [
      ["hide", "05-gameplay", "play"],
      ["warning", "06-guardian-suspicious", "play"],
      ["chase", "07-guardian-chase", "play"],
      ["win", "15-victory", "win"],
      ["fail", "16-failure", "fail"],
      ["endless", "20-endless-mode", "fail"],
    ]) {
      await fixture(page, id);
      await take(page, dir, name, screen);
    }
    if (dir === "desktop") {
      for (let world = 0; world < 10; world++) {
        await fixture(page, "world-" + world);
        await take(page, dir, "world-" + (world + 1), "play");
      }
    }
    await page.close();
  }
  writeFileSync(
    join(output, "results.json"),
    JSON.stringify({ gallery, errors }, null, 2) + "\n",
  );
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
}
