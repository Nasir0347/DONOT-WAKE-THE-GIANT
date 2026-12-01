import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";

const root = "release/FINAL_V1.1_CRAZYGAMES/BEFORE_AFTER_SCREENSHOTS";
const inputs = {
  before: "release/pre-combined-visual",
  after: "dist/visualqa",
};
const server = createServer(async (req, res) => {
  const route = new URL(req.url, "http://127.0.0.1").pathname.match(
    /^\/(before|after)\/(.*)$/,
  );
  if (!route) return res.writeHead(404).end();
  const dir = resolve(inputs[route[1]]);
  const file = resolve(dir, route[2] || "index.html");
  if (!file.startsWith(dir + sep)) return res.writeHead(404).end();
  const type = file.endsWith(".js")
    ? "text/javascript"
    : file.endsWith(".css")
      ? "text/css"
      : file.endsWith(".webp")
        ? "image/webp"
        : "text/html";
  try {
    res.writeHead(200, { "Content-Type": type }).end(await readFile(file));
  } catch {
    res.destroy();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const evidence = [];
try {
  for (const variant of Object.keys(inputs)) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() =>
      localStorage.setItem(
        "dwg-save",
        JSON.stringify({
          version: 1,
          settings: { reduced: true, quality: "medium" },
        }),
      ),
    );
    await page.goto(
      "http://127.0.0.1:" +
        server.address().port +
        "/" +
        variant +
        "/?visual-review&metrics",
    );
    await page.waitForFunction(
      () => typeof window.giantVisualReview === "function",
      null,
      { timeout: 60000 },
    );
    for (let world = 0; world < 10; world++) {
      await page.evaluate(
        (index) => window.giantVisualReview("world-" + index),
        world,
      );
      const level = world * 10 + 1;
      await page.waitForFunction(
        (expected) => window.gameMetrics().n === expected,
        level,
      );
      const name =
        "world-" + String(world + 1).padStart(2, "0") + "-" + variant + ".png";
      await page.screenshot({ path: root + "/" + name, timeout: 60000 });
      const { calls, triangles } = await page.evaluate(() =>
        window.gameMetrics(),
      );
      evidence.push({
        world: world + 1,
        level,
        variant,
        file: name,
        calls,
        triangles,
        errors: [...errors],
      });
      console.log(variant, level, name);
    }
    await page.close();
  }
  await writeFile(
    root + "/capture-log.json",
    JSON.stringify(evidence, null, 2),
  );
  if (evidence.some(({ errors }) => errors.length))
    throw Error("A world recorded a page exception");
} finally {
  await browser.close();
  server.close();
}
