import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  crateHalfSize,
  hazardHalfSize,
  hidePost,
  isDanger,
  key,
  portalPost,
  portalSeal,
  random,
  themes,
  wallHalfSize,
  type Hazard,
  type Level,
  type Point,
} from "./levels";
import { sandstone } from "./sandstone";
import { SmartOcclusion, type OcclusionTarget } from "./smart-occlusion";
import { trapMotion } from "./trap-motion";
import {
  escapeDuration,
  visionHalfAngle,
  type Event,
  type Simulation,
} from "./simulation";
import {
  catchPose,
  GuardianEffects,
  makeBeam,
  searchPower,
  type Beam,
} from "./guardian-visual";
const distanceFromPlayer = (sim: Simulation, p: Point) =>
  Math.hypot(p.x - sim.player.x, p.z - sim.player.z);
export type Quality = "auto" | "low" | "medium" | "high";
const sizes = <M extends T.Object3D>(
  mesh: M,
  x: number,
  y: number,
  z: number,
) => {
  mesh.scale.set(x, y, z);
  return mesh;
};
const place = <M extends T.Object3D>(
  mesh: M,
  x: number,
  y: number,
  z: number,
) => {
  mesh.position.set(x, y, z);
  return mesh;
};
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const chamberLighting = [
  [0xffdfaf, 0xd8edff, 0x8e694e, 2.2, 0.024],
  [0xe8d5ff, 0xd8dcff, 0x827696, 2.76, 0.021],
  [0xdff4ff, 0xd3ecff, 0x799db7, 2.52, 0.023],
  [0xffbc86, 0xffdbb9, 0x9c6350, 2.36, 0.025],
  [0xffd999, 0xf0e1ca, 0x9a7958, 2.4, 0.023],
  [0xdfd5ff, 0xd0ddf6, 0x83809c, 3.04, 0.018],
  [0xe3f2ff, 0xe8f5ff, 0x91aaba, 2.44, 0.025],
  [0xf0dfaa, 0xc7efdf, 0x74917a, 2.52, 0.022],
  [0xffd8f1, 0xe0d7ff, 0x8c6c9d, 2.63, 0.022],
  [0xffdea1, 0xefe0dc, 0xa18174, 2.47, 0.024],
] as const;
const hazardGlyphs: Record<Hazard, string> = {
  glass: "ϟ",
  resonance: "◎",
  ice: "❄",
  snow: "·",
  crack: "⚡",
  lava: "≈",
  bridge: "≡",
  gear: "✣",
  barrier: "⊗",
  shadow: "◒",
  lantern: "✦",
  vanish: "◇",
  wind: "↝",
  moss: "∴",
  boulder: "●",
  vines: "⌇",
};
const trapEdgeColors = {
  idle: new T.Color(0x514857),
  warning: new T.Color(0xffcb75),
  active: new T.Color(0xff6734),
  recovery: new T.Color(0x8e8469),
};

