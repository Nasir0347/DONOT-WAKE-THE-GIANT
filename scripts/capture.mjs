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
    encode([
      "-i",
      resolve(marketing, "cover-" + name + ".png"),
      "-vf",
      "scale=" + width + ":" + height + ":flags=lanczos,setsar=1",
      "-frames:v",
      "1",
      "-q:v",
      "2",
      resolve(folder, "cover.jpg"),
    ]);
    await open(page, "?metrics");
    const session = await page.context().newCDPSession(page);
    const frames = [];
    let section = 0;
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
      frames.push({ file, timestamp, section });
    });
    await session.send("Page.startScreencast", {
      format: "jpeg",
      quality: 92,
      maxWidth: width,
      maxHeight: height,
      everyNthFrame: 1,
    });
    const route = [
      ["z", 0, "ArrowUp", -1],
      ["x", -3, "ArrowLeft", -1],
      ["z", -2, "ArrowUp", -1],
      ["x", 4, "ArrowRight", 1],
      ["z", -3.2, "ArrowUp", -1],
    ];
    await page.keyboard.down("c");
    try {
      for (const [axis, coordinate, key, sign] of route) {
        section++;
        await page.evaluate(
          ([axis, coordinate, key, sign]) =>
            new Promise((resolve, reject) => {
              const dispatch = (type) =>
                window.dispatchEvent(
                  new KeyboardEvent(type, { code: key, bubbles: true }),
                );
              const start = performance.now();
              const frame = () => {
                const m = window.gameMetrics();
                if (
                  m.screen === "win" ||
                  sign * (m[axis] - coordinate) >= -0.08
                ) {
                  dispatch("keyup");
                  resolve();
                } else if (
                  m.screen !== "play" ||
                  performance.now() - start > 45000
                ) {
                  dispatch("keyup");
                  reject(
                    new Error("Route input stalled: " + JSON.stringify(m)),
                  );
                } else requestAnimationFrame(frame);
              };
              dispatch("keydown");
              requestAnimationFrame(frame);
            }),
          [axis, coordinate, key, sign],
        );
      }
    } finally {
      await page.keyboard.up("c");
    }
    await page
      .locator('#interface[data-screen="win"]')
      .waitFor({ timeout: 15000 })
      .catch(async (error) => {
        throw Error(
          String(error) +
            "\n" +
            JSON.stringify(
              await page.evaluate(() => ({
                ...window.gameMetrics(),
                crystals: document.querySelector('[data-value="count"]')
                  ?.textContent,
              })),
            ),
        );
      });
    section++;
    await page.waitForTimeout(5200);
    await session.send("Page.stopScreencast");
    await page.close();
    if (frames.length < 8) throw new Error("Insufficient captured frames");
    const file = join(folder, "frames.txt");
    const selected = frames.filter((frame, i) => {
      const from = frames.find(
        (item) => item.section === frame.section,
      ).timestamp;
      const allowance = [0.3, 4.6, 2.6, 1.65, 3.9, 2.65, 5.3][frame.section];
      if (frame.section === 4) {
        const to =
          frames.find((item, j) => j >= i && item.section > 4)?.timestamp ??
          frame.timestamp;
        return to - frame.timestamp <= allowance;
      }
      return frame.timestamp - from <= allowance;
    });
    const lines = selected.flatMap((frame) => [
      "file '" + frame.file.split(/[\\/]/).at(-1) + "'",
      "duration " +
        Math.min(
          0.35,
          Math.max(
            0.025,
            (frames[frames.indexOf(frame) + 1]?.timestamp ??
              frame.timestamp + 0.15) - frame.timestamp,
          ),
        ),
    ]);
    const duration =
      0.7 +
      lines.reduce(
        (total, line) =>
          line.startsWith("duration ") ? total + Number(line.slice(9)) : total,
        0,
      );
    if (duration < 17.2)
      lines[lines.length - 1] =
        "duration " + (Number(lines.at(-1).slice(9)) + 17.2 - duration);
    lines.push(lines.at(-2));
    writeFileSync(
      file,
      "file 'cover.jpg'\nduration 0.7\n" + lines.join("\n") + "\n",
    );
    console.log(
      name +
        ": " +
        frames.length +
        " real gameplay frames, First Light completed",
    );

    const scale =
      "scale=" +
      encodedWidth +
      ":" +
      encodedHeight +
      ":flags=lanczos,setsar=1,format=yuv420p";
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
        "24",
        "-threads",
        "2",
        "-filter_threads",
        "1",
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
    if (name === "landscape" && !process.argv.includes("--videos")) {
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
