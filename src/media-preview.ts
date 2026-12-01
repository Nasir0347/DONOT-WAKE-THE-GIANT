import { campaign, createLevel } from "./levels";
import { GameScene } from "./scene";
import { idle, score, Simulation } from "./simulation";
import "./styles.css";

const mount = document.querySelector<HTMLElement>("#scene")!;
const scene = new GameScene(mount, true);
const chase = new URLSearchParams(location.search).has("chase");
const level = chase ? createLevel(1, "rush", 23601) : campaign[0];
const guide = [
  { x: 0, z: 0 },
  { x: -3, z: 0 },
  { x: -3, z: -2 },
  { x: 4, z: -2 },
  { x: 4, z: -3.15 },
];
const fps = 24;
const clipFrames = chase ? 216 : 396;
const step = 1 / 60;

function drawHud(
  ctx: OffscreenCanvasRenderingContext2D,
  sim: Simulation,
  width: number,
) {
  const height = ctx.canvas.height;
  const portrait = width < height;
  const gradient = ctx.createLinearGradient(0, 0, 0, portrait ? 140 : 120);
  gradient.addColorStop(0, "rgba(10, 9, 35, .75)");
  gradient.addColorStop(1, "rgba(10, 9, 35, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, 140);
  ctx.font = "800 27px Segoe UI, sans-serif";
  ctx.fillStyle = "#ffe095";
  ctx.fillText(chase ? "Giant Rush" : "Level 1", 30, 48);
  ctx.font = "700 20px Segoe UI, sans-serif";
  ctx.fillStyle = "#f8efff";
  ctx.fillText("Forgotten Temple", 30, 78);
  const caption = sim.portal
    ? "Portal open"
    : sim.collected + " / " + sim.level.treasures.length + " crystals";
  ctx.textAlign = "right";
  ctx.fillStyle = "#96f2ff";
  ctx.fillText(chase ? sim.guardians[0].state : caption, width - 30, 48);
  const noise = Math.round(sim.noise);
  ctx.fillStyle = "#eae1fb";
  ctx.fillText("Noise " + noise + "%", width - 30, 78);
  ctx.fillStyle = "#ffd377";
  ctx.fillRect(width - 30 - noise * 1.7, 89, noise * 1.7, 4);
  ctx.textAlign = "left";

  if (sim.outcome !== "win") return;
  const y = portrait ? height * 0.73 : height * 0.66;
  const x = portrait ? width / 2 : width * 0.72;
  const w = portrait ? width * 0.86 : width * 0.44;
  ctx.fillStyle = "#130b30ed";
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 62, w, 183, 21);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffc747";
  ctx.font = "900 47px Segoe UI, sans-serif";
  ctx.fillText("★".repeat(score(sim).stars), x, y - 2);
  ctx.fillStyle = "#fff2c4";
  ctx.font = `900 ${portrait ? 38 : 49}px Segoe UI, sans-serif`;
  ctx.fillText("LEVEL COMPLETED!", x, y + 55);
  ctx.fillStyle = "#c7b8ee";
  ctx.font = "700 22px Segoe UI, sans-serif";
  ctx.fillText("First Light", x, y + 88);
  ctx.textAlign = "left";
}

async function codecFor(width: number, height: number) {
  const basic = {
    width,
    height,
    bitrate: 12_000_000,
    framerate: fps,
    hardwareAcceleration: "prefer-software" as const,
  };
  for (const config of [
    { ...basic, codec: "avc1.420033", avc: { format: "annexb" as const } },
    { ...basic, codec: "vp09.00.41.08" },
    { ...basic, codec: "vp8" },
  ]) {
    const result = await VideoEncoder.isConfigSupported(config);
    if (result.supported) return config;
  }
  throw Error("Chrome has no usable WebCodecs encoder");
}

async function record() {
  const sim = new Simulation(level);
  scene.load(level, "medium", 0xffc13e);
  scene.resize();
  const source = scene.renderer.domElement;
  const { width, height } = source;
  if (!([1920, 720].includes(width) && height === 1080))
    throw Error(
      "Expected the native output buffer, got " + width + " × " + height,
    );
  const frameCanvas = new OffscreenCanvas(width, height);
  const ctx = frameCanvas.getContext("2d", { alpha: false });
  if (!ctx) throw Error("Unable to make native-size video frames");
  const config = await codecFor(width, height);
  const packets: Uint8Array<ArrayBuffer>[] = [];
  let encoderError: DOMException | undefined;
  const encoder = new VideoEncoder({
    output: (chunk) => {
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      packets.push(bytes);
    },
    error: (error) => {
      encoderError = error;
    },
  });
  encoder.configure(config);

  let point = 0,
    accumulator = 0,
    wonAt = -1;
  let pursuedFrames = 0;
  for (let frame = 0; frame < clipFrames; frame++) {
    if (encoderError) throw encoderError;
    if (!sim.outcome && frame >= 6) {
      accumulator += 1 / fps;
      while (accumulator >= step) {
        const target = guide[point] ?? level.exit;
        const x = target.x - sim.player.x,
          z = target.z - sim.player.z;
        if (Math.hypot(x, z) < 0.075 && point < guide.length - 1) point++;
        else {
          const scale = Math.max(0.15, Math.hypot(x, z));
          sim.update(step, {
            ...idle,
            x: x / scale,
            z: z / scale,
            sneak:
              !chase &&
              !(point === 0 && sim.player.z < 1.8 && sim.player.z > 0.55),
          });
          accumulator -= step;
        }
      }
      for (const event of sim.events) scene.effect(event);
      sim.events.length = 0;
      if (sim.outcome === "win") {
        wonAt = frame;
        scene.shot = "win";
        scene.effect({
          type: "win",
          p: { x: width < height ? -0.33 : -2.42, z: 2.65 },
        });
      }
    }
    if (
      sim.guardians.some((guardian) => guardian.state === "Chasing") &&
      !sim.outcome
    )
      pursuedFrames++;
    scene.paint(sim, 1 / fps, !sim.outcome);
    ctx.drawImage(source, 0, 0);
    drawHud(ctx, sim, width);
    const videoFrame = new VideoFrame(frameCanvas, {
      timestamp: Math.round((frame * 1_000_000) / fps),
      duration: Math.round(1_000_000 / fps),
    });
    encoder.encode(videoFrame, { keyFrame: frame % (fps * 2) === 0 });
    videoFrame.close();
    if (encoder.encodeQueueSize >= 4 || frame % 5 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    if (frame % 48 === 0) console.log("capture " + width + " frame " + frame);
  }
  await encoder.flush();
  encoder.close();
  if (
    (!chase && (wonAt < 0 || clipFrames - wonAt < 24)) ||
    (chase && pursuedFrames < 24) ||
    packets.length !== clipFrames
  )
    throw Error(
      JSON.stringify({
        wonAt,
        pursuedFrames,
        frames: packets.length,
        outcome: sim.outcome,
        x: sim.player.x,
        z: sim.player.z,
        collected: sim.collected,
      }),
    );
  const blob = new Blob(packets);
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  return {
    width,
    height,
    fps,
    data,
    sizes: packets.map((p) => p.length),
    codec: config.codec,
    wonAt,
    pursuedFrames,
  };
}

Object.assign(window, { recordGiantHd: record });
