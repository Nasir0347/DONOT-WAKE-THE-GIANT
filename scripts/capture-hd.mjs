import { chromium } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";

const base = process.env.GIANT_HD_URL ?? "http://127.0.0.1:5178/media.html";
const out = resolve(process.env.GIANT_HD_OUTPUT ?? "release/hd-staging");
const ffmpeg =
  process.env.GIANT_FFMPEG ??
  resolve("node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe");
const chase = new URL(base).searchParams.has("chase");
const wanted = process.argv.includes("--portrait")
  ? [["portrait", 720]]
  : process.argv.includes("--landscape")
    ? [["landscape", 1920]]
    : [
        ["landscape", 1920],
        ["portrait", 720],
      ];

function ivf(video) {
  const header = Buffer.alloc(32);
  header.write("DKIF", 0);
  header.writeUInt16LE(32, 6);
  header.write(video.codec.startsWith("vp09") ? "VP90" : "VP80", 8);
  header.writeUInt16LE(video.width, 12);
  header.writeUInt16LE(video.height, 14);
  header.writeUInt32LE(video.fps, 16);
  header.writeUInt32LE(1, 20);
  header.writeUInt32LE(video.sizes.length, 24);

  const chunks = Buffer.from(video.data, "base64");
  const output = [header];
  let offset = 0;
  for (const [index, size] of video.sizes.entries()) {
    const frame = Buffer.alloc(12);
    frame.writeUInt32LE(size);
    frame.writeBigUInt64LE(BigInt(index), 4);
    output.push(frame, chunks.subarray(offset, offset + size));
    offset += size;
  }
  return Buffer.concat(output);
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
  ],
});
const proofs = [];
try {
  for (const [orientation, width] of wanted) {
    const height = 1080;
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    page.on("console", (message) => {
      if (message.text().startsWith("capture ")) console.log(message.text());
    });
    page.on("pageerror", (error) => console.error(error.message));
    await page.goto(base, { timeout: 60_000 });
    await page.waitForFunction(
      () => typeof window.recordGiantHd === "function",
      { timeout: 60_000 },
    );
    const video = await page.evaluate(() => window.recordGiantHd());
    await page.close();
    const avc = video.codec.startsWith("avc1");
    const packetPath = join(
      out,
      `motion-${orientation}.${avc ? "264" : "ivf"}`,
    );
    writeFileSync(
      packetPath,
      avc ? Buffer.from(video.data, "base64") : ivf(video),
    );
    if (chase) {
      console.log(
        JSON.stringify({
          orientation,
          frames: video.sizes.length,
          pursuedFrames: video.pursuedFrames,
          codec: video.codec,
        }),
      );
      continue;
    }
    const cover = join(out, `cover-${orientation}.png`);
    if (!readFileSync(cover).length) throw Error("Missing selected cover");
    const file = join(out, `preview-${orientation}.mp4`);
    const chain = `[0:v]scale=${width}:${height}:flags=lanczos,setsar=1,format=yuv420p,trim=duration=0.5,setpts=PTS-STARTPTS[cover];[1:v]setsar=1,format=yuv420p,setpts=PTS-STARTPTS[game];[cover][game]concat=n=2:v=1:a=0[v]`;
    const result = spawnSync(
      ffmpeg,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-loop",
        "1",
        "-framerate",
        String(video.fps),
        "-i",
        cover,
        ...(avc ? ["-f", "h264", "-r", String(video.fps)] : []),
        "-i",
        packetPath,
        "-filter_complex_threads",
        "1",
        "-filter_complex",
        chain,
        "-map",
        "[v]",
        "-an",
        "-t",
        "17",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "16",
        "-maxrate",
        "14M",
        "-bufsize",
        "20M",
        "-threads",
        "2",
        "-movflags",
        "+faststart",
        file,
      ],
      { stdio: "inherit", timeout: 240_000 },
    );
    if (result.status !== 0)
      throw Error("FFmpeg failed: " + (result.error ?? result.status));
    proofs.push({
      orientation,
      sourceWidth: video.width,
      sourceHeight: video.height,
      frames: video.sizes.length,
      fps: video.fps,
      victoryFrame: video.wonAt,
      inputCodec: video.codec,
    });
    console.log("Native recording done: " + file);
    writeFileSync(
      join(out, "capture-evidence.json"),
      JSON.stringify(proofs, null, 2) + "\n",
    );
  }
} finally {
  await browser.close();
}
