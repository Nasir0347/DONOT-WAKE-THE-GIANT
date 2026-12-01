import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { unzipSync } from "fflate";

const root = "release/FINAL_V1.1_UPLOAD_READY/";
const archives = {
  before: unzipSync(
    readFileSync(root + "previous/pre-final-combined-basic.zip"),
  ),
  final: unzipSync(readFileSync(root + "dont-wake-the-giant-v1.1-basic.zip")),
};
const visual = resolve("dist/visualqa");
const server = createServer((req, res) => {
  const [, mode, ...segments] = new URL(
    req.url,
    "http://127.0.0.1",
  ).pathname.split("/");
  const file = segments.join("/") || "index.html";
  try {
    const path = resolve(visual, file);
    const bytes =
      mode === "review" && path.startsWith(visual + sep)
        ? readFileSync(path)
        : archives[mode]?.[file];
    if (!bytes) throw Error("Unknown asset");
    res
      .writeHead(200, {
        "Content-Type": file.endsWith(".js")
          ? "text/javascript"
          : file.endsWith(".css")
            ? "text/css"
            : file.endsWith(".webp")
              ? "image/webp"
              : "text/html",
      })
      .end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const observations = [];
try {
  for (const [mode, name, width, height, touch] of [
    ["before", "audio-before", 1120, 630, false],
    ["final", "audio-final-normal", 1120, 630, false],
    ["review", "desktop-search-catch-retry", 1120, 630, false],
    ["review", "phone-emulated-search-catch-retry", 480, 800, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
      hasTouch: touch,
      isMobile: touch,
    });
    page.on("pageerror", (error) =>
      console.log("PAGE ERROR", name, error.message),
    );
    await page.route("https://sdk.crazygames.com/**", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.CrazyGames={SDK:{init:async()=>{},environment:"local",data:{getItem:()=>null,setItem(){}},game:{loadingStart(){},loadingStop(){},gameplayStart(){},gameplayStop(){}}}};`,
      }),
    );
    await page.addInitScript(() => {
      const connect = GainNode.prototype.connect;
      GainNode.prototype.connect = function (target, ...args) {
        if (target === this.context.destination && !window.reviewAudio) {
          const tap = this.context.createMediaStreamDestination();
          connect.call(this, tap);
          window.reviewAudio = tap.stream;
        }
        return connect.call(this, target, ...args);
      };
    });
    await page.goto(base + "/" + mode + "/?metrics&visual-review");
    await page
      .locator('#interface[data-screen="play"]')
      .waitFor({ timeout: 45000 });
    await page.mouse.click(width / 2, height * 0.48);
    await page.waitForFunction(() => Boolean(window.reviewAudio), null, {
      timeout: 15000,
    });
    if (mode === "review")
      await page.waitForFunction(
        () => typeof window.giantVisualReview === "function",
      );
    await page.evaluate(
      ({ width, height, mode }) => {
        const original = document.querySelector("#scene canvas");
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        const stream = canvas.captureStream(24);
        for (const audio of window.reviewAudio.getAudioTracks())
          stream.addTrack(audio);
        const recorder = new MediaRecorder(stream, {
          mimeType: "video/webm;codecs=vp8,opus",
          videoBitsPerSecond: 4000000,
          audioBitsPerSecond: 128000,
        });
        const chunks = [];
        const metrics = { torch: false, grip: false, fail: false };
        window.recording = { stop: () => recorder.stop(), metrics };
        window.recording.complete = new Promise((resolve) => {
          recorder.ondataavailable = (e) => chunks.push(e.data);
          recorder.onstop = () => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(new Blob(chunks, { type: "video/webm" }));
          };
        });
        recorder.start();
        function paint() {
          if (recorder.state !== "recording") return;
          ctx.drawImage(original, 0, 0, width, height);
          const state = document.querySelector("#interface")?.dataset.screen;
          const m = mode === "review" && window.gameMetrics?.();
          if (m?.torch) metrics.torch = true;
          if (m?.grip) metrics.grip = true;
          if (state === "fail") metrics.fail = true;
          const status =
            (state === "fail"
              ? "Caught · Retry"
              : document.querySelector("[data-value=guardian]")?.textContent) ??
            "Game review";
          ctx.fillStyle = "rgba(15,12,35,.8)";
          ctx.fillRect(12, 12, Math.min(width - 24, 325), 41);
          ctx.fillStyle = "#fff5df";
          ctx.font = "bold 18px sans-serif";
          ctx.fillText(status, 24, 39, Math.min(width - 48, 299));
          requestAnimationFrame(paint);
        }
        requestAnimationFrame(paint);
      },
      { width, height, mode },
    );
    if (mode === "review") {
      await page.evaluate(() => window.giantVisualReview("torch"));
      await page.waitForFunction(() => window.gameMetrics().torch, null, {
        timeout: 12000,
      });
      await page.screenshot({
        path: root + "VISUAL_REVIEW/" + name + "-torch.png",
      });
      await page.waitForTimeout(2300);
      await page.evaluate(() => window.giantVisualReview("catch"));
      await page
        .locator('#interface[data-screen="fail"]')
        .waitFor({ timeout: 12000 });
      await page.waitForTimeout(500);
      await page.getByRole("button", { name: "Retry", exact: true }).click();
      await page
        .locator('#interface[data-screen="play"]')
        .waitFor({ timeout: 12000 });
      await page.waitForTimeout(1100);
    } else {
      await page.keyboard.down("ArrowUp");
      await page.waitForTimeout(940);
      await page.keyboard.up("ArrowUp");
      await page.waitForTimeout(7900);
    }
    const { url, metrics } = await page.evaluate(async () => {
      window.recording.stop();
      return {
        url: await window.recording.complete,
        metrics: window.recording.metrics,
      };
    });
    writeFileSync(
      root + "GAMEPLAY_RECORDINGS/" + name + ".webm",
      Buffer.from(url.split(",")[1], "base64"),
    );
    const row = { name, mode, width, height, videoAudio: true, ...metrics };
    observations.push(row);
    console.log(JSON.stringify(row));
    if (name.startsWith("desktop-")) {
      for (let i = 0; i < 10; i++) {
        await page.evaluate((i) => window.giantVisualReview("world-" + i), i);
        await page.waitForFunction(
          (i) => window.gameMetrics().n === i * 10 + 1,
          i,
        );
        await page.screenshot({
          path:
            root +
            "VISUAL_REVIEW/world-" +
            String(i + 1).padStart(2, "0") +
            ".png",
        });
      }
    }
    await page.close();
  }
} finally {
  writeFileSync(
    root + "evidence/recording-observations.json",
    JSON.stringify(observations, null, 2),
  );
  await browser.close();
  server.close();
}
