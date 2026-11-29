import { chromium } from "@playwright/test";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
const ffmpeg =
  process.env.GIANT_FFMPEG ??
  resolve("node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe");
const base = process.env.GIANT_CAPTURE_URL ?? "http://127.0.0.1:4173/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const marketing = "marketing";
mkdirSync(marketing, { recursive: true });
const options = (width, height, mobile = false) => ({
  viewport: { width, height },
  deviceScaleFactor: 1,
  isMobile: mobile,
  hasTouch: mobile,
});
async function open(page, query) {
  await page.goto(base + query);
  await page.locator("canvas").waitFor();
  await page.locator("#interface[data-screen]").waitFor();
  await page.waitForTimeout(450);
}
function encode(args, cwd) {
  const result = spawnSync(
    ffmpeg,
    ["-hide_banner", "-loglevel", "error", "-y", ...args],
    { stdio: "inherit", cwd },
  );
  if (result.status !== 0)
    throw new Error("ffmpeg failed: " + (result.error ?? result.status));
}
async function clip(name, width, height, encodedWidth, encodedHeight) {
  const folder = mkdtempSync(join(marketing, ".capture-"));
  const page = await browser.newPage(options(width, height, width < height));
  try {
    await open(page, "?cover=0");
    await page.screenshot({
      path: join(folder, "cover.jpg"),
      type: "jpeg",
      quality: 94,
    });
    await open(page, "?metrics");
    const session = await page.context().newCDPSession(page);
    const frames = [];
    session.on("Page.screencastFrame", (data) => {
      void session
        .send("Page.screencastFrameAck", { sessionId: data.sessionId })
        .catch(() => {});
      const timestamp = data.metadata.timestamp ?? Date.now() / 1000;
      const file = join(
        folder,
        String(frames.length).padStart(4, "0") + ".jpg",
      );
      writeFileSync(file, Buffer.from(data.data, "base64"));
      frames.push({ file, timestamp });
    });
    await session.send("Page.startScreencast", {
      format: "jpeg",
      quality: 92,
      maxWidth: width,
      maxHeight: height,
      everyNthFrame: 1,
    });
    const route = [
      ["KeyW", 930],
      ["KeyA", 970],
      ["KeyW", 410],
      ["KeyS", 1320],
      ["KeyD", 1590],
      ["KeyW", 1040],
      ["ShiftLeft+KeyA", 780],
      ["KeyW", 720],
      ["KeyD", 720],
    ];
    for (const [keys, ms] of route) {
      for (const key of keys.split("+")) await page.keyboard.down(key);
      await page.waitForTimeout(ms);
      for (const key of keys.split("+")) await page.keyboard.up(key);
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(2700);
    await session.send("Page.stopScreencast");
    await page.close();
    if (frames.length < 8) throw new Error("Insufficient captured frames");
    const file = join(folder, "frames.txt");
    const lines = frames.flatMap((frame, i) => [
      "file '" + frame.file.split(/[\\/]/).at(-1) + "'",
      "duration " +
        Math.max(
          0.025,
          (frames[i + 1]?.timestamp ?? frame.timestamp + 0.15) -
            frame.timestamp,
        ),
    ]);
    lines.push(lines.at(-2));
    writeFileSync(
      file,
      "file 'cover.jpg'\nduration 0.65\n" + lines.join("\n") + "\n",
    );
    const scale =
      "scale=" +
      encodedWidth +
      ":" +
      encodedHeight +
      ":flags=fast_bilinear,setsar=1,format=yuv420p";
    encode(
      [
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        "frames.txt",
        "-vf",
        scale,
        "-r",
        "12",
        "-threads",
        "2",
        "-an",
        "-t",
        "17",
        "-c:v",
        "libx264",
        "-crf",
        "21",
        "-preset",
        "ultrafast",
        "-movflags",
        "+faststart",
        resolve(marketing, "preview-" + name + ".mp4"),
      ],
      folder,
    );
    if (name === "landscape") {
      encode([
        "-i",
        join(marketing, "preview-" + name + ".mp4"),
        "-ss",
        "1",
        "-t",
        "7",
        "-an",
        "-c:v",
        "libx264",
        "-crf",
        "22",
        join(marketing, "gameplay-clip.mp4"),
      ]);
      encode([
        "-i",
        join(marketing, "preview-" + name + ".mp4"),
        "-vf",
        "fade=t=out:st=15.7:d=1.3",
        "-an",
        "-c:v",
        "libx264",
        "-crf",
        "19",
        "-movflags",
        "+faststart",
        join(marketing, "gameplay-trailer.mp4"),
      ]);
    }
  } finally {
    await page.close();
    for (const name of [
      "frames.txt",
      "cover.jpg",
      ...Array.from(
        { length: 900 },
        (_, i) => String(i).padStart(4, "0") + ".jpg",
      ),
    ])
      rmSync(join(folder, name), { force: true });
    const { rmdirSync } = await import("node:fs");
    rmdirSync(folder);
  }
}
try {
  if (
    !process.argv.includes("--videos") &&
    !process.argv.includes("--portrait-video")
  ) {
    for (const [name, w, h, mobile] of [
      ["desktop", 1366, 768, false],
      ["portrait", 390, 844, true],
    ]) {
      const page = await browser.newPage(options(w, h, mobile));
      await open(page, "?metrics");
      await page.screenshot({
        path: join(marketing, "gameplay-" + name + ".png"),
      });
      await page.waitForTimeout(1800);
      const metrics = await page.evaluate(() => window.gameMetrics());
      writeFileSync(
        join(marketing, "../docs", "render-" + name + ".json"),
        JSON.stringify(metrics, null, 2) + "\n",
      );
      await page.close();
    }
    const sizes = [
      ["landscape", 1920, 1080],
      ["portrait", 800, 1200],
      ["square", 800, 800],
    ];
    for (const [variant, level] of [
      [0, 1],
      [1, 14],
      [2, 100],
    ])
      for (const [label, w, h] of sizes) {
        const page = await browser.newPage(options(w, h));
        await open(page, "?cover=" + variant + "&level=" + level);
        const path = join(
          marketing,
          variant
            ? "cover-concept-" + (variant + 1) + "-" + label + ".png"
            : "cover-" + label + ".png",
        );
        await page.screenshot({ path });
        console.log(path);
        await page.close();
      }
    const page = await browser.newPage(options(512, 512));
    await open(page, "?cover=3");
    await page.screenshot({ path: join(marketing, "game-icon.png") });
    await page.close();
    const logo = readFileSync(join(marketing, "logo.svg"), "utf8");
    if (!logo.includes("THE GIANT")) throw new Error("Logo missing");
  }
  if (!process.argv.includes("--stills")) {
    if (!process.argv.includes("--portrait-video"))
      await clip("landscape", 960, 540, 1920, 1080);
    await clip("portrait", 480, 720, 720, 1080);
  }
} finally {
  await browser.close();
}
