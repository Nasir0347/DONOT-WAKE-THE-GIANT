import { chromium } from "@playwright/test";
import {
  mkdirSync,
  copyFileSync,
  writeFileSync,
  existsSync,
  readFileSync,
} from "node:fs";

const base = process.env.GIANT_REVIEW_URL ?? "http://127.0.0.1:5173/";
const out = "docs/visual-review";
mkdirSync(out, { recursive: true });
const refresh = process.argv.includes("--refresh-affected");
for (const [source, target] of [
  ["gameplay-desktop.png", "before-desktop.png"],
  ["gameplay-portrait.png", "before-mobile-portrait.png"],
]) {
  if (!existsSync(out + "/" + target))
    copyFileSync("marketing/" + source, out + "/" + target);
}

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const status = refresh
  ? JSON.parse(readFileSync(out + "/results.json", "utf8")).captures
  : [];
const errors = [];
function contextOptions(width, height, touch) {
  return {
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 1,
  };
}
async function setup(width, height, touch) {
  const page = await browser.newPage(contextOptions(width, height, touch));
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem("dwg-save")) {
      localStorage.setItem(
        "dwg-save",
        JSON.stringify({
          version: 1,
          intro: true,
          coins: 240,
          stars: { 1: 3, 2: 2, 3: 3 },
        }),
      );
    }
  });
  await page.goto(base + "?visual-review", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => typeof window.giantVisualReview === "function",
    { timeout: 45000 },
  );
  return page;
}
async function take(page, name, screen) {
  if (screen)
    await page
      .locator('#interface[data-screen="' + screen + '"]')
      .waitFor({ timeout: 25000 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: out + "/" + name + ".png", timeout: 45000 });
  const existing = status.findIndex((entry) => entry.name === name);
  if (existing >= 0) status.splice(existing, 1);
  status.push({
    name,
    width: page.viewportSize().width,
    height: page.viewportSize().height,
    screen: await page.locator("#interface").getAttribute("data-screen"),
  });
  console.log(name);
}
const action = (page, name) =>
  page
    .locator('[data-action="' + name + '"]')
    .last()
    .click({ timeout: 15000 });
const fixture = (page, value) =>
  page.evaluate((name) => window.giantVisualReview(name), value);

try {
  if (refresh) {
    const desktop = await setup(1366, 768, false);
    for (const [name, screen] of [
      ["tutorial", "play"],
      ["warning", "play"],
      ["chase", "play"],
      ["win", "win"],
      ["final", "final"],
    ]) {
      await fixture(desktop, name);
      await take(desktop, "desktop-" + name, screen);
    }
    await desktop.close();
    for (const [device, width, height] of [
      ["mobile-portrait", 390, 844],
      ["mobile-landscape", 844, 390],
      ["tablet-portrait", 768, 1024],
      ["tablet-landscape", 1080, 607],
    ]) {
      const page = await setup(width, height, true);
      await take(page, device + "-home", "home");
      if (device === "mobile-portrait") {
        await fixture(page, "tutorial");
        await take(page, "mobile-portrait-tutorial", "play");
      }
      await fixture(page, "hide");
      await take(page, device + "-gameplay", "play");
      await fixture(page, "win");
      await take(page, device + "-victory", "win");
      await page.close();
    }
  } else {
    const desktop = await setup(1366, 768, false);
    await take(desktop, "desktop-home", "home");
    await action(desktop, "worlds");
    await take(desktop, "desktop-adventure", "worlds");
    await action(desktop, "world:1");
    await take(desktop, "desktop-locked-world", "levels");
    await action(desktop, "home");
    for (const [name, screen] of [
      ["settings", "settings"],
      ["shop", "shop"],
      ["achievements", "achievements"],
      ["modes", "modes"],
      ["credits", "credits"],
    ]) {
      await action(desktop, name);
      await take(desktop, "desktop-" + name, screen);
      await action(desktop, "home");
    }
    await action(desktop, "modes");
    await action(desktop, "mode:daily");
    await take(desktop, "desktop-daily", "daily");
    for (const [name, screen] of [
      ["tutorial", "play"],
      ["warning", "play"],
      ["chase", "play"],
      ["win", "win"],
      ["fail", "fail"],
      ["endless", "fail"],
      ["final", "final"],
    ]) {
      await fixture(desktop, name);
      await take(desktop, "desktop-" + name, screen);
    }
    await fixture(desktop, "tutorial");
    await action(desktop, "pause");
    await take(desktop, "desktop-pause", "pause");
    await desktop.close();

    const boot = await browser.newPage(contextOptions(907, 510, false));
    await boot.route(
      "**/src/main.ts",
      (route) =>
        new Promise((resolve) =>
          setTimeout(() => {
            void route
              .abort()
              .catch(() => {})
              .finally(resolve);
          }, 15000),
        ),
    );
    await boot.goto(base, { waitUntil: "commit" });
    await boot.locator(".boot").waitFor();
    await take(boot, "desktop-loading");
    await boot.close();

    const noGL = await browser.newPage(contextOptions(907, 510, false));
    await noGL.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type.startsWith("webgl")) return null;
        return original.call(this, type, ...args);
      };
    });
    await noGL.goto(base, { waitUntil: "domcontentloaded" });
    await take(noGL, "desktop-error", "error");
    await noGL.close();

    for (const [device, width, height] of [
      ["mobile-portrait", 390, 844],
      ["mobile-landscape", 844, 390],
      ["tablet-portrait", 768, 1024],
      ["tablet-landscape", 1080, 607],
    ]) {
      const page = await setup(width, height, true);
      await take(page, device + "-home", "home");
      if (device === "mobile-portrait") {
        await fixture(page, "tutorial");
        await take(page, "mobile-portrait-tutorial", "play");
      }
      await action(page, "worlds");
      await take(page, device + "-adventure", "worlds");
      await fixture(page, "hide");
      await take(page, device + "-gameplay", "play");
      await fixture(page, "win");
      await take(page, device + "-victory", "win");
      await page.close();
    }
  }
} finally {
  await browser.close();
  writeFileSync(
    out + "/results.json",
    JSON.stringify({ captures: status, errors }, null, 2) + "\n",
  );
}
if (errors.length) throw Error(errors.join("\n"));
