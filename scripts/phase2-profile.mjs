import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const name = process.argv[2];
const base = process.argv[3] ?? "http://127.0.0.1:4193/nested/game/";
const opts = process.argv.includes("--software")
  ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
  : ["--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ channel: "chrome", args: opts });
const rows = [];
const output = "release/phase2-evidence";
mkdirSync(output, { recursive: true });
try {
  for (const [profile, width, height, touch] of [
    ["desktop", 1366, 768, false],
    ["phone", 390, 844, true],
  ]) {
    for (let trial = 1; trial <= 3; trial++) {
      const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
        hasTouch: touch,
        isMobile: touch,
      });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send("Performance.enable");
      const trace = [];
      cdp.on("Tracing.dataCollected", ({ value }) => trace.push(...value));
      const traced = new Promise((resolve) =>
        cdp.once("Tracing.tracingComplete", resolve),
      );
      await cdp.send("Tracing.start", {
        categories:
          "devtools.timeline,v8,blink.user_timing,disabled-by-default-v8.cpu_profiler",
      });
      await page.goto(base + "?metrics", { timeout: 60000 });
      await page
        .locator('#interface[data-screen="play"]')
        .waitFor({ timeout: 60000 });
      await page.waitForTimeout(3500);
      await cdp.send("Tracing.end");
      await traced;
      const detail = await page.evaluate(() => {
        const canvas = document.querySelector("#scene canvas");
        const gl = canvas.getContext("webgl2");
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          m: window.gameMetrics(),
          marks: Object.fromEntries(
            performance
              .getEntriesByType("mark")
              .filter((mark) => mark.name.startsWith("dwg:"))
              .map((mark) => [mark.name.slice(4), mark.startTime]),
          ),
          renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
          dpr: devicePixelRatio,
          buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          fcp: performance.getEntriesByName("first-contentful-paint")[0]
            ?.startTime,
        };
      });
      const perf = Object.fromEntries(
        (await cdp.send("Performance.getMetrics")).metrics
          .filter(({ name }) =>
            ["JSHeapUsedSize", "Nodes", "TaskDuration"].includes(name),
          )
          .map(({ name, value }) => [name, value]),
      );
      const prefix = output + "/" + name + "-" + profile + "-" + trial;
      if (trial === 1)
        writeFileSync(
          prefix + "-trace.json",
          JSON.stringify({ traceEvents: trace }),
        );
      const tasks = trace.filter((e) => e.name === "RunTask" && e.dur >= 50000);
      const row = {
        profile,
        trial,
        ...detail,
        ...perf,
        traceLongTasks: tasks.length,
      };
      rows.push(row);
      console.log(JSON.stringify(row));
      await context.close();
    }
  }
} finally {
  writeFileSync(output + "/" + name + ".json", JSON.stringify(rows, null, 2));
  await browser.close();
}
