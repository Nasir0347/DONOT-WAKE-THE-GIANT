import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { unzipSync } from "fflate";

const paths = {
  baseline: process.argv[2],
  candidate: process.argv[3],
};
const packages = Object.fromEntries(
  Object.entries(paths).map(([build, file]) => [
    build,
    unzipSync(readFileSync(file)),
  ]),
);
const sdk = `window.CrazyGames={SDK:{environment:'local',init:async()=>{},
  data:{getItem:()=>null,setItem:()=>{}},
  game:{loadingStart(){},loadingStop(){},
    gameplayStart(){window.releaseTiming.onStart();}, gameplayStop(){},
    settings:{muteAudio:false},addSettingsChangeListener(){}}
}};`;
const server = createServer((req, res) => {
  const match = new URL(req.url, "http://127.0.0.1").pathname.match(
    /^\/(baseline|candidate)\/(.*)$/,
  );
  const file = match?.[2] || "index.html";
  const body = match && packages[match[1]][file];
  if (!body) return res.writeHead(404).end();
  const type = file.endsWith(".js")
    ? "text/javascript"
    : file.endsWith(".css")
      ? "text/css"
      : "text/html";
  res
    .writeHead(200, {
      "Content-Type": type,
      "Content-Length": body.length,
      "Cache-Control": "no-store",
    })
    .end(body);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const out =
  process.env.GIANT_PROFILE_OUTPUT ?? "release/UPDATE_V1.1_CRAZYGAMES/evidence";
mkdirSync(out, { recursive: true });
const samples = [];
try {
  for (const [profile, width, height, touch] of [
    ["desktop", 1366, 768, false],
    ["phone-emulation", 390, 844, true],
  ]) {
    for (
      let trial = 1;
      trial <= Number(process.env.GIANT_PROFILE_TRIALS ?? 5);
      trial++
    ) {
      const order =
        trial % 2 ? ["baseline", "candidate"] : ["candidate", "baseline"];
      for (const build of order) {
        const context = await browser.newContext({
          viewport: { width, height },
          deviceScaleFactor: 1,
          hasTouch: touch,
          isMobile: touch,
        });
        const page = await context.newPage();
        await page.route("https://sdk.crazygames.com/**", (route) =>
          route.fulfill({ contentType: "text/javascript", body: sdk }),
        );
        await page.addInitScript(() => {
          const nativeRaf = window.requestAnimationFrame;
          const proto = WebGL2RenderingContext.prototype;
          const timing = {
            firstPlayable: null,
            firstDraw: null,
            contextReady: null,
            retryDown: null,
            retryDraw: null,
            drawCalls: 0,
            triangles: 0,
            currentDraws: 0,
            currentTriangles: 0,
            frames: [],
            objects: { buffers: 0, textures: 0, programs: 0 },
            onStart() {
              this.firstPlayable ??= performance.now();
            },
          };
          const getContext = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            const ctx = getContext.call(this, type, ...args);
            if (ctx && type === "webgl2")
              timing.contextReady ??= performance.now();
            return ctx;
          };
          timing.glStartup = {};
          for (const name of [
            "compileShader",
            "linkProgram",
            "getProgramParameter",
            "getShaderParameter",
            "bufferData",
            "texImage2D",
            "texSubImage2D",
          ]) {
            const original = proto[name];
            proto[name] = function (...args) {
              if (timing.firstPlayable !== null)
                return original.apply(this, args);
              const start = performance.now();
              const result = original.apply(this, args);
              const elapsed = performance.now() - start;
              const entry = (timing.glStartup[name] ??= {
                count: 0,
                sum: 0,
                max: 0,
              });
              entry.count++;
              entry.sum += elapsed;
              entry.max = Math.max(entry.max, elapsed);
              return result;
            };
          }
          window.releaseTiming = timing;
          window.addEventListener(
            "keydown",
            (event) => {
              if (event.code === "KeyR") {
                timing.retryDown = performance.now();
                timing.retryDraw = null;
              }
            },
            { capture: true },
          );
          for (const [name, indexed, instanced] of [
            ["drawElements", true, false],
            ["drawArrays", false, false],
            ["drawElementsInstanced", true, true],
            ["drawArraysInstanced", false, true],
            ["drawRangeElements", true, false],
          ]) {
            const native = proto[name];
            proto[name] = function (...args) {
              const result = native.apply(this, args);
              const when = performance.now();
              timing.firstDraw ??= when;
              if (timing.retryDown !== null && timing.retryDraw === null)
                timing.retryDraw = when;
              timing.currentDraws++;
              const mode = args[0];
              const count =
                args[name === "drawRangeElements" ? 3 : indexed ? 1 : 2];
              const instances = instanced ? args[indexed ? 4 : 3] : 1;
              if (mode === 4)
                timing.currentTriangles += (count / 3) * instances;
              if (mode === 5 || mode === 6)
                timing.currentTriangles += Math.max(0, count - 2) * instances;
              return result;
            };
          }
          for (const [type, key] of [
            ["Buffer", "buffers"],
            ["Texture", "textures"],
            ["Program", "programs"],
          ]) {
            const create = proto["create" + type];
            const del = proto["delete" + type];
            const alive = new WeakSet();
            proto["create" + type] = function (...args) {
              const object = create.apply(this, args);
              if (object) {
                alive.add(object);
                timing.objects[key]++;
              }
              return object;
            };
            proto["delete" + type] = function (object) {
              if (object && alive.delete(object)) timing.objects[key]--;
              return del.call(this, object);
            };
          }
          window.requestAnimationFrame = (callback) =>
            nativeRaf((timestamp) => {
              timing.currentDraws = 0;
              timing.currentTriangles = 0;
              callback(timestamp);
              if (timing.currentDraws) {
                timing.drawCalls = timing.currentDraws;
                timing.triangles = timing.currentTriangles;
                timing.frames.push(timestamp);
              }
            });
        });
        const cdp = await context.newCDPSession(page);
        await cdp.send("Performance.enable");
        await page.goto(base + "/" + build + "/", { timeout: 60000 });
        await page
          .locator('#interface[data-screen="play"]')
          .waitFor({ timeout: 60000 });
        if (trial > 5) {
          const startup = await page.evaluate(() => {
            const t = window.releaseTiming;
            return {
              firstPlayable: t.firstPlayable,
              firstDraw: t.firstDraw,
              contextReady: t.contextReady,
              glStartup: t.glStartup,
            };
          });
          const row = { build, profile, trial, ...startup };
          samples.push(row);
          console.log(JSON.stringify(row));
          await context.close();
          continue;
        }
        await page.waitForFunction(
          () => {
            const t = window.releaseTiming;
            return t.frames.at(-1) - t.frames[0] >= 4300;
          },
          { timeout: 60000 },
        );
        const result = await page.evaluate(() => {
          const t = window.releaseTiming;
          const frames = t.frames.filter((time) => time >= t.frames[0] + 700);
          const intervals = frames
            .slice(1)
            .map((time, i) => time - frames[i])
            .sort((a, b) => a - b);
          const pct = (p) =>
            intervals[Math.max(0, Math.ceil(intervals.length * p) - 1)];
          const gl = document
            .querySelector("#scene canvas")
            .getContext("webgl2");
          const ext = gl.getExtension("WEBGL_debug_renderer_info");
          return {
            firstDraw: t.firstDraw,
            glStartup: t.glStartup,
            contextReady: t.contextReady,
            navigationResponseEnd:
              performance.getEntriesByType("navigation")[0].responseEnd,
            lastInitialResponseEnd: Math.max(
              ...performance
                .getEntriesByType("resource")
                .filter((entry) => entry.responseEnd <= t.firstPlayable)
                .map((entry) => entry.responseEnd),
              0,
            ),
            firstPlayable: t.firstPlayable,
            fps: (1000 * (frames.length - 1)) / (frames.at(-1) - frames[0]),
            p50: pct(0.5),
            p95: pct(0.95),
            p99: pct(0.99),
            renderedFrames: frames.length,
            drawCalls: t.drawCalls,
            triangles: t.triangles,
            objects: { ...t.objects },
            renderer: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
            buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
            initialTransfer: [
              ...performance.getEntriesByType("navigation"),
              ...performance.getEntriesByType("resource"),
            ]
              .filter((entry) => entry.startTime <= t.firstPlayable)
              .reduce((total, entry) => total + entry.transferSize, 0),
          };
        });
        const readHeap = async () => {
          await cdp.send("HeapProfiler.collectGarbage");
          const { metrics } = await cdp.send("Performance.getMetrics");
          return metrics.find((metric) => metric.name === "JSHeapUsedSize")
            .value;
        };
        result.heapBefore = await readHeap();
        await page.keyboard.press("r");
        await page.waitForFunction(
          () => window.releaseTiming.retryDraw !== null,
        );
        result.retryMs = await page.evaluate(
          () => window.releaseTiming.retryDraw - window.releaseTiming.retryDown,
        );
        for (let repeat = 0; repeat < 4; repeat++)
          await page.keyboard.press("r");
        result.heapAfter = await readHeap();
        result.objectsAfter = await page.evaluate(
          () => window.releaseTiming.objects,
        );
        const row = { build, profile, trial, ...result };
        samples.push(row);
        console.log(JSON.stringify(row));
        await context.close();
      }
    }
  }
} finally {
  writeFileSync(
    out + "/package-performance.json",
    JSON.stringify(samples, null, 2),
  );
  await browser.close();
  server.close();
}