const cosmeticKind: Record<number, string> = {
  0xffaf50: "crown",
  0x3ded93: "crest",
  0x4c8aff: "visor",
  0xff466e: "visor",
  0xbc78ff: "halo",
  0x9decff: "crest",
  0xff652f: "crest",
  0x4b4b77: "visor",
  0xff8ad4: "halo",
  0x8877fc: "halo",
  0x33f5ff: "visor",
  0xff4be1: "halo",
  0xe3a875: "crown",
  0xa1fa40: "crest",
  0xffedae: "crown",
};
const glimMoods = [
  "calm",
  "curious",
  "focused",
  "worried",
  "surprised",
  "excited",
  "win",
  "fail",
] as const;
type GlimMood = (typeof glimMoods)[number];
type Giant = {
  root: T.Group;
  head: T.Group;
  torso: T.Group;
  arms: T.Group[];
  feet: T.Group[];
  eyes: T.Group[];
  brows: T.Mesh[];
  lids: T.Mesh[];
  elbows: T.Group[];
  fingers: Array<{ hinge: T.Group; tip: T.Group; index: number; side: number }>;
  palms: T.Group[];
  grips: T.Object3D[];
  torch: T.Group;
  beam: Beam;
  torchBlend: number;
  eyeLight: T.MeshStandardMaterial;
  runeLight: T.MeshStandardMaterial;
  alertBlend: number;
  glow: T.MeshStandardMaterial;
  ring: T.Mesh;
  vision: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  search: T.Mesh;
};
export class GameScene {
  private guardianEffects = new GuardianEffects();
  private aim = new T.Vector3();
  private hand = new T.Vector3();
  private gripAt = new T.Vector3();
  private target = new T.Vector3();
  private reachSide?: number;
  private armBefore = new T.Quaternion();
  private elbowBefore = new T.Quaternion();
  private heldArm = new T.Quaternion();
  private heldElbow = new T.Quaternion();
  private catchBase = new T.Vector3();
  private liftTarget = new T.Vector3();
  private catchRest?: { anim: number; alert: number; yaw: number };
  private lastGrip = new T.Vector3();
  private hasGrip = false;
  get gripEngaged() {
    return this.hasGrip;
  }
  catchStats(index: number) {
    const giant = this.giants[index];
    const grip =
      this.hasGrip && this.reachSide !== undefined
        ? giant.grips[this.reachSide].getWorldPosition(new T.Vector3())
        : undefined;
    return {
      bend: giant.torso.rotation.x,
      height: this.player.position.y,
      headPitch: giant.head.rotation.x,
      headTilt: giant.head.rotation.z,
      gripError: grip
        ? this.orb.localToWorld(new T.Vector3(0, 0.467, 0)).distanceTo(grip)
        : null,
      grip: grip?.toArray() ?? null,
    };
  }
  get torchVisible() {
    return this.giants.some((giant) => giant.beam.visible);
  }
  renderer: T.WebGLRenderer;
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(36, 1, 0.1, 100);
  world = new T.Group();
  private tutorialAnchor = new T.Vector3();
  projectTutorialTarget(point: { x: number; z: number }, height: number) {
    const p = this.tutorialAnchor
      .set(point.x, height, point.z)
      .project(this.camera);
    if (p.z < -1 || p.z > 1 || Math.abs(p.x) > 0.91 || Math.abs(p.y) > 0.87)
      return;
    return { x: (p.x + 1) * 50, y: (1 - p.y) * 50 };
  }
  private occlusion = new SmartOcclusion(this.world);
  private occlusionTargets: OcclusionTarget[] = [];
  private occlusionActive = false;
  occlusionEnabled = true;
  occlusionStats() {
    return this.occlusion.stats();
  }
  level!: Level;
  player = new T.Group();
  orb = new T.Group();
  portal = new T.Group();
  gate!: T.Mesh;
  gateMaterial!: T.MeshStandardMaterial;
  seal!: T.Mesh;
  private glyphAtlas?: T.CanvasTexture;
  private woodGrain?: T.CanvasTexture;
  private gameplayFog = 0.024;
  skin!: T.MeshStandardMaterial;
  materials = new Set<T.Material>();
  geometry = new Map<string, T.BufferGeometry>();
  textures: T.Texture[] = [];
  treasure = new Map<string, T.Group>();
  giants: Giant[] = [];
  boxes: T.Mesh[] = [];
  tileMeshes = new Map<string, T.Mesh>();
  trapProps = new Map<string, T.Group>();
  private trapEdges?: T.InstancedMesh;
  private trapEdgeIds = new Map<string, number>();
  private trapEdgePhases: string[] = [];
  rings: T.Mesh[] = [];
  bursts: T.Mesh[] = [];
  sparks!: T.Points;
  motes!: T.Points;
  glowTexture!: T.CanvasTexture;
  ringsAge = new Float32Array(18);
  burstAge = new Float32Array(65);
  burstVel = new Float32Array(65 * 3);
  ringIndex = 0;
  burstIndex = 0;
  aspect = 1;
  light!: T.DirectionalLight;
  quality: Quality = "auto";
  shake = 0;
  focus = new T.Vector3();
  viewTime = 0;
  width = 1;
  height = 1;
  pixel = 1;
  slow = 0;
  samples: number[] = [];
  frameCount = 0;
  started = performance.now();
  shot: "game" | "home" | "mission" | "shop" | "win" | "fail" = "game";
  face!: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  faces = new Map<GlimMood, T.Texture>();
  flames: T.Group[] = [];
  glimEyes: T.Group[] = [];
  glimBrows: T.Mesh[] = [];
  glimLegs: T.Group[] = [];
  glimLast = new T.Vector2();
  glimMotion = 0;
  glimExcitement = 0;
  arms: T.Group[] = [];
  skinGlow!: T.Sprite;
  cosmetics!: Record<string, T.Group>;
  cover = false;
  coverVariant = 0;
  reduced = false;
  allowShake = true;
  software = false;
  merged: T.BufferGeometry[] = [];
  constructor(
    public mount: HTMLElement,
    capture = false,
  ) {
    this.renderer = new T.WebGLRenderer({
      antialias: capture,
      alpha: false,
      powerPreference: "high-performance",
    });
    const gl = this.renderer.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    this.software = Boolean(
      info &&
      /swiftshader|llvmpipe|software/i.test(
        String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)),
      ),
    );
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute(
      "aria-label",
      "3D chamber with Glim, treasure, and the guardian",
    );
    mount.append(this.renderer.domElement);
    this.scene.add(this.world);
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(() => this.resize()).observe(mount);
    } else {
      window.addEventListener("resize", () => this.resize());
    }
    this.resize();
  }
  resize() {
    const width = this.mount.clientWidth;
    const height = this.mount.clientHeight;
    if (!width || !height || (width === this.width && height === this.height))
      return;
    this.width = width;
    this.height = height;
    this.aspect = this.width / this.height;
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }
  setQuality(quality: Quality) {
    this.quality = quality;
    this.pixel = Math.min(
      devicePixelRatio,
      quality === "high" ? 1.75 : quality === "low" ? 0.78 : 1,
    );
    if (this.software && !this.cover && quality === "auto") this.pixel = 0.67;
    if (this.renderer.getPixelRatio() !== this.pixel)
      this.renderer.setPixelRatio(this.pixel);
    this.renderer.shadowMap.enabled = quality === "high";
  }
  geo(name: string) {
    let g = this.geometry.get(name);
    if (g) return g;
    switch (name) {
      case "block":
        g = new RoundedBoxGeometry(1, 1, 1, 1, 0.075);
        break;
      case "obstacle":
        g = new RoundedBoxGeometry(1, 1, 1, 1, 0.035);
        break;
      case "plate":
        g = new T.BoxGeometry(1, 1, 1);
        break;
      case "trapEdge": {
        const width = hazardHalfSize * 2;
        const border = 0.035;
        const sides = [0, 1, 2, 3].map((side) => {
          const strip = new T.PlaneGeometry(width - border * 2, border);
          strip.rotateX(-Math.PI / 2);
          strip.translate(0, 0, hazardHalfSize - border / 2);
          strip.rotateY((side * Math.PI) / 2);
          return strip;
        });
        g = mergeGeometries(sides)!;
        sides.forEach((side) => side.dispose());
        break;
      }
      case "carved": {
        const stone = new RoundedBoxGeometry(1, 1, 1, 2, 0.15);
        const vertex = stone.getAttribute("position");
        for (let i = 0; i < vertex.count; i++) {
          const x = vertex.getX(i),
            y = vertex.getY(i),
            z = vertex.getZ(i);
          const wear =
            Math.sin(x * 4.7 + y * 6.1) * Math.cos(z * 6.3 - x * 2.2);
          vertex.setXYZ(
            i,
            x * (1 + 0.062 * wear) + y * 0.024,
            y * (1 - 0.054 * wear),
            z * (1 + 0.055 * wear),
          );
        }
        stone.computeVertexNormals();
        g = stone;
        break;
      }
      case "flame":
        g = new T.LatheGeometry(
          [
            new T.Vector2(0.015, -0.46),
            new T.Vector2(0.23, -0.24),
            new T.Vector2(0.21, 0.02),
            new T.Vector2(0.126, 0.31),
            new T.Vector2(0, 0.57),
          ],
          8,
        );
        break;
      case "vine":
        g = new T.TubeGeometry(
          new T.CatmullRomCurve3([
            new T.Vector3(0, 0, 0),
            new T.Vector3(0.14, -0.32, 0.08),
            new T.Vector3(-0.04, -0.62, 0.12),
            new T.Vector3(0.1, -1, 0.19),
          ]),
          15,
          0.023,
          4,
          false,
        );
        break;
      case "brow":
        g = new T.TubeGeometry(
          new T.CatmullRomCurve3([
            new T.Vector3(-0.076, -0.008, -0.022),
            new T.Vector3(-0.035, 0.022, 0.006),
            new T.Vector3(0.024, 0.028, 0.007),
            new T.Vector3(0.074, 0.008, -0.024),
          ]),
          9,
          0.015,
          5,
          false,
        );
        break;
      case "orb":
        g = new T.SphereGeometry(0.5, 24, 16);
        break;
      case "rock":
        g = new T.IcosahedronGeometry(0.57, 1);
        break;
      case "crystal":
        g = new T.LatheGeometry(
          [
            new T.Vector2(0, -0.6),
            new T.Vector2(0.35, -0.41),
            new T.Vector2(0.43, 0.21),
            new T.Vector2(0, 0.78),
          ],
          6,
        );
        break;
      case "gem":
        g = new T.CylinderGeometry(0.09, 0.4, 1, 6, 1);
        break;
      case "tip":
        g = new T.ConeGeometry(0.39, 0.47, 6);
        break;
      case "cylinder":
        g = new T.CylinderGeometry(0.5, 0.56, 1, 10);
        break;
      case "gearWheel": {
        const shape = new T.Shape();
        for (let i = 0; i < 48; i++) {
          const angle = (i * Math.PI) / 24;
          const radius = i % 4 === 0 || i % 4 === 3 ? 0.39 : 0.48;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          if (i === 0) shape.moveTo(x, y);
          else shape.lineTo(x, y);
        }
        shape.closePath();
        g = new T.ExtrudeGeometry(shape, {
          depth: 1,
          bevelEnabled: false,
          curveSegments: 1,
        });
        g.translate(0, 0, -0.5);
        g.rotateX(-Math.PI / 2);
        break;
      }
      case "ring":
        g = new T.TorusGeometry(0.5, 0.023, 8, 42);
        break;
      case "disc":
        g = new T.CircleGeometry(0.5, 48);
        break;
      case "leaf":
        g = new T.ConeGeometry(0.5, 1, 5);
        break;
      default:
        g = new T.PlaneGeometry(1, 1);
    }
    this.geometry.set(name, g);
    return g;
  }
  mat(
    color: T.ColorRepresentation,
    properties: T.MeshStandardMaterialParameters = {},
  ) {
    const material = new T.MeshStandardMaterial({
      color,
      roughness: 0.76,
      ...properties,
    });
    this.materials.add(material);
    return material;
  }
  mesh<M extends T.Material>(
    name: string,
    mat: M,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    parent: T.Object3D = this.world,
  ) {
    const m = new T.Mesh(this.geo(name), mat);
    place(sizes(m, sx, sy, sz), x, y, z);
    m.castShadow = y > 0.2;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  texture(draw: (ctx: CanvasRenderingContext2D) => void, size = 128) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d")!);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    this.textures.push(tex);
    return tex;
  }
  skyTexture(color: number) {
    return this.texture((ctx) => {
      const rng = random(8763),
        size = 512;
      const top = new T.Color(color).lerp(new T.Color(0x121c6e), 0.64);
      const base = new T.Color(color).lerp(new T.Color(0x394bd1), 0.59);
      const sky = ctx.createLinearGradient(0, 0, 0, size);
      sky.addColorStop(0, "#080d34");
      sky.addColorStop(0.48, "#" + top.getHexString());
      sky.addColorStop(1, "#" + base.getHexString());
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, size, size);
      for (const [x, y, r] of [
        [93, 190, 177],
        [399, 101, 147],
        [285, 396, 211],
      ]) {
        const fog = ctx.createRadialGradient(x, y, 0, x, y, r);
        fog.addColorStop(0, "#6f4ee860");
        fog.addColorStop(1, "#495dee00");
        ctx.fillStyle = fog;
        ctx.fillRect(0, 0, size, size);
      }
      for (let i = 0; i < 145; i++) {
        const x = rng() * size,
          y = rng() * size * 0.87,
          a = 0.24 + rng() * 0.54,
          r = rng() * 0.75 + 0.22;
        ctx.beginPath();
        ctx.fillStyle = "rgba(181,210,255," + a + ")";
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 512);
  }
  faceTexture(mood: GlimMood) {
    return this.texture((ctx) => {
      ctx.scale(0.5, 0.5);
      ctx.strokeStyle = "#55202a";
      ctx.fillStyle = "#55202a";
      ctx.lineWidth = 4.7;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (mood === "surprised") {
        ctx.ellipse(64, 68, 14, 18, 0, 0, Math.PI * 2);
      } else if (mood === "worried" || mood === "fail") {
        ctx.moveTo(42, 72);
        ctx.bezierCurveTo(50, 47, 77, 47, 86, 69);
        ctx.stroke();
        return;
      } else if (mood === "focused") {
        ctx.moveTo(52, 68);
        ctx.quadraticCurveTo(65, 73, 77, 66);
        ctx.stroke();
        return;
      } else {
        const wide = mood === "win" || mood === "excited";
        ctx.moveTo(wide ? 33 : 42, wide ? 49 : 56);
        ctx.quadraticCurveTo(64, 68, wide ? 93 : 87, wide ? 46 : 53);
        ctx.bezierCurveTo(88, 104, 47, 106, wide ? 33 : 42, wide ? 49 : 56);
      }
      ctx.fill();
      if (mood !== "surprised") {
        ctx.fillStyle = "#ff7b68";
        ctx.beginPath();
        ctx.ellipse(67, 83, 12, 5, -0.11, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 64);
  }
  setSkin(color: number) {
    this.skin.color.setHex(color);
    this.skin.emissive.setHex(color);
    this.skinGlow.material.color.setHex(color);
    for (const [kind, group] of Object.entries(this.cosmetics))
      group.visible = kind === cosmeticKind[color];
  }
  makeCosmetics(warm: T.Material, crystal: T.Material, ink: T.Material) {
    const pieces = Object.fromEntries(
      ["crown", "crest", "visor", "halo"].map((kind) => [kind, new T.Group()]),
    );
    for (const group of Object.values(pieces)) this.orb.add(group);
    const crown = this.mesh(
      "ring",
      warm,
      0,
      0.72,
      0,
      0.43,
      0.43,
      1,
      pieces.crown,
    );
    crown.rotation.x = Math.PI / 2;
    for (const x of [-0.14, 0, 0.14]) {
      this.mesh(
        "tip",
        warm,
        x,
        0.8,
        0.055,
        0.115,
        x === 0 ? 0.23 : 0.15,
        0.11,
        pieces.crown,
      );
      const shard = this.mesh(
        "crystal",
        crystal,
        x,
        0.76,
        0.01,
        0.19,
        x === 0 ? 0.31 : 0.19,
        0.17,
        pieces.crest,
      );
      shard.rotation.z = -x;
      this.mesh(
        "block",
        ink,
        x * 1.64,
        0.58,
        0.28,
        0.11,
        0.11,
        0.075,
        pieces.visor,
      );
    }
    const halo = this.mesh(
      "ring",
      crystal,
      0,
      0.72,
      -0.03,
      0.86,
      0.86,
      1,
      pieces.halo,
    );
    halo.rotation.x = Math.PI / 2.65;
    return pieces;
  }
  copyPreview(canvas: HTMLCanvasElement, kind: string) {
    const source = this.renderer.domElement,
      ctx = canvas.getContext("2d");
    if (!ctx || !source.width || !source.height) return;
    const aspect = canvas.width / canvas.height;
    const zoom = kind === "skin" ? 0.96 : 0.88;
    const w = Math.min(source.width, source.height * aspect) * zoom;
    const h = w / aspect;
    ctx.drawImage(
      source,
      (source.width - w) / 2,
      (source.height - h) / 2,
      w,
      h,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  }
  makeGlow() {
    return this.texture((ctx) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "#fff");
      g.addColorStop(0.17, "#ffffffdc");
      g.addColorStop(0.43, "#ffffff53");
      g.addColorStop(1, "#fff0");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    });
  }
  glow(
    parent: T.Object3D,
    color: number,
    x: number,
    y: number,
    z: number,
    size: number,
    opacity = 0.65,
  ) {
    const material = new T.SpriteMaterial({
      map: this.glowTexture,
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.add(material);
    const sprite = new T.Sprite(material);
    parent.add(sprite);
    return place(sizes(sprite, size, size, 1), x, y, z);
  }
  shadow(parent: T.Object3D, x: number, z: number, sx: number, sz: number) {
    const mat = new T.MeshBasicMaterial({
      map: this.glowTexture,
      color: 0x010607,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.materials.add(mat);
    const mesh = this.mesh("plane", mat, x, 0.019, z, sx, sz, 1, parent);
    mesh.rotation.x = -Math.PI / 2;
  }
  rune(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    scale: number,
    mat: T.Material,
    rotation = 0,
  ) {
    const rune = place(new T.Group(), x, y, z);
    parent.add(rune);
    rune.rotation.y = rotation;
    for (const [a, b, r] of [
      [-0.25, 0.03, 0.69],
      [0.25, 0.03, -0.69],
      [-0.16, -0.24, -0.8],
      [0.16, -0.24, 0.8],
    ]) {
      const stroke = this.mesh(
        "block",
        mat,
        a * scale,
        b * scale,
        0,
        0.06 * scale,
        0.55 * scale,
        0.04,
        rune,
      );
      stroke.rotation.z = r;
    }
    this.mesh(
      "rock",
      mat,
      0,
      0.32 * scale,
      0,
      0.21 * scale,
      0.21 * scale,
      0.11,
      rune,
    );
  }
  makeCrystal(p: Point, mat: T.Material, bright: T.Material, bonus = false) {
    const root = place(new T.Group(), p.x, 0, p.z);
    this.world.add(root);
    this.mesh("cylinder", this.trim, 0, 0.035, 0, 0.67, 0.07, 0.67, root);
    const ring = this.mesh("ring", bright, 0, 0.088, 0, 0.78, 0.78, 0.78, root);
    ring.rotation.x = Math.PI / 2;
    const gem = place(new T.Group(), 0, 0.69, 0);
    root.add(gem);
    this.mesh("gem", mat, 0, 0, 0, 0.62, 0.66, 0.62, gem).rotation.y = 0.35;
    this.mesh("tip", mat, 0, -0.46, 0, 0.61, 0.6, 0.61, gem).rotation.z =
      Math.PI;
    this.mesh("tip", bright, 0, 0.37, 0, 0.15, 0.25, 0.15, gem);
    this.glow(gem, bonus ? 0xffb228 : 0x20d6ff, 0, 0, 0, 1.7, 0.36);
    for (let i = 0; i < 3; i++)
      this.mesh(
        "rock",
        bright,
        Math.cos(i * 2.1) * 0.36,
        0.31 + i * 0.1,
        Math.sin(i * 2.1) * 0.36,
        0.075,
        0.1,
        0.075,
        gem,
      );
    this.treasure.set(key(p), root);
    this.occlusionTargets.push({ object: gem, kind: bonus ? "gold" : "blue" });
  }
  trim!: T.MeshStandardMaterial;
  stone!: T.MeshStandardMaterial;
  surfaces!: ReturnType<typeof sandstone>;
  runeMat!: T.MeshStandardMaterial;
  accent!: T.MeshStandardMaterial;
  dark!: T.MeshStandardMaterial;
  makeGuardian(p: Point, variant: number, index: number): Giant {
    const root = place(new T.Group(), p.x, 0.04, p.z);
    this.world.add(root);
    const scale = index ? 0.6 : variant === 9 ? 1.26 : 1;
    root.scale.setScalar(scale);
    this.shadow(root, 0, 0.48, 4.6, 3.7);
    const torso = new T.Group();
    root.add(torso);
    torso.position.y = 1.28;
    const base = new T.Color(variant === 0 ? 0xa77b60 : themes[variant][2]);
    const texture = {
      map: this.surfaces.color,
      roughnessMap: this.surfaces.relief,
      normalMap: this.surfaces.normal,
      normalScale: new T.Vector2(0.56, 0.56),
    };
    const slate = this.mat(base, { ...texture, roughness: 0.99 });
    const raised = this.mat(base.clone().lerp(new T.Color(0xd6a17a), 0.3), {
      ...texture,
      roughness: 0.88,
    });
    const joint = this.mat(base.clone().multiplyScalar(0.32), {
      ...texture,
      roughness: 0.98,
    });
    const bronze = this.mat(variant === 0 ? 0xd69a32 : themes[variant][5], {
      map: this.surfaces.color,
      roughness: 0.33,
      metalness: 0.55,
      emissive: 0x3d1c03,
      emissiveIntensity: 0.42,
    });
    const engraving = this.mat(0x805019, { roughness: 0.63, metalness: 0.2 });
    const glow = this.mat(themes[variant][3], {
      emissive: themes[variant][3],
      emissiveIntensity: 0.3,
    });
    const runeLight = this.mat(0x5ff1ff, {
      emissive: 0x12cfff,
      emissiveIntensity: 1.1,
      roughness: 0.32,
    });
    const r = (
      name: string,
      mat: T.Material,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      parent: T.Object3D = torso,
    ) => this.mesh(name, mat, x, y, z, sx, sy, sz, parent);

    r("carved", slate, 0, -0.03, -0.1, 2.44, 1.66, 1.57).rotation.z = -0.038;
    r("carved", joint, 0, -0.55, 0.12, 1.92, 0.47, 1.18);
    r("carved", raised, 0, 0.26, 0.51, 1.89, 1.2, 0.83);
    r("carved", bronze, 0, -0.35, 0.75, 1.78, 0.19, 0.44);
    r("carved", joint, 0, 0.16, 0.97, 0.89, 0.76, 0.26).rotation.z =
      Math.PI / 4;
    r("carved", bronze, 0, 0.15, 1.115, 0.62, 0.61, 0.17).rotation.z =
      Math.PI / 4;
    this.rune(torso, 0, 0.15, 1.23, 0.51, glow);
    for (const side of [-1, 1]) {
      r(
        "carved",
        raised,
        side * 0.86,
        0.63,
        0.27,
        1.11,
        0.72,
        1.12,
      ).rotation.z = side * 0.24;
      r(
        "carved",
        bronze,
        side * 0.97,
        0.64,
        0.81,
        0.57,
        0.17,
        0.14,
      ).rotation.z = side * -0.31;
      r(
        "carved",
        engraving,
        side * 0.82,
        -0.16,
        0.96,
        0.39,
        0.075,
        0.08,
      ).rotation.z = side * 0.29;
    }

    const head = place(new T.Group(), 0, 1.03, 0.11);
    torso.add(head);
    r("carved", joint, 0, -0.14, -0.01, 0.85, 0.39, 0.93, head);
    r("carved", slate, 0, 0.37, -0.07, 1.7, 1.49, 1.43, head).rotation.z =
      0.018;
    r("carved", raised, 0, 0.66, 0.52, 1.37, 0.47, 0.57, head);
    r("carved", raised, 0, 0.015, 0.38, 1.35, 0.52, 0.86, head);
    r("carved", joint, 0, 0.065, 0.827, 0.73, 0.075, 0.055, head).rotation.z =
      -0.034;
    r("carved", slate, 0, 0.24, 0.671, 0.42, 0.46, 0.54, head).rotation.x =
      -0.21;
    r("carved", raised, 0, 0.12, 0.85, 0.43, 0.2, 0.29, head).rotation.z =
      -0.07;

    const eyes: T.Group[] = [];
    const brows: T.Mesh[] = [];
    const lids: T.Mesh[] = [];
    const eyeColor = variant === 0 ? 0xd657ff : themes[variant][3];
    const eyeLight = this.mat(eyeColor, {
      emissive: eyeColor,
      emissiveIntensity: 1.0,
      roughness: 0.34,
    });
    const pupil = this.mat(0x26112e, { roughness: 0.26 });
    const reflection = this.mat(0xffeaff, {
      emissive: 0xffaaff,
      emissiveIntensity: 0.8,
    });
    for (const side of [-1, 1]) {
      r(
        "carved",
        slate,
        side * 0.58,
        0.12,
        0.51,
        0.52,
        0.39,
        0.54,
        head,
      ).rotation.z = side * 0.23;
      r(
        "carved",
        joint,
        side * 0.48,
        0.385,
        0.61,
        0.55,
        0.35,
        0.34,
        head,
      ).rotation.z = side * 0.095;
      const eye = place(new T.Group(), side * 0.455, 0.382, 0.801);
      head.add(eye);
      eyes.push(eye);
      r("orb", eyeLight, 0, 0, 0, 0.414, 0.19, 0.18, eye);
      r("orb", pupil, 0.026, 0.002, 0.087, 0.136, 0.157, 0.035, eye);
      r("orb", reflection, -0.005, 0.043, 0.107, 0.055, 0.063, 0.015, eye);
      this.glow(eye, eyeColor, 0, 0, 0.04, 0.57, 0.43);
      lids.push(
        r("carved", raised, side * 0.455, 0.48, 0.832, 0.53, 0.19, 0.14, head),
      );
      brows.push(
        r("carved", raised, side * 0.45, 0.579, 0.8, 0.58, 0.182, 0.24, head),
      );
      r(
        "carved",
        slate,
        side * 0.82,
        0.486,
        -0.04,
        0.29,
        0.47,
        0.49,
        head,
      ).rotation.z = -side * 0.17;
    }

    for (let panel = -3; panel <= 3; panel++) {
      const angle = panel * 0.251,
        x = Math.sin(angle) * 0.9,
        z = Math.cos(angle) * 0.65;
      r(
        "carved",
        bronze,
        x,
        0.933 + Math.abs(panel) * 0.018,
        z,
        0.275,
        0.25,
        0.25,
        head,
      ).rotation.y = angle;
      r(
        "carved",
        engraving,
        x,
        0.926 + Math.abs(panel) * 0.018,
        z + 0.126,
        0.123,
        0.114,
        0.041,
        head,
      ).rotation.z = Math.PI / 4;
    }
    r("carved", bronze, 0, 0.918, 0.822, 0.385, 0.385, 0.19, head).rotation.z =
      Math.PI / 4;
    r(
      "carved",
      engraving,
      0,
      0.918,
      0.924,
      0.275,
      0.275,
      0.09,
      head,
    ).rotation.z = Math.PI / 4;
    r(
      "carved",
      runeLight,
      0,
      0.918,
      0.977,
      0.156,
      0.156,
      0.048,
      head,
    ).rotation.z = Math.PI / 4;
    this.glow(head, 0x21d8ff, 0, 0.918, 1.02, 0.65, 0.49);

    const arms: T.Group[] = [],
      elbows: T.Group[] = [],
      feet: T.Group[] = [];
    const fingers: Giant["fingers"] = [];
    const palms: T.Group[] = [],
      grips: T.Object3D[] = [];
    const torch = new T.Group();
    const lampCase = this.mat(0x52331c, { metalness: 0.7, roughness: 0.44 });
    const lampGlass = this.mat(0xffcf68, {
      emissive: 0xffad43,
      emissiveIntensity: 2.9,
    });
    const beam = makeBeam();
    this.merged.push(beam.geometry);
    this.materials.add(beam.material);
    this.world.add(beam);
    for (const side of [-1, 1]) {
      const arm = place(new T.Group(), side * 1.095, 0.57, 0.08);
      torso.add(arm);
      arms.push(arm);
      r(
        "carved",
        slate,
        side * 0.26,
        -0.28,
        0.05,
        0.87,
        1.24,
        0.94,
        arm,
      ).rotation.z = side * 0.21;
      const elbow = place(new T.Group(), side * 0.39, -0.73, 0.12);
      arm.add(elbow);
      elbows.push(elbow);
      r("orb", joint, 0, 0.052, 0.033, 0.77, 0.52, 0.76, elbow);
      r(
        "carved",
        raised,
        side * 0.05,
        -0.12,
        0.34,
        0.85,
        0.56,
        1.03,
        elbow,
      ).rotation.z = side * 0.1;
      r("carved", bronze, 0, -0.12, 0.64, 0.87, 0.43, 0.16, elbow);
      r("carved", engraving, 0, -0.11, 0.734, 0.65, 0.092, 0.06, elbow);
      const palm = place(new T.Group(), 0, -0.28, 0.86);
      elbow.add(palm);
      palms.push(palm);
      const grip = place(new T.Object3D(), 0, -0.12, 0.37);
      palm.add(grip);
      grips.push(grip);
      if (side > 0) {
        palm.add(place(torch, 0.26, 0.16, 0.43));
        r("carved", lampCase, 0, -0.05, -0.13, 0.29, 0.28, 0.48, torch);
        r("carved", bronze, 0, 0.008, 0.074, 0.39, 0.34, 0.17, torch);
        r("orb", lampGlass, 0, 0.01, 0.165, 0.31, 0.23, 0.115, torch);
        this.glow(torch, 0xffaa48, 0, 0.01, 0.215, 0.69, 0.56);
      }
      torch.visible = false;
      r("carved", slate, 0, 0.03, 0.015, 0.9, 0.47, 0.73, palm);
      for (let index = 0; index < 4; index++) {
        const hinge = place(
          new T.Group(),
          (index - 1.5) * 0.178,
          -0.036,
          0.285,
        );
        const tip = place(new T.Group(), 0, 0, 0.218);
        palm.add(hinge);
        hinge.add(tip);
        r("carved", raised, 0, 0.01, 0.102, 0.164, 0.205, 0.245, hinge);
        r("carved", slate, 0, -0.007, 0.093, 0.149, 0.18, 0.214, tip);
        fingers.push({ hinge, tip, index, side: Number(side > 0) });
      }
      const thumb = r(
        "carved",
        raised,
        side * -0.44,
        0.03,
        0.118,
        0.22,
        0.25,
        0.42,
        palm,
      );
      thumb.rotation.y = -side * 0.45;
      const foot = place(new T.Group(), side * 0.63, 0.25, 0.2);
      root.add(foot);
      feet.push(foot);
      r("carved", slate, 0, 0.32, 0.01, 0.96, 1.03, 0.93, foot);
      r("carved", raised, 0, 0, 0.37, 1.03, 0.44, 1.22, foot);
      r("carved", bronze, 0, 0.05, 0.84, 0.77, 0.14, 0.21, foot);
    }
    const animated = new Set<T.Object3D>([...lids, ...brows]);
    for (const group of [torso, head]) {
      const rigid = new Map<T.Material, T.Mesh[]>();
      for (const child of group.children) {
        if (
          !(child instanceof T.Mesh) ||
          animated.has(child) ||
          Array.isArray(child.material) ||
          child.material.transparent
        )
          continue;
        const meshes = rigid.get(child.material) ?? [];
        meshes.push(child);
        rigid.set(child.material, meshes);
      }
      for (const [material, meshes] of rigid) {
        if (meshes.length < 2) continue;
        const geometries = meshes.map((mesh) => {
          mesh.updateMatrix();
          const geometry = mesh.geometry.index
            ? mesh.geometry.toNonIndexed()
            : mesh.geometry.clone();
          return geometry.applyMatrix4(mesh.matrix);
        });
        const combined = mergeGeometries(geometries);
        geometries.forEach((geometry) => geometry.dispose());
        if (!combined) continue;
        this.merged.push(combined);
        const batch = new T.Mesh(combined, material);
        batch.castShadow = meshes[0].castShadow;
        batch.receiveShadow = meshes[0].receiveShadow;
        for (const mesh of meshes) mesh.removeFromParent();
        group.add(batch);
      }
    }
    const ring = r("ring", glow, 0, 0.08, 0, 2.05, 2.05, 2.05, root);
    ring.rotation.x = Math.PI / 2;
    ring.visible = false;
    const coneGeometry = new T.BufferGeometry();
    coneGeometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(12 * 9), 3),
    );
    this.merged.push(coneGeometry);
    const coneMaterial = new T.MeshBasicMaterial({
      color: 0xffac45,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
    });
    this.materials.add(coneMaterial);
    const vision = new T.Mesh(coneGeometry, coneMaterial);
    vision.frustumCulled = false;
    vision.visible = false;
    this.world.add(vision);
    const search = this.mesh("ring", coneMaterial, 0, 0.086, 0, 2.2, 2.2, 2.2);
    search.rotation.x = Math.PI / 2;
    search.visible = false;
    return {
      root,
      head,
      torso,
      arms,
      feet,
      eyes,
      brows,
      lids,
      elbows,
      fingers,
      palms,
      grips,
      torch,
      beam,
      torchBlend: 0,
      eyeLight,
      runeLight,
      alertBlend: 0,
      glow,
      ring,
      vision,
      search,
    };
  }
  batchArchitecture() {
    const groups = new Map<T.Material, T.Mesh[]>();
    this.world.updateMatrixWorld(true);
    this.world.traverse((object) => {
      if (
        !(object instanceof T.Mesh) ||
        object instanceof T.InstancedMesh ||
        Array.isArray(object.material) ||
        object.material.transparent
      )
        return;
      const list = groups.get(object.material) ?? [];
      list.push(object);
      groups.set(object.material, list);
    });
    for (const [mat, meshes] of groups) {
      if (meshes.length < 5) continue;
      const arrays = meshes.map((m) => {
        const g = m.geometry.index
          ? m.geometry.toNonIndexed()
          : m.geometry.clone();
        return g.applyMatrix4(m.matrixWorld);
      });
      const combined = mergeGeometries(arrays);
      arrays.forEach((g) => g.dispose());
      if (!combined) continue;
      this.merged.push(combined);
      const batch = new T.Mesh(combined, mat);
      batch.receiveShadow = true;
      batch.castShadow = true;
      for (const m of meshes) m.removeFromParent();
      this.world.add(batch);
    }
  }
  private crateTexture() {
    if (this.woodGrain) return this.woodGrain;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#553728";
    ctx.fillRect(0, 0, 128, 128);
    const grain = random(601);
    for (let row = 0; row < 4; row++) {
      ctx.fillStyle = row % 2 ? "#906448" : "#a37352";
      ctx.fillRect(9, 11 + row * 27, 110, 25);
      for (let i = 0; i < 8; i++) {
        const x = 11 + 66 * grain();
        const y = 13 + row * 27 + 20 * grain();
        ctx.fillStyle = i % 2 ? "#56352042" : "#db9d644d";
        ctx.fillRect(x, y, 8 + 23 * grain(), 1);
      }
    }
    ctx.fillStyle = "#c49a6d";
    ctx.fillRect(9, 9, 110, 8);
    ctx.fillRect(9, 111, 110, 8);
    ctx.fillRect(9, 9, 8, 110);
    ctx.fillRect(111, 9, 8, 110);
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#bd9065";
    ctx.beginPath();
    ctx.moveTo(15, 108);
    ctx.lineTo(110, 16);
    ctx.stroke();
    for (const x of [13, 115]) {
      for (const y of [13, 115]) {
        ctx.fillStyle = "#58483a";
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }
    ctx.fillStyle = "#654733";
    ctx.fillRect(31, 48, 66, 32);
    ctx.fillStyle = "#e0bc85";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(64 + 24 * side, 64);
      ctx.lineTo(64 + 12 * side, 56);
      ctx.lineTo(64 + 12 * side, 72);
      ctx.closePath();
      ctx.fill();
    }
    this.woodGrain = new T.CanvasTexture(canvas);
    this.woodGrain.colorSpace = T.SRGBColorSpace;
    this.woodGrain.anisotropy = Math.min(
      4,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    return this.woodGrain;
  }
  private buildTrap(
    tile: Point & { kind: Hazard },
    iron: T.MeshStandardMaterial,
    brass: T.MeshStandardMaterial,
    stone: T.MeshStandardMaterial,
    hardware: T.MeshStandardMaterial,
    frames: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[],
  ) {
    const { x, z, kind } = tile;
    const root = place(new T.Group(), x, 0, z);
    this.world.add(root);
    const body = new T.Group();
    root.add(body);
    const part = (
      name: string,
      material: T.MeshStandardMaterial,
      at: [number, number, number],
      size: [number, number, number],
      parent: T.Object3D = root,
    ) => this.mesh(name, material, ...at, ...size, parent);
    part("plate", brass, [0, 0.095, 0.44], [0.27, 0.026, 0.05]);
    if (kind === "gear") {
      part("cylinder", iron, [0, 0.062, 0], [0.87, 0.09, 0.87]);
      part("gearWheel", brass, [0, 0, 0], [0.88, 0.085, 0.88], body);
      part("cylinder", iron, [0, 0.05, 0], [0.22, 0.12, 0.22], body);
    } else if (kind === "barrier") {
      for (const x of [-0.36, 0.36])
        part("plate", iron, [x, 0.071, 0], [0.09, 0.12, 0.49]);
      part("plate", iron, [0, -0.28, 0], [0.85, 0.59, 0.15], body);
      part("plate", brass, [0, 0.01, 0], [0.86, 0.085, 0.2], body);
      for (const x of [-0.264, 0, 0.264])
        part("plate", brass, [x, -0.25, 0.078], [0.038, 0.47, 0.028], body);
    } else if (kind === "boulder") {
      for (const z of [-0.36, 0.36])
        part("plate", iron, [0, 0.092, z], [0.88, 0.083, 0.075]);
      part("rock", stone, [0, 0, 0], [0.55, 0.56, 0.53], body);
    } else if (kind === "bridge" || kind === "vanish") {
      const slats = kind === "bridge";
      // The recessed socket remains visible when the deck is withdrawn.
      part("plate", iron, [0, 0.059, 0], [0.85, 0.03, 0.84]);
      for (const z of [-0.28, 0, 0.28])
        part(
          "obstacle",
          slats ? brass : stone,
          [0, 0, z],
          [0.84, 0.09, slats ? 0.238 : 0.251],
          body,
        );
    } else {
      const lava = kind === "lava";
      for (const x of [-0.26, 0, 0.26]) {
        const vent = part(
          lava ? "plate" : "obstacle",
          lava ? iron : stone,
          [x, 0.055, 0],
          [lava ? 0.115 : 0.245, 0.04, 0.7],
          body,
        );
        vent.rotation.y = lava ? 0 : x * 0.5;
      }
    }
    for (const child of root.children) {
      if (child instanceof T.Mesh) frames.push(child);
    }
    if (body.children.length > 1)
      this.mergeTrapParts(
        body.children.filter(
          (child): child is T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> =>
            child instanceof T.Mesh,
        ),
        hardware,
        body,
      );
    this.trapProps.set(key(tile), body);
  }
  private mergeTrapParts(
    parts: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[],
    material: T.MeshStandardMaterial,
    parent: T.Object3D,
  ) {
    if (!parts.length) return;
    const geometry = parts.map((part) => {
      const mesh = part.geometry.index
        ? part.geometry.toNonIndexed()
        : part.geometry.clone();
      if (parent === this.world) {
        part.updateWorldMatrix(true, false);
        mesh.applyMatrix4(part.matrixWorld);
      } else {
        part.updateMatrix();
        mesh.applyMatrix4(part.matrix);
      }
      const color = part.material.color;
      const rgb = new Float32Array(mesh.getAttribute("position").count * 3);
      for (let index = 0; index < rgb.length; index += 3) {
        rgb[index] = color.r;
        rgb[index + 1] = color.g;
        rgb[index + 2] = color.b;
      }
      mesh.setAttribute("color", new T.BufferAttribute(rgb, 3));
      return mesh;
    });
    const combined = mergeGeometries(geometry);
    geometry.forEach((mesh) => mesh.dispose());
    if (!combined) return;
    this.merged.push(combined);
    parts.forEach((part) => part.removeFromParent());
    const mesh = new T.Mesh(combined, material);
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
  private surfaceTexture(kind: Hazard) {
    return this.texture((ctx) => {
      ctx.fillStyle = "#e5e1dd";
      ctx.fillRect(0, 0, 64, 64);
      ctx.lineJoin = "round";
      ctx.lineWidth = 2;
      if (kind === "glass" || kind === "ice") {
        ctx.strokeStyle = kind === "glass" ? "#557889" : "#9ebdc7";
        ctx.strokeRect(3, 3, 58, 58);
        for (const offset of [2, 25, 48]) {
          ctx.beginPath();
          ctx.moveTo(offset, 5);
          ctx.lineTo(offset + 9, 22);
          ctx.lineTo(offset + 5, 31);
          ctx.lineTo(offset + 20, 60);
          ctx.stroke();
        }
      } else if (kind === "snow" || kind === "moss" || kind === "vines") {
        const rng = random(16);
        for (let i = 0; i < 34; i++) {
          const radius = (kind === "snow" ? 2 : 5) * rng() + 1;
          ctx.fillStyle = i % 2 ? "#9aaca866" : "#ffffff99";
          ctx.beginPath();
          ctx.ellipse(
            rng() * 64,
            rng() * 64,
            radius,
            radius * 0.56,
            0.5,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = "#81898e";
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          if (kind === "resonance" || kind === "lantern") {
            ctx.arc(32, 32, 13 + i * 7, 0, Math.PI * 2);
          } else {
            ctx.moveTo(4, 13 + i * 19);
            ctx.bezierCurveTo(23, 7 + i * 19, 38, 21 + i * 19, 60, 13 + i * 19);
          }
          ctx.stroke();
        }
      }
    }, 64);
  }
  private markSurfaces(level: Level) {
    const glyphs = Object.entries(hazardGlyphs);
    if (!this.glyphAtlas) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#1f182d";
      ctx.strokeStyle = "#211832";
      ctx.lineWidth = 3.5;
      ctx.font = "bold 36px Segoe UI Symbol, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      glyphs.forEach(([, symbol], i) => {
        const x = (i % 4) * 64,
          y = Math.floor(i / 4) * 64;
        ctx.strokeRect(x + 6, y + 6, 52, 52);
        ctx.fillText(symbol, x + 32, y + 33);
      });
      this.glyphAtlas = new T.CanvasTexture(canvas);
      this.glyphAtlas.colorSpace = T.SRGBColorSpace;
      this.glyphAtlas.anisotropy = Math.min(
        4,
        this.renderer.capabilities.getMaxAnisotropy(),
      );
    }
    const material = new T.MeshBasicMaterial({
      map: this.glyphAtlas,
      alphaTest: 0.5,
      toneMapped: false,
    });
    this.materials.add(material);
    const origin = new T.Object3D();
    origin.rotation.x = -Math.PI / 2;
    glyphs.forEach(([kind], i) => {
      const tiles = level.tiles.filter((tile) => tile.kind === kind);
      if (!tiles.length) return;
      const geometry = new T.PlaneGeometry(
        2 * hazardHalfSize,
        2 * hazardHalfSize,
      );
      const uv = geometry.getAttribute("uv");
      for (let j = 0; j < uv.count; j++)
        uv.setXY(
          j,
          ((i % 4) + uv.getX(j)) / 4,
          (3 - Math.floor(i / 4) + uv.getY(j)) / 4,
        );
      this.merged.push(geometry);
      const marks = new T.InstancedMesh(geometry, material, tiles.length);
      tiles.forEach((tile, j) => {
        origin.position.set(tile.x, 0.076, tile.z);
        origin.updateMatrix();
        marks.setMatrixAt(j, origin.matrix);
      });
      this.world.add(marks);
    });
  }
  load(level: Level, quality: Quality, color: number) {
    this.occlusion.clear();
    this.occlusionTargets = [];
    this.occlusionActive = false;
    this.reachSide = undefined;
    this.catchRest = undefined;
    this.hasGrip = false;
    this.light?.shadow.dispose();
    for (const g of this.merged) g.dispose();
    this.merged = [];
    this.world.clear();
    for (const m of this.materials) m.dispose();
    this.materials.clear();
    for (const tx of this.textures) tx.dispose();
    this.textures = [];
    for (const name of ["particles", "motes"]) {
      this.geometry.get(name)?.dispose();
      this.geometry.delete(name);
    }
    this.rings = [];
    this.bursts = [];
    this.ringsAge.fill(0);
    this.burstAge.fill(0);
    this.boxes = [];
    this.treasure.clear();
    this.tileMeshes.clear();
    this.trapProps.clear();
    this.trapEdges?.dispose();
    this.trapEdges = undefined;
    this.trapEdgeIds.clear();
    this.trapEdgePhases = [];
    this.level = level;
    this.setQuality(quality);
    const [, , wall, rune, sky, trim] = themes[level.world];
    const rng = random(150 + level.world);
    this.scene.background = this.skyTexture(sky);
    this.scene.fog = new T.FogExp2(sky, 0.037);
    this.glowTexture = this.makeGlow();
    this.surfaces ??= sandstone();
    this.flames = [];
    const stoneMap = this.surfaces.color;
    this.stone = this.mat(wall, {
      map: stoneMap,
      roughnessMap: this.surfaces.relief,
      bumpMap: this.surfaces.relief,
      bumpScale: 0.039,
      roughness: 0.93,
    });
    this.trim = this.mat(trim, { map: stoneMap, metalness: 0.23 });
    const stoneFace = new T.Color(wall).lerp(new T.Color(0x68717c), 0.26);
    const blocker = this.mat(stoneFace.clone().multiplyScalar(0.73), {
      map: stoneMap,
      roughness: 0.91,
    });
    const coping = this.mat(stoneFace.lerp(new T.Color(0xb6afa0), 0.39), {
      roughness: 0.83,
    });
    const lockStone = this.mat(0x684c3b, {
      map: stoneMap,
      roughness: 0.79,
    });
    this.dark = this.mat(new T.Color(wall).multiplyScalar(0.29), {
      map: stoneMap,
    });
    this.runeMat = this.mat(rune, { emissive: rune, emissiveIntensity: 1.6 });
    this.accent = this.mat(rune, {
      emissive: rune,
      emissiveIntensity: 0.34,
      metalness: 0.22,
    });
    const [keyLight, skyFill, bounce, fillPower, fog] =
      chamberLighting[level.world];
    this.gameplayFog = fog;
    this.light = new T.DirectionalLight(keyLight, 3.55);
    place(this.light, -3, 9, 6);
    this.light.castShadow = true;
    Object.assign(this.light.shadow.camera, {
      left: -9,
      right: 9,
      top: 8,
      bottom: -8,
      near: 0.5,
      far: 28,
    });
    this.light.shadow.mapSize.set(1024, 1024);
    this.light.shadow.bias = -0.00045;
    this.world.add(
      this.light,
      new T.HemisphereLight(skyFill, bounce, fillPower),
    );
    const rim = new T.DirectionalLight(
      level.world === 0 ? 0x7aa9ff : rune,
      3.05,
    );
    place(rim, 5, 4, -7);
    this.world.add(rim);
    const amber = this.mat(0xffbe60, {
      emissive: 0xff861f,
      emissiveIntensity: 1.35,
    });
    const moonMaterial = new T.MeshBasicMaterial({ color: 0xf7deff });
    this.materials.add(moonMaterial);
    this.mesh("orb", moonMaterial, -6.4, 7.5, -20, 2.6, 2.6, 2.6);
    this.glow(this.world, 0xb5a5ff, -6.4, 7.5, -20, 7.8, 0.38);
    const pool = new T.MeshBasicMaterial({
      color: 0xffb257,
      map: this.glowTexture,
      transparent: true,
      opacity: 0.23,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.add(pool);
    for (const [x, z, size] of [
      [-5.8, 4.1, 3.4],
      [5.8, 4.1, 3.4],
      [-5.3, -3.5, 3],
      [5.6, -3.5, 3.5],
    ]) {
      const wash = this.mesh("plane", pool, x, 0.044, z, size, size, 1);
      wash.rotation.x = -Math.PI / 2;
      wash.castShadow = false;
    }
    const crystal = this.mat(0x28bffa, {
      emissive: 0x03a5f5,
      emissiveIntensity: 0.68,
      roughness: 0.22,
      metalness: 0.23,
    });
    const moss = this.mat(0x43995b, { roughness: 0.85 });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = side * (6.93 + (i % 2) * 0.49),
          z = 4.2 - i * 3.3;
        this.mesh("block", this.dark, x, -0.51, z, 1.17, 0.61, 1.15);
        this.mesh("block", this.stone, x, -0.14, z, 1.04, 0.21, 1.04);
        for (let j = 0; j < 3; j++) {
          const shape = this.mesh(
            "crystal",
            crystal,
            x + (j - 1) * 0.23,
            0.48 + (j === 1 ? 0.28 : 0),
            z + (j % 2) * 0.16,
            0.72,
            1 + (j === 1 ? 0.57 : 0),
            0.72,
          );
          shape.rotation.z = (j - 1) * 0.22;
        }
        if (i % 2 === 0) this.glow(this.world, 0x08c9f6, x, 0.77, z, 2.1, 0.47);
        for (let j = 0; j < 3; j++) {
          const leaf = this.mesh(
            "leaf",
            moss,
            x - side * 0.29,
            0.04 + j * 0.056,
            z - 0.51 + j * 0.1,
            0.28,
            0.29,
            0.23,
          );
          leaf.rotation.z = (j - 1) * 0.62;
        }
      }
    }
    const archZ = -6.45;
    const leafTip = this.mat(0x758e37, { roughness: 0.83 });
    const stalk = this.mat(0x35552d, { roughness: 0.91 });
    if (level.world === 0 || level.world === 7) {
      for (const [x, y, length] of [
        [-5.8, 4.42, 1.23],
        [-3.15, 4.2, 0.98],
        [4.68, 4.07, 1.52],
        [7.35, 4.72, 1.36],
      ]) {
        for (let j = 0; j < 3; j++) {
          const startX = x + (j - 1) * 0.28;
          const depth = length * (0.7 + j * 0.19);
          this.mesh("vine", stalk, startX, y, archZ + 0.46, 1.4, depth, 1.1);
          for (let leaf = 0; leaf < 6; leaf++) {
            const side = leaf % 2 ? 1 : -1;
            const l = this.mesh(
              "leaf",
              leaf % 3 ? moss : leafTip,
              startX + side * 0.115,
              y - (leaf * depth) / 6,
              archZ + 0.54 + leaf * 0.026,
              0.235,
              0.28,
              0.08,
            );
            l.rotation.z = -side * 0.73;
          }
        }
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 12; i++) {
          const z = -4.9 + i * 0.88;
          const x = side * (6.73 + (i % 3) * 0.12);
          this.mesh(
            "rock",
            i % 3 ? stalk : moss,
            x,
            -0.026,
            z,
            0.32,
            0.085,
            0.32,
          );
          const leaf = this.mesh(
            "leaf",
            i % 2 ? leafTip : moss,
            x + side * 0.13,
            0.142,
            z,
            0.25,
            0.33,
            0.22,
          );
          leaf.rotation.z = -side * (0.48 + 0.08 * (i % 3));
        }
      }
    }
    for (const x of [-8.9, -6.1, -3.1, 1.4, 4.2, 7.1, 9.1]) {
      const hh = 3.5 + rng() * 2.1;
      for (let i = 0; i < 5; i++)
        this.mesh(
          "block",
          i % 2 === 0 ? this.stone : this.dark,
          x,
          ((i + 0.5) * hh) / 5,
          archZ,
          0.88,
          hh / 5 - 0.035,
          0.82,
        );
      this.mesh("block", this.trim, x, hh + 0.03, archZ, 1.12, 0.14, 1.04);
      this.mesh("block", this.stone, x, hh + 0.2, archZ, 1.23, 0.23, 1.1);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 11;
      this.mesh(
        "block",
        i % 3 === 0 ? this.trim : this.stone,
        5.6 + Math.cos(a) * 1.61,
        2.6 + Math.sin(a) * 1.79,
        archZ,
        0.57,
        0.63,
        0.68,
      ).rotation.z = a - Math.PI / 2;
    }
    this.glow(this.world, 0xff8f22, 5.72, 1.94, archZ + 0.16, 4.4, 0.54);
    this.mesh("block", this.dark, 0, -0.92, 0, 13.95, 1.7, 11.8);
    this.mesh("block", this.stone, 0, -0.38, 0, 13.78, 0.72, 11.67);
    this.mesh("block", this.trim, 0, -0.71, 0, 13.96, 0.14, 11.84);
    const grid = new T.InstancedMesh(this.geo("block"), this.stone, 143);
    grid.receiveShadow = true;
    const dummy = new T.Object3D();
    let k = 0;
    for (let z = -5; z <= 5; z++)
      for (let x = -6; x <= 6; x++) {
        dummy.position.set(x, -0.085, z);
        dummy.rotation.y = (Math.floor(rng() * 4) * Math.PI) / 2;
        dummy.scale.set(0.986, 0.2, 0.986);
        dummy.updateMatrix();
        grid.setMatrixAt(k, dummy.matrix);
        grid.setColorAt(k++, new T.Color().setScalar(0.76 + rng() * 0.34));
      }
    this.world.add(grid);
    for (const side of [-1, 1]) {
      this.mesh("block", this.trim, 6.62 * side, -0.03, 0, 0.18, 0.19, 11.39);
      this.mesh("block", this.trim, 0, -0.03, 5.56 * side, 13.39, 0.19, 0.18);
      for (let i = -5; i <= 5; i++) {
        this.mesh("block", this.stone, i, -0.64, 5.87 * side, 0.9, 0.64, 0.17);
        if (i % 2 === 0)
          this.rune(
            this.world,
            i,
            -0.43,
            5.97 * side,
            0.25,
            this.runeMat,
            side === 1 ? 0 : Math.PI,
          );
      }
    }
    const flameOuter = new T.MeshBasicMaterial({
      color: 0xff7519,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      toneMapped: false,
    });
    const flameCore = new T.MeshBasicMaterial({
      color: 0xffec94,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      toneMapped: false,
    });
    this.materials.add(flameOuter);
    this.materials.add(flameCore);
    const pillar = (x: number, z: number, h: number, lamp: boolean) => {
      this.occlusion.addPillar(x, z, h);
      this.shadow(this.world, x, z, 1.23, 1.23);
      this.mesh("block", this.dark, x, 0.1, z, 0.81, 0.2, 0.82);
      this.mesh("obstacle", coping, x, 0.23, z, 0.73, 0.1, 0.72);
      this.mesh("obstacle", blocker, x, h * 0.5, z, 0.53, h, 0.55);
      this.mesh("obstacle", coping, x, h, z, 0.67, 0.16, 0.67);
      this.rune(this.world, x, h * 0.55, z + 0.29, 0.42, this.runeMat);
      if (lamp) {
        this.mesh(
          "cylinder",
          this.trim,
          x,
          h + 0.13,
          z,
          0.57,
          0.24,
          0.57,
        ).rotation.x = Math.PI;
        this.mesh("ring", this.trim, x, h + 0.26, z, 0.62, 0.58, 1).rotation.x =
          -Math.PI / 2;
        this.mesh("disc", amber, x, h + 0.272, z, 0.39, 0.39, 1).rotation.x =
          -Math.PI / 2;
        const flame = place(new T.Group(), x, h + 0.45, z);
        this.world.add(flame);
        this.mesh("flame", flameOuter, 0, 0, 0, 0.91, 0.58, 0.9, flame);
        this.mesh(
          "flame",
          flameCore,
          0.015,
          -0.036,
          0.075,
          0.53,
          0.42,
          0.52,
          flame,
        );
        this.glow(flame, 0xff9d36, 0, 0.035, 0, 2.25, 0.56);
        this.flames.push(flame);
      }
    };
    for (const [x, z, h] of [
      [-6.7, -6.12, 2.4],
      [-3.7, -6.18, 2.8],
      [1.5, -6.18, 2.62],
      [6.7, -6.12, 2.5],
      [-7.18, 3.8, 1.27],
      [7.18, 3.8, 1.27],
      [-7.35, 5.22, 0.6],
      [7.35, 5.22, 0.6],
    ])
      pillar(x, z, h, true);
    for (let i = -6; i <= 6; i++) {
      this.mesh("block", this.dark, i, 0.36, -5.73, 0.98, 0.79, 0.43);
      if (i % 2 === 0)
        this.mesh("block", this.stone, i, 0.91, -5.83, 0.83, 0.4, 0.36);
    }
    for (const p of level.walls) {
      this.occlusion.addPillar(p.x, p.z, 0.71, wallHalfSize, wallHalfSize);
      this.shadow(this.world, p.x, p.z, 1.35, 1.14);
      this.mesh(
        "obstacle",
        this.dark,
        p.x,
        0.12,
        p.z,
        2 * wallHalfSize,
        0.26,
        2 * wallHalfSize,
      );
      for (const side of [-1, 1])
        this.mesh(
          "obstacle",
          blocker,
          p.x + 0.243 * side,
          0.405,
          p.z,
          0.472,
          0.47,
          0.97,
        );
      this.mesh("obstacle", coping, p.x, 0.67, p.z, 0.94, 0.085, 0.93);
      if (rng() > 0.43)
        this.mesh(
          "rock",
          blocker,
          p.x + 0.2,
          0.72,
          p.z + 0.12,
          0.43,
          0.19,
          0.46,
        ).rotation.y = rng() * 4;
      this.rune(this.world, p.x, 0.39, p.z + 0.49, 0.31, this.accent);
    }
    for (const p of level.hides) {
      this.shadow(this.world, p.x, p.z, 1.69, 1.45);
      const disc = this.mesh(
        "ring",
        this.runeMat,
        p.x,
        0.058,
        p.z,
        1.06,
        1.06,
        1.06,
      );
      disc.rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) {
        this.mesh(
          "obstacle",
          blocker,
          p.x + s * hidePost.x,
          0.44,
          p.z + hidePost.z,
          2 * hidePost.halfX,
          0.85,
          2 * hidePost.halfZ,
        );
        this.mesh(
          "block",
          this.trim,
          p.x + s * hidePost.x,
          0.82,
          p.z + hidePost.z,
          0.26,
          0.13,
          0.43,
        );
      }
      this.mesh("block", this.dark, p.x, 0.9, p.z - 0.29, 0.92, 0.21, 0.47);
      this.rune(this.world, p.x, 0.9, p.z - 0.03, 0.25, this.runeMat);
    }
    const quietMarker = this.mat(0x6effef, {
      emissive: 0x09aab8,
      emissiveIntensity: 0.9,
    });
    const riskMarker = this.mat(0xfbbf51, {
      emissive: 0xdd7b13,
      emissiveIntensity: 0.95,
    });
    for (const [route, material] of [
      [level.fork.quiet, quietMarker],
      [level.fork.shortcut, riskMarker],
    ] as const) {
      route.slice(1, -1).forEach((point, index) => {
        const next = route[index + 2];
        const mark = this.mesh(
          "block",
          material,
          point.x,
          0.074,
          point.z,
          material === quietMarker ? 0.12 : 0.22,
          0.025,
          material === quietMarker ? 0.29 : 0.22,
        );
        mark.rotation.y = Math.atan2(next.x - point.x, next.z - point.z);
      });
    }
    this.batchArchitecture();
    const wood = this.mat(0xffffff, {
      map: level.boxes.length ? this.crateTexture() : null,
      roughness: 0.86,
    });
    this.boxes = level.boxes.map((p) =>
      this.mesh(
        "obstacle",
        wood,
        p.x,
        0.36,
        p.z,
        2 * crateHalfSize,
        0.72,
        2 * crateHalfSize,
      ),
    );
    const treasureCrystal = this.mat(0x54dfff, {
      emissive: 0x09b8ff,
      emissiveIntensity: 1.05,
      roughness: 0.23,
      metalness: 0.24,
    });
    const lightGold = this.mat(0xffedaa, {
      emissive: 0xffb940,
      emissiveIntensity: 1.7,
    });
    const lightCyan = this.mat(0xa6efff, {
      emissive: 0x3ed3ff,
      emissiveIntensity: 1.16,
    });
    level.treasures.forEach((p) =>
      this.makeCrystal(p, treasureCrystal, lightCyan),
    );
    level.fork.bonus.forEach((p) =>
      this.makeCrystal(p, lightGold, lightGold, true),
    );
    if (level.decoys) {
      const p = level.bait;
      this.mesh("cylinder", this.trim, p.x, 0.05, p.z, 0.66, 0.1, 0.66);
      this.mesh("gem", this.runeMat, p.x, 0.105, p.z, 0.32, 0.09, 0.32);
      this.glow(this.world, rune, p.x, 0.15, p.z, 1.17);
    }
    const hazardColors = {
      glass: 0x7ee9e9,
      resonance: 0xc489ff,
      ice: 0x93d6ff,
      snow: 0xbcd9ef,
      crack: 0x77beef,
      lava: 0xff572a,
      bridge: 0xffa049,
      gear: 0xe3a059,
      barrier: 0xd3ab84,
      shadow: 0x555480,
      lantern: 0xffe58c,
      vanish: 0x9feeff,
      wind: 0xaad8df,
      moss: 0x5bba74,
      boulder: 0xaa8b66,
      vines: 0x48a466,
    };
    const iron = this.mat(0x434650, { roughness: 0.73, metalness: 0.35 });
    const brass = this.mat(0xb68955, { roughness: 0.62, metalness: 0.34 });
    const hardware = this.mat(0xffffff, {
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.24,
    });
    const frames: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
    const surfaceMaps = new Map<Hazard, T.Texture>();
    for (const p of level.tiles) {
      const color = hazardColors[p.kind];
      const danger = isDanger(p.kind);
      if (!danger && !surfaceMaps.has(p.kind))
        surfaceMaps.set(p.kind, this.surfaceTexture(p.kind));
      const material = this.mat(
        new T.Color(color).lerp(new T.Color(0x8b8490), 0.18),
        {
          map: surfaceMaps.get(p.kind) ?? null,
          metalness: 0.06,
          roughness: p.kind === "glass" || p.kind === "ice" ? 0.34 : 0.79,
          emissive: color,
          emissiveIntensity: 0.18,
        },
      );
      const m = this.mesh(
        "block",
        material,
        p.x,
        0.012,
        p.z,
        2 * hazardHalfSize,
        0.095,
        2 * hazardHalfSize,
      );
      this.tileMeshes.set(key(p), m);
      if (danger) this.buildTrap(p, iron, brass, blocker, hardware, frames);
      if (p.kind === "resonance" || p.kind === "lantern") {
        this.mesh(
          p.kind === "resonance" ? "gem" : "rock",
          material,
          p.x,
          0.23,
          p.z,
          0.31,
          0.48,
          0.31,
        );
        this.glow(this.world, color, p.x, 0.45, p.z, 1.45, 0.48);
      }
    }
    this.mergeTrapParts(frames, hardware, this.world);
    if (this.trapProps.size) {
      const metalEdge = new T.MeshBasicMaterial({ color: 0xffffff });
      this.materials.add(metalEdge);
      this.trapEdges = new T.InstancedMesh(
        this.geo("trapEdge"),
        metalEdge,
        this.trapProps.size,
      );
      const matrix = new T.Matrix4();
      for (const tile of level.tiles) {
        const id = key(tile);
        if (!this.trapProps.has(id)) continue;
        const index = this.trapEdgeIds.size;
        this.trapEdgeIds.set(id, index);
        this.trapEdges.setMatrixAt(
          index,
          matrix.makeTranslation(tile.x, 0.077, tile.z),
        );
        this.trapEdges.setColorAt(index, trapEdgeColors.idle);
      }
      this.world.add(this.trapEdges);
    }
    this.markSurfaces(level);
    this.portal = new T.Group();
    place(this.portal, level.exit.x, 0.055, level.exit.z + portalPost.z);
    this.world.add(this.portal);
    this.occlusionTargets.push({ object: this.portal, kind: "exit" });
    this.seal = this.mesh(
      "obstacle",
      lockStone,
      0,
      0.43,
      0,
      portalSeal.halfX * 2,
      0.84,
      portalSeal.halfZ * 2,
      this.portal,
    );
    this.rune(this.seal, 0, 0, 0.52, 0.35, coping);
    this.gateMaterial = this.mat(0x546e78, {
      emissive: 0x40f6cf,
      emissiveIntensity: 0.14,
      transparent: true,
      opacity: 0.3,
      side: T.DoubleSide,
      depthWrite: false,
    });
    this.gate = this.mesh(
      "disc",
      this.gateMaterial,
      0,
      0.91,
      0,
      1.02,
      1.8,
      1,
      this.portal,
    );
    this.mesh(
      "cylinder",
      this.dark,
      0,
      0.035,
      0,
      1.84,
      0.18,
      1.37,
      this.portal,
    );
    this.mesh("cylinder", this.trim, 0, 0.12, 0, 1.58, 0.13, 1.16, this.portal);
    for (let i = 0; i < 11; i++) {
      const a = (i * Math.PI) / 10;
      const b = this.mesh(
        "obstacle",
        i % 2 ? blocker : coping,
        Math.cos(a) * portalPost.x,
        0.49 + Math.sin(a) * 1.29,
        0,
        2 * portalPost.halfX,
        0.4,
        0.44,
        this.portal,
      );
      b.rotation.z = a - Math.PI / 2;
    }
    for (const side of [-1, 1]) {
      this.mesh(
        "obstacle",
        blocker,
        side * portalPost.x,
        0.28,
        0,
        2 * portalPost.halfX,
        0.56,
        2 * portalPost.halfZ,
        this.portal,
      );
      this.rune(
        this.portal,
        side * portalPost.x,
        0.38,
        0.25,
        0.33,
        this.runeMat,
      );
    }
    this.mesh("ring", this.accent, 0, 0.89, 0.14, 1.02, 1.72, 1, this.portal);
    this.glow(this.portal, rune, 0, 1.47, 0, 2.8, 0.2);
    this.giants = level.guardians.map((p, i) =>
      this.makeGuardian(p, level.world, i),
    );
    this.occlusion.setGuardians(
      this.giants.map((g) => g.root),
      this.boxes,
    );
    this.player = new T.Group();
    this.orb = new T.Group();
    this.world.add(this.player);
    this.player.add(this.orb);
    this.shadow(this.player, 0, 0, 0.99, 0.86);
    this.skin = this.mat(color, {
      emissive: color,
      emissiveIntensity: 0.31,
      roughness: 0.29,
      metalness: 0.07,
    });
    this.mesh("orb", this.skin, 0, 0.467, 0, 0.715, 0.685, 0.69, this.orb);
    this.faces = new Map(
      glimMoods.map((mood) => [mood, this.faceTexture(mood)]),
    );
    const faceMat = new T.MeshBasicMaterial({
      map: this.faces.get("calm"),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.materials.add(faceMat);
    this.face = this.mesh(
      "plane",
      faceMat,
      0,
      0.392,
      0.351,
      0.245,
      0.22,
      1,
      this.orb,
    );
    this.face.castShadow = false;

    this.arms = [];
    this.glimLegs = [];
    this.glimEyes = [];
    this.glimBrows = [];
    const boot = this.mat(0x5a2a24, { roughness: 0.55 });
    const sole = this.mat(0x291a29, { roughness: 0.85 });
    const leatherTrim = this.mat(0xa35a31, { roughness: 0.56 });
    const bootGold = this.mat(0xf4bb4a, { roughness: 0.35, metalness: 0.36 });
    const dark = this.mat(0x2e182b, { roughness: 0.62 });
    const white = this.mat(0xfff4d1, {
      emissive: 0xffe5b6,
      emissiveIntensity: 0.17,
      roughness: 0.37,
    });
    const iris = this.mat(0x9d481d, {
      emissive: 0x713314,
      emissiveIntensity: 0.22,
      roughness: 0.36,
    });
    const shine = this.mat(0xfffcf0, {
      emissive: 0xffffff,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    });
    for (const sign of [-1, 1]) {
      const eye = place(new T.Group(), sign * 0.129, 0.536, 0.315);
      eye.rotation.y = sign * 0.15;
      this.orb.add(eye);
      this.glimEyes.push(eye);
      this.mesh("orb", dark, 0, 0, 0, 0.205, 0.239, 0.096, eye);
      this.mesh("orb", white, 0, 0.002, 0.021, 0.188, 0.22, 0.1, eye);
      this.mesh("orb", iris, 0.016, -0.017, 0.062, 0.129, 0.168, 0.059, eye);
      this.mesh("orb", dark, 0.018, -0.009, 0.085, 0.084, 0.125, 0.044, eye);
      this.mesh("orb", shine, -0.003, 0.023, 0.106, 0.05, 0.055, 0.022, eye);
      this.mesh("orb", shine, 0.042, -0.034, 0.109, 0.019, 0.019, 0.014, eye);
      this.glimBrows.push(
        this.mesh(
          "brow",
          dark,
          sign * 0.126,
          0.677,
          0.282,
          0.96,
          0.94,
          0.88,
          this.orb,
        ),
      );

      const leg = place(new T.Group(), sign * 0.149, 0.168, 0.075);
      this.orb.add(leg);
      this.glimLegs.push(leg);
      leg.rotation.y = sign * 0.13;
      this.mesh("orb", this.skin, 0, 0.019, -0.018, 0.106, 0.192, 0.111, leg);
      this.mesh("carved", sole, 0, -0.112, 0.063, 0.224, 0.054, 0.302, leg);
      this.mesh("carved", boot, 0, -0.06, 0.06, 0.218, 0.145, 0.283, leg);
      this.mesh("carved", leatherTrim, 0, -0.007, -0.014, 0.2, 0.1, 0.175, leg);
      this.mesh(
        "carved",
        bootGold,
        sign * 0.036,
        -0.003,
        0.084,
        0.075,
        0.061,
        0.034,
        leg,
      );
      this.mesh(
        "carved",
        sole,
        sign * 0.036,
        -0.003,
        0.103,
        0.043,
        0.033,
        0.009,
        leg,
      );

      const arm = place(new T.Group(), sign * 0.29, 0.405, 0.08);
      this.orb.add(arm);
      this.mesh(
        "orb",
        this.skin,
        sign * 0.061,
        -0.03,
        0.086,
        0.172,
        0.129,
        0.168,
        arm,
      );
      this.mesh(
        "orb",
        this.skin,
        sign * 0.029,
        0.021,
        0.145,
        0.075,
        0.083,
        0.074,
        arm,
      );
      this.arms.push(arm);
    }
    this.skinGlow = this.glow(this.orb, color, 0, 0.46, -0.24, 1.91, 0.48);
    this.cosmetics = this.makeCosmetics(lightGold, this.accent, boot);
    this.setSkin(color);
    for (let i = 0; i < 18; i++) {
      const mat = new T.MeshBasicMaterial({
        color: rune,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.materials.add(mat);
      const m = this.mesh("ring", mat, 0, 0.09, 0);
      m.rotation.x = Math.PI / 2;
      m.visible = false;
      this.rings.push(m);
    }
    for (let i = 0; i < 65; i++) {
      const m = this.mesh(
        "rock",
        i % 3 ? this.runeMat : lightGold,
        0,
        0,
        0,
        0.081,
        0.081,
        0.081,
      );
      m.visible = false;
      m.castShadow = false;
      this.bursts.push(m);
    }
    const ambient = new Float32Array(220 * 3);
    for (let i = 0; i < 220; i++)
      ambient.set(
        [(rng() - 0.5) * 35, rng() * 12 - 2, (rng() - 0.5) * 33],
        i * 3,
      );
    const moteGeo = new T.BufferGeometry();
    moteGeo.setAttribute("position", new T.BufferAttribute(ambient, 3));
    this.geometry.set("motes", moteGeo);
    const moteMat = new T.PointsMaterial({
      color: rune,
      size: 0.104,
      map: this.glowTexture,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    this.materials.add(moteMat);
    this.motes = new T.Points(moteGeo, moteMat);
    this.world.add(this.motes);
    for (let i = 0; i < (level.world === 6 ? 12 : 5); i++) {
      const side = i % 2 ? -1 : 1,
        x = side * (11 + rng() * 12),
        z = rng() * 23 - 11;
      const ruin = this.mesh(
        "rock",
        i % 3 ? this.dark : this.stone,
        x,
        -2.2 + rng() * 1.2,
        z,
        0.6 + rng() * 2.3,
        1.2 + rng() * 2.6,
        0.7 + rng() * 2,
      );
      ruin.rotation.set(rng() * 0.8, rng() * 6, rng() * 0.8);
    }
    if (
      level.world === 7 ||
      level.world === 6 ||
      level.world === 2 ||
      level.world === 4
    )
      for (let i = 0; i < 14; i++) {
        const x = (i % 2 ? -1 : 1) * (7 + rng() * 2),
          z = rng() * 11 - 5.5,
          h = 0.5 + rng() * 1.5;
        this.mesh("cylinder", this.dark, x, h * 0.5 - 1, z, 0.29, h, 0.25);
        this.mesh(
          level.world === 7
            ? "leaf"
            : level.world === 2
              ? "gem"
              : level.world === 4
                ? "cylinder"
                : "rock",
          this.accent,
          x,
          h - 0.7,
          z,
          0.7,
          h,
          0.68,
        );
      }
    this.focus.set(0, 0, 0);
    this.glimLast.set(level.spawn.x, level.spawn.z);
    this.glimMotion = this.glimExcitement = 0;
    this.shake = 0;
    this.viewTime = 0;
  }
  effect(e: Event) {
    if (e.type === "collect") this.glimExcitement = 0.6;
    if (e.power && e.power >= 11) {
      const i = this.ringIndex++ % this.rings.length;
      const m = this.rings[i];
      m.visible = true;
      m.position.set(e.p.x, 0.09, e.p.z);
      m.scale.setScalar(0.2);
      this.ringsAge[i] = 1;
      (m.material as T.MeshBasicMaterial).color.set(
        e.type === "wake" || e.type === "stomp"
          ? 0xff784d
          : e.type === "decoy"
            ? 0xd181ff
            : 0x72ebd1,
      );
    }
    if (e.type === "wake") this.shake = 0.37;
    if (e.type === "stomp") this.shake = Math.max(this.shake, 0.09);
    if (["collect", "bonus", "wake", "win", "portal"].includes(e.type)) {
      const count = e.type === "win" ? 42 : e.type === "wake" ? 26 : 12;
      for (let j = 0; j < count; j++) {
        const i = this.burstIndex++ % this.bursts.length;
        const m = this.bursts[i];
        m.visible = true;
        this.burstAge[i] = 0.5 + Math.random() * 0.65;
        m.position.set(e.p.x, e.type === "wake" ? 2 : 0.58, e.p.z);
        this.burstVel.set(
          [
            (Math.random() - 0.5) * 2.7,
            1 + Math.random() * 2,
            (Math.random() - 0.5) * 2.7,
          ],
          i * 3,
        );
      }
    }
  }
  resetVisuals() {
    this.occlusion.reset();
    this.occlusionActive = false;
    this.reachSide = undefined;
    this.catchRest = undefined;
    this.hasGrip = false;
    this.ringsAge.fill(0);
    this.burstAge.fill(0);
    for (const mesh of [...this.rings, ...this.bursts]) mesh.visible = false;
    this.shake = 0;
    this.viewTime = 0;
    this.glimLast.set(this.level.spawn.x, this.level.spawn.z);
    this.glimMotion = this.glimExcitement = 0;
    for (const giant of this.giants) giant.alertBlend = 0;
  }
  paint(sim: Simulation, dt: number, playing: boolean, frameTime = dt) {
    this.viewTime += dt;
    const t = this.viewTime;
    const anim = this.reduced ? 0 : t;
    place(this.player, sim.player.x, 0, sim.player.z);
    this.orb.position.y =
      sim.height + (sim.hidden ? -0.24 : Math.sin(anim * 4) * 0.05);
    this.orb.rotation.y = Math.sin(sim.heading) * 0.32;
    const hero = this.shot === "home",
      won = this.shot === "win",
      failed = this.shot === "fail",
      shop = this.shot === "shop";
    const portrait = this.aspect < 0.95;
    if (hero || won || failed || shop || this.cover) {
      place(
        this.player,
        shop
          ? 0
          : this.cover
            ? portrait
              ? -0.1
              : -2.05
            : portrait
              ? -0.33
              : -2.42,
        0,
        shop ? 3.4 : this.cover ? 0.6 : 2.65,
      );
      this.player.scale.setScalar(
        shop ? 1.45 : this.cover ? 2.3 : portrait ? 1.93 : 2.25,
      );
      this.orb.position.y = won
        ? 0.19 + (1 - Math.cos(anim * 5)) * 0.17
        : Math.sin(anim * 2.3) * 0.029;
      this.orb.rotation.y = shop
        ? Math.sin(anim * 1.25) * 0.48
        : hero
          ? 0.15
          : -0.14;
    } else this.player.scale.setScalar(portrait ? 1.49 : 1.54);
    const threat =
      playing &&
      sim.guardians.some((g) => g.state === "Chasing" || g.state === "Awake");
    const heard =
      playing &&
      sim.guardians.some(
        (g) => g.state === "Suspicious" || g.state === "Investigating",
      );
    this.glimExcitement = Math.max(0, this.glimExcitement - dt);
    const mood: GlimMood = won
      ? "win"
      : failed
        ? "fail"
        : sim.height > 0.25
          ? "surprised"
          : threat
            ? "worried"
            : this.glimExcitement
              ? "excited"
              : heard
                ? "curious"
                : sim.hidden || sim.noise >= 20
                  ? "focused"
                  : "calm";
    this.face.material.map = this.faces.get(mood)!;
    const traveled = Math.hypot(
      sim.player.x - this.glimLast.x,
      sim.player.z - this.glimLast.y,
    );
    this.glimLast.set(sim.player.x, sim.player.z);
    const speed =
      playing && !this.reduced
        ? Math.min(1, traveled / Math.max(0.001, dt * 2.5))
        : 0;
    this.glimMotion += (speed - this.glimMotion) * (1 - Math.exp(-dt * 10));
    const stride = Math.sin(anim * 13.5) * this.glimMotion;
    const blink = anim % 4.7 > 4.59 ? 0.13 : 1;
    this.glimEyes.forEach((eye) => {
      eye.scale.y =
        blink * (mood === "surprised" ? 1.14 : mood === "focused" ? 0.84 : 1);
    });
    this.glimBrows.forEach((brow, j) => {
      const sign = j ? 1 : -1;
      brow.position.y =
        0.676 +
        (mood === "surprised" || mood === "excited"
          ? 0.043
          : mood === "worried"
            ? 0.025
            : 0);
      brow.rotation.z =
        sign *
        (mood === "worried" || mood === "fail"
          ? -0.32
          : mood === "focused"
            ? 0.26
            : 0.11);
    });
    this.glimLegs.forEach((leg, j) => {
      const step = (j ? 1 : -1) * stride;
      leg.rotation.x = step * 0.48;
      leg.position.y = 0.168 + Math.max(0, step) * 0.06;
    });
    this.arms.forEach((arm, j) => {
      const sign = j ? 1 : -1;
      arm.rotation.x = sign * stride * -0.38;
      arm.rotation.z =
        sign *
        (won
          ? 1.05 + Math.sin(anim * 5) * 0.34
          : failed
            ? -0.23
            : threat
              ? 0.32
              : 0.1);
    });
    this.orb.scale.set(
      sim.hidden ? 0.63 : 1 + Math.sin(anim * 4) * 0.033,
      sim.hidden ? 0.66 : 1 - Math.sin(anim * 4) * 0.04,
      1,
    );
    for (const [id, g] of this.treasure) {
      g.visible = sim.remaining.has(id) || sim.bonusRemaining.has(id);
      g.children[2].rotation.y = anim * 1.45;
      g.children[2].position.y =
        0.66 + Math.sin(anim * 3 + g.position.x) * 0.12;
    }
    this.boxes.forEach((m, i) => {
      m.position.x = sim.boxes[i].x;
      m.position.z = sim.boxes[i].z;
    });
    for (const [id, m] of this.tileMeshes) {
      const tile = sim.tiles.get(id)!;
      const mat = m.material as T.MeshStandardMaterial;
      const prop = this.trapProps.get(id);
      const motion = prop ? trapMotion(tile, sim.time) : undefined;
      const phase: keyof typeof trapEdgeColors = motion?.phase ?? "idle";
      mat.emissiveIntensity =
        phase === "active"
          ? 0.84
          : phase === "warning"
            ? 0.43 + (motion?.warning ?? 0) * 0.3
            : phase === "recovery"
              ? 0.31
              : sim.broken.has(id)
                ? 0.07
                : 0.23;
      if (phase === "warning") mat.emissive.setHex(0xffba63);
      else mat.emissive.copy(mat.color);
      if (!prop || !motion) continue;
      const edgeIndex = this.trapEdgeIds.get(id)!;
      if (this.trapEdges && this.trapEdgePhases[edgeIndex] !== phase) {
        this.trapEdgePhases[edgeIndex] = phase;
        this.trapEdges.setColorAt(edgeIndex, trapEdgeColors[phase]);
        this.trapEdges.instanceColor!.needsUpdate = true;
      }
      const body = prop;
      const { active, warning, recovery } = motion;
      if (tile.kind === "gear") {
        body.position.y = active ? 0.155 : 0.074 + warning * 0.075;
        body.rotation.y = this.reduced ? 0 : motion.gearAngle;
      } else if (tile.kind === "barrier") {
        body.position.y = active ? 0.73 : 0.075 + warning * 0.6;
      } else if (tile.kind === "boulder") {
        const travel = this.reduced ? 0 : motion.roll * 0.28;
        body.position.set(
          -0.14 + travel,
          active ? 0.33 : -0.23 + warning * 0.49,
          0,
        );
        body.rotation.z = -travel / 0.29;
      } else if (tile.kind === "bridge" || tile.kind === "vanish") {
        body.position.y = active
          ? -0.03
          : 0.097 - warning * 0.018 - recovery * 0.02;
      } else {
        body.position.y = active ? 0.12 : warning * 0.045 + recovery * 0.018;
      }
    }
    this.seal.visible = !sim.portal;
    this.gateMaterial.opacity = sim.portal ? 0.72 : 0.12;
    this.gateMaterial.emissiveIntensity = sim.portal ? 1.45 : 0.19;
    const exiting = playing && sim.outcome === "win";
    const transition = exiting ? sim.escapeAge / escapeDuration : 0;
    const pulse = Math.sin(Math.PI * transition);
    this.gate.scale.x = 1.37 + Math.sin(anim * 3.3) * 0.09 + pulse * 0.2;
    if (exiting) {
      this.gateMaterial.opacity = 0.72 + pulse * 0.22;
      this.gateMaterial.emissiveIntensity += pulse * 0.65;
      if (!this.reduced) this.player.scale.multiplyScalar(1 - transition * 0.4);
    }
    this.giants.forEach((g, i) => {
      const s = sim.guardians[i];
      const caught =
        playing && sim.catching?.guardian === s ? sim.catching : undefined;
      g.palms[0].rotation.set(0, 0, 0);
      g.palms[1].rotation.set(0, 0, 0);
      const scenic = hero || won || failed;
      place(
        g.root,
        scenic && i === 0 ? (portrait ? -0.7 : -3.18) : s.pos.x,
        0.035,
        scenic && i === 0 ? -2.75 : s.pos.z,
      );
      const scale = i ? 0.6 : this.level.world === 9 ? 1.26 : 1;
      g.root.scale.setScalar(scale * (hero || won || failed ? 1.5 : 1.12));
      const active =
        s.state === "Awake" || s.state === "Chasing" || s.state === "Searching";
      const alert = s.state !== "Sleeping";
      const intent = active
        ? s.state === "Chasing"
          ? 1
          : s.state === "Searching"
            ? 0.88
            : 0.74
        : s.state === "Partially awake"
          ? 0.6
          : alert
            ? s.state === "Investigating"
              ? 0.52
              : s.state === "Returning to sleep"
                ? 0.16
                : 0.34
            : 0.02;
      const cueAmount = this.cover || hero ? 0.43 : intent;
      g.alertBlend += (cueAmount - g.alertBlend) * (1 - Math.exp(-dt * 5.3));
      const liveAmount = this.reduced ? cueAmount : g.alertBlend;
      const rest = caught
        ? (this.catchRest ??= {
            anim,
            alert: liveAmount,
            yaw: clamp(Math.sin(s.facing) * 0.42, -0.44, 0.44),
          })
        : undefined;
      const pose = caught ? catchPose(caught.age, this.reduced) : undefined;
      const amount = rest?.alert ?? liveAmount;
      const bodyTime = rest?.anim ?? anim;
      g.glow.emissiveIntensity = 0.29 + amount * 2.2;
      g.eyeLight.emissiveIntensity = 0.52 + amount * 2.0;
      g.runeLight.emissiveIntensity =
        1.12 + amount * 1.13 + Math.sin(anim * 2) * 0.12;
      g.head.rotation.x = 0.13 - amount * 0.21 + Math.sin(anim * 1.2) * 0.035;
      g.head.rotation.y = clamp(Math.sin(s.facing) * 0.7, -0.65, 0.65);
      g.head.rotation.z = 0;
      const gait =
        active || s.state === "Investigating"
          ? Math.sin(bodyTime * (active ? 9 : 5))
          : 0;
      g.torso.position.y =
        1.25 +
        amount * 0.22 +
        Math.abs(gait) * 0.13 +
        Math.sin(bodyTime * 1.2) * 0.03 -
        (pose?.bend ?? 0) * 0.86;
      g.torso.rotation.x = pose?.bend ?? 0;
      g.torso.rotation.y = clamp(Math.sin(s.facing) * 0.42, -0.44, 0.44);
      if (caught && pose && rest) {
        const direction = Math.atan2(
          caught.at.x - s.pos.x,
          Math.max(0.08, caught.at.z - s.pos.z),
        );
        g.torso.rotation.y = T.MathUtils.lerp(
          rest.yaw,
          clamp(direction, -0.66, 0.66),
          pose.reach,
        );
      }
      g.arms.forEach((arm, j) => {
        arm.rotation.x = gait * (j ? -0.22 : 0.22);
        arm.rotation.z = (j ? 1 : -1) * amount * 0.16;
      });
      g.feet.forEach((foot, j) => {
        foot.position.z = 0.21 + gait * (j ? -0.26 : 0.26);
        foot.position.y = 0.24 + Math.max(0, gait * (j ? -0.16 : 0.16));
      });
      g.eyes.forEach((eye, j) => {
        const open = clamp(
          (amount - (j ? 0.34 : 0.055)) * (j ? 1.42 : 2.3),
          0,
          1,
        );
        eye.scale.y = 0.06 + open * 0.94;
        eye.visible = open > 0.025;
        g.lids[j].position.y = 0.401 + open * 0.124;
        g.lids[j].rotation.z = (j ? 1 : -1) * (0.085 + open * 0.13);
        g.brows[j].position.y = 0.57 + open * 0.098;
        g.brows[j].rotation.z = (j ? 1 : -1) * (0.07 + amount * 0.16);
        g.elbows[j].rotation.x =
          -0.05 - amount * 0.22 + gait * (j ? 0.12 : -0.12);
      });
      for (const { hinge, tip, index } of g.fingers) {
        const curl =
          0.24 +
          (1 - amount) * 0.29 +
          Math.sin(anim * 1.5 + index * 0.77) * 0.07;
        hinge.rotation.x = curl;
        tip.rotation.x = curl * 0.81;
      }
      const scanning = s.state === "Investigating" || s.state === "Searching";
      const cue =
        playing && !this.cover && (s.cueUntil > sim.time || scanning || active);
      g.vision.visible = cue;
      g.search.visible = cue && (scanning || s.cueUntil > sim.time);
      if (g.search.visible) place(g.search, s.echo.x, 0.086, s.echo.z);
      if (cue) {
        const vertices = g.vision.geometry.getAttribute("position");
        let previousX = s.pos.x,
          previousZ = s.pos.z;
        for (let i = 0; i <= 12; i++) {
          const direction = s.facing + visionHalfAngle * ((2 * i) / 12 - 1);
          const length = sim.visionRay(s, direction);
          const x = s.pos.x + Math.sin(direction) * length,
            z = s.pos.z + Math.cos(direction) * length;
          if (i > 0) {
            const j = (i - 1) * 3;
            vertices.setXYZ(j, s.pos.x, 0.07, s.pos.z);
            vertices.setXYZ(j + 1, previousX, 0.07, previousZ);
            vertices.setXYZ(j + 2, x, 0.07, z);
          }
          previousX = x;
          previousZ = z;
        }
        vertices.needsUpdate = true;
      }
      const torchPower =
        playing && !this.cover && !caught ? searchPower(s.state) : 0;
      g.torchBlend += (torchPower - g.torchBlend) * Math.min(1, dt * 8);
      g.torch.visible = playing && g.torchBlend > 0.025 && !caught;
      if (g.torch.visible) {
        const angle = sim.torchAim(s);
        g.palms[1].getWorldPosition(this.hand);
        this.aim.set(
          this.hand.x + Math.sin(angle) * 3.1,
          0.12,
          this.hand.z + Math.cos(angle) * 3.1,
        );
        g.palms[1].lookAt(this.aim);
        g.torch.getWorldPosition(this.hand);
        g.torch.getWorldDirection(this.aim);
        this.guardianEffects.drawBeam(
          g.beam,
          sim,
          this.hand,
          Math.atan2(this.aim.x, this.aim.z),
          g.torchBlend,
          this.quality === "low" ? 3.65 : 4.65,
          this.quality !== "low" && !this.reduced,
        );
      } else g.beam.visible = false;
      if (caught && pose) {
        const glimCenter = this.player.scale.y * this.orb.scale.y * 0.467;
        if (this.reachSide === undefined) {
          this.reachSide = -1;
          this.catchBase.set(
            caught.at.x,
            this.player.scale.x * this.orb.position.y + glimCenter,
            caught.at.z,
          );
          const nearest = caught.at.x < s.pos.x ? 0 : 1;
          for (const side of [nearest, 1 - nearest]) {
            g.arms[side].getWorldPosition(this.hand);
            g.grips[side].getWorldPosition(this.gripAt);
            if (
              !sim.sight({ x: this.hand.x, z: this.hand.z }, caught.at) ||
              !sim.sight({ x: this.gripAt.x, z: this.gripAt.z }, caught.at)
            )
              continue;
            this.reachSide = side;
            break;
          }
        }
        const side = this.reachSide;
        if (side >= 0) {
          this.target.copy(this.catchBase);
          if (this.hasGrip) this.target.lerp(this.liftTarget, pose.lift);
          g.grips[side].getWorldPosition(this.gripAt);
          this.aim.copy(this.gripAt).lerp(this.target, pose.reach);
          this.armBefore.copy(g.arms[side].quaternion);
          this.elbowBefore.copy(g.elbows[side].quaternion);
          if (
            this.guardianEffects.reach(
              g.arms[side],
              g.elbows[side],
              g.palms[side],
              g.grips[side],
              this.aim,
              side,
            )
          ) {
            g.grips[side].getWorldPosition(this.gripAt);
            g.elbows[side].getWorldPosition(this.hand);
            const elbow = { x: this.hand.x, z: this.hand.z };
            g.arms[side].getWorldPosition(this.aim);
            const clear =
              sim.sight({ x: this.aim.x, z: this.aim.z }, elbow) &&
              sim.sight(elbow, this.gripAt) &&
              (!this.hasGrip || sim.sight(this.lastGrip, this.gripAt));
            if (clear) {
              if (pose.contact && this.gripAt.distanceTo(this.target) < 0.025) {
                if (!this.hasGrip) {
                  g.torso.localToWorld(
                    this.liftTarget.set(side ? 0.81 : -0.81, 1.08, 1.32),
                  );
                  if (!sim.sight(this.catchBase, this.liftTarget))
                    this.liftTarget.copy(this.catchBase).y += 0.66;
                }
                this.heldArm.copy(g.arms[side].quaternion);
                this.heldElbow.copy(g.elbows[side].quaternion);
                this.lastGrip.copy(this.gripAt);
                this.hasGrip = true;
              }
            } else {
              g.arms[side].quaternion.copy(this.armBefore);
              g.elbows[side].quaternion.copy(this.elbowBefore);
            }
          }
          if (this.hasGrip) {
            g.arms[side].quaternion.copy(this.heldArm);
            g.elbows[side].quaternion.copy(this.heldElbow);
            g.grips[side].getWorldPosition(this.lastGrip);
          }
          for (const finger of g.fingers) {
            if (finger.side !== side) continue;
            const curl = this.hasGrip ? pose.grip : 0;
            finger.hinge.rotation.x = T.MathUtils.lerp(
              finger.hinge.rotation.x,
              0.12 + 0.74 * curl,
              pose.reach,
            );
            finger.tip.rotation.x = T.MathUtils.lerp(
              finger.tip.rotation.x,
              0.11 + 0.72 * curl,
              pose.reach,
            );
          }
        }
        this.aim.copy(this.hasGrip ? this.lastGrip : this.catchBase);
        g.torso.worldToLocal(this.aim).sub(g.head.position);
        const yaw = Math.atan2(this.aim.x, Math.max(0.16, this.aim.z));
        const pitch = Math.atan2(
          -this.aim.y + 0.27,
          Math.max(0.28, Math.hypot(this.aim.x, this.aim.z)),
        );
        g.head.rotation.y = T.MathUtils.lerp(
          g.head.rotation.y,
          clamp(yaw, -0.66, 0.66),
          pose.reach,
        );
        g.head.rotation.x = T.MathUtils.lerp(
          g.head.rotation.x,
          clamp(pitch, -0.2, 0.71),
          pose.reach,
        );
        if (this.hasGrip) {
          g.head.rotation.z = (side ? -1 : 1) * pose.reaction * 0.12;
          g.eyeLight.emissiveIntensity += pose.reaction * 0.7;
          for (let eye = 0; eye < 2; eye++) {
            g.eyes[eye].visible = true;
            g.eyes[eye].scale.y = 0.78 + pose.reaction * (eye ? 0.34 : 0.12);
            g.brows[eye].position.y += pose.reaction * (eye ? 0.09 : 0.16);
            g.brows[eye].rotation.z *= 1 - pose.reaction * 0.76;
            g.lids[eye].position.y = 0.5 + pose.reaction * 0.06;
          }
          this.player.position.set(
            this.lastGrip.x,
            this.lastGrip.y - glimCenter,
            this.lastGrip.z,
          );
          this.orb.position.y = 0;
        } else {
          this.orb.position.y =
            (this.catchBase.y - glimCenter) / this.player.scale.x;
        }
      }
      g.ring.visible = !caught && (scanning || active);
      g.ring.scale.setScalar(1.85 + Math.sin(anim * 3) * 0.18);
    });
    this.flames.forEach((flame, index) => {
      flame.rotation.y = index * 0.8 + Math.sin(anim * 3.2 + index) * 0.32;
      flame.rotation.z = Math.sin(anim * 5.3 + index * 2.1) * 0.13;
      flame.scale.y = 1 + Math.sin(anim * 7 + index * 1.7) * 0.13;
    });
    this.motes.rotation.y = anim * 0.013;
    this.motes.position.y = Math.sin(anim * 0.36) * 0.35;
    for (let i = 0; i < this.rings.length; i++)
      if (this.ringsAge[i] > 0) {
        const a = (this.ringsAge[i] = Math.max(
            0,
            this.ringsAge[i] - dt * 1.22,
          )),
          m = this.rings[i];
        m.visible = a > 0;
        m.scale.setScalar(0.3 + (1 - a) * 5.4);
        (m.material as T.MeshBasicMaterial).opacity = a * 0.54;
      }
    for (let i = 0; i < this.bursts.length; i++)
      if (this.burstAge[i] > 0) {
        const m = this.bursts[i],
          j = i * 3;
        const a = (this.burstAge[i] = Math.max(0, this.burstAge[i] - dt));
        m.visible = a > 0;
        m.position.x += this.burstVel[j] * dt;
        m.position.y += this.burstVel[j + 1] * dt;
        m.position.z += this.burstVel[j + 2] * dt;
        this.burstVel[j + 1] -= dt * 4;
        m.scale.setScalar(0.039 + a * 0.079);
        m.rotation.y += dt * 5;
      }
    (this.scene.fog as T.FogExp2).density = portrait
      ? this.gameplayFog * 0.7
      : this.gameplayFog;
    const f = portrait
      ? Math.min(1.52, 0.96 / this.aspect)
      : Math.max(1.02, 1.52 / this.aspect);
    const factor = Math.min(1, dt * 3.1);
    const targetX =
      (portrait ? 0 : -0.38) + sim.player.x * (portrait ? 0.12 : 0.11);
    const targetZ =
      (portrait ? 0.28 : -0.06) +
      sim.player.z * 0.09 +
      Number(sim.portal) * -0.32;
    this.focus.x += (targetX - this.focus.x) * factor;
    this.focus.z += (targetZ - this.focus.z) * factor;
    this.shake = Math.max(0, this.shake - dt * 0.63);
    const shake = this.reduced || !this.allowShake ? 0 : this.shake;
    const portraitZoom = clamp((this.aspect - 0.51) * 0.42, 0, 0.07);
    const cameraDistance = portrait ? 1.06 + f * 0.67 - portraitZoom : f * 0.96;
    this.camera.position.set(
      this.focus.x + (portrait ? 1.1 : 2.45) + Math.sin(t * 65) * shake,
      12.9 * cameraDistance,
      14.85 * cameraDistance + this.focus.z,
    );
    this.camera.lookAt(this.focus.x, portrait ? 0.25 : 0.89, this.focus.z);
    if (hero || won || failed) {
      this.camera.position.set(
        portrait ? 0.4 : 2.42,
        portrait ? 4.05 : 3.3,
        portrait ? 15 : 10.65,
      );
      this.camera.lookAt(portrait ? -0.25 : 0.48, portrait ? 1.05 : 1.93, -0.6);
      (this.scene.fog as T.FogExp2).density = 0.035;
    }
    if (this.shot === "mission") {
      this.camera.position.set(7.6, 12.1, 13.6);
      this.camera.lookAt(0, 0.25, -0.9);
    }
    if (shop) {
      this.camera.position.set(
        0.05,
        1.55,
        3.4 + Math.max(3.5, 3.45 / this.aspect),
      );
      this.camera.lookAt(0, 0.79, 3.4);
    }
    if (this.cover) {
      const v = this.coverVariant;
      this.camera.position.set(
        v === 1 ? -5.7 : v === 2 ? 5.4 : 3.7,
        portrait ? 4.6 : 5.1,
        portrait ? 9.9 : 9.1,
      );
      this.camera.lookAt(
        portrait ? -0.65 : v === 2 ? -0.65 : -1.19,
        1.72,
        -2.7,
      );
      if (v === 3) {
        this.camera.position.set(sim.player.x + 0.4, 1.25, sim.player.z + 2.75);
        this.camera.lookAt(sim.player.x, 0.46, sim.player.z);
        this.camera.fov = 31;
        this.camera.updateProjectionMatrix();
      }
    }
    const assist =
      this.occlusionEnabled &&
      playing &&
      !this.cover &&
      !sim.catching &&
      !sim.outcome;
    if (assist) {
      this.occlusion.update({
        camera: this.camera,
        orb: this.orb,
        targets: this.occlusionTargets,
        eligible: (object, kind) => {
          if (sim.hidden) return false;
          const parent = kind === "exit" ? object : object.parent!;
          if (kind === "exit" ? !sim.portal : !parent.visible) return false;
          const p =
            kind === "exit"
              ? sim.level.exit
              : { x: parent.position.x, z: parent.position.z };
          return (
            distanceFromPlayer(sim, p) <
              (kind === "gold" ? 1.6 : kind === "exit" ? 5.2 : 3.25) &&
            sim.canWalkSegment(p, sim.player)
          );
        },
        dt,
        reduced: this.reduced,
        low: this.quality === "low" || this.software,
      });
    } else if (this.occlusionActive) this.occlusion.reset();
    this.occlusionActive = assist;
    this.renderer.render(this.scene, this.camera);
    if (playing && dt > 0) {
      this.samples.push(frameTime * 1000);
      if (this.samples.length > 480) this.samples.shift();
      if (
        ++this.frameCount % 100 === 0 &&
        this.quality === "auto" &&
        this.samples.length >= 100
      ) {
        const average =
          this.samples.slice(-100).reduce((a, b) => a + b, 0) / 100;
        this.slow = average > 24 ? this.slow + 1 : 0;
        if (this.slow >= 2 && this.pixel > 0.72) {
          this.pixel = Math.max(0.72, this.pixel - 0.12);
          this.renderer.setPixelRatio(this.pixel);
          this.slow = 0;
        }
      }
    }
  }
  stats() {
    const s = this.samples.slice().sort((a, b) => a - b);
    return {
      frames: s.length,
      p50: s[Math.floor(s.length * 0.5)] ?? 0,
      p95: s[Math.floor(s.length * 0.95)] ?? 0,
      fps: s.length ? (1000 * s.length) / s.reduce((a, b) => a + b, 0) : 0,
      ...this.renderer.info.render,
      pixelRatio: this.renderer.getPixelRatio(),
      shadows: this.renderer.shadowMap.enabled,
      programs: this.renderer.info.programs?.length ?? 0,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }
}
