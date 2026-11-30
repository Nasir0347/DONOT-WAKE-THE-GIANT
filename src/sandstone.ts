import * as T from "three";
import { random } from "./levels";

const size = 256;
const byte = (value: number) => Math.max(0, Math.min(255, value));

function textureOf(data: Uint8ClampedArray<ArrayBuffer>, color = false) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")!.putImageData(new ImageData(data, size, size), 0, 0);
  const texture = new T.CanvasTexture(canvas);
  if (color) texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function sandstone() {
  const rng = random(9261);
  const cracks = document.createElement("canvas");
  cracks.width = cracks.height = size;
  const ctx = cracks.getContext("2d")!;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [startX, startY, angle, length] of [
    [-5, 32, 0.43, 132],
    [258, 197, 3.57, 109],
    [124, -4, 1.25, 76],
    [59, 258, -0.85, 104],
    [192, 73, 1.95, 64],
  ]) {
    let x = startX,
      y = startY,
      bearing = angle;
    for (let segment = 0; segment < 9; segment++) {
      ctx.strokeStyle = "rgba(255,255,255," + (0.98 - segment * 0.067) + ")";
      ctx.lineWidth = 3.0 - segment * 0.25;
      ctx.beginPath();
      ctx.moveTo(x, y);
      bearing += (rng() - 0.49) * 0.85;
      const step = (length / 9) * (0.7 + rng() * 0.72);
      x += Math.cos(bearing) * step;
      y += Math.sin(bearing) * step;
      ctx.lineTo(x, y);
      ctx.stroke();
      if (segment % 3 === 1) {
        ctx.strokeStyle = "#ffffff91";
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const fork = bearing + (segment < 4 ? 0.96 : -0.93);
        const dx = Math.cos(fork) * step,
          dy = Math.sin(fork) * step;
        ctx.lineTo(x + dx * 0.63, y + dy * 0.76);
        ctx.lineTo(x + dx * 1.58, y + dy * 1.45);
        ctx.stroke();
      }
    }
  }
  const fissures = ctx.getImageData(0, 0, size, size).data;
  const count = size * size;
  const relief = new Float32Array(count);
  const palette = new Uint8ClampedArray(count * 4);
  const packed = new Uint8ClampedArray(count * 4);
  const normals = new Uint8ClampedArray(count * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const crack = fissures[i * 4 + 3] / 255;
      const mineral = Math.sin(x * 0.11 + y * 0.05 + Math.sin(y * 0.045) * 3);
      const strata =
        Math.sin(y * 0.031 + Math.cos(x * 0.029) * 2) * 8 +
        Math.cos((x + y) * 0.044) * 4 +
        mineral * 5;
      const grit = (rng() - 0.5) * 21;
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
      const wear = Math.max(0, 1 - edge / 20) * 13;
      const c = strata + grit + wear - crack * 108;
      palette.set([byte(231 + c), byte(219 + c), byte(211 + c), 255], i * 4);
      relief[i] = 142 + strata * 1.5 + grit * 0.42 + wear - crack * 78;
      packed.set(
        [
          byte(relief[i]),
          byte(223 + crack * 23 - wear * 1.8 + grit * 0.23),
          0,
          255,
        ],
        i * 4,
      );
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const left = relief[y * size + Math.max(0, x - 1)];
      const right = relief[y * size + Math.min(size - 1, x + 1)];
      const top = relief[Math.max(0, y - 1) * size + x];
      const bottom = relief[Math.min(size - 1, y + 1) * size + x];
      const dx = (left - right) * 0.014,
        dy = (bottom - top) * 0.014;
      const norm = Math.hypot(dx, dy, 1);
      normals.set(
        [
          128 + (dx * 127) / norm,
          128 + (dy * 127) / norm,
          128 + 127 / norm,
          255,
        ],
        i * 4,
      );
    }
  }
  return {
    color: textureOf(palette, true),
    relief: textureOf(packed),
    normal: textureOf(normals),
  };
}
