import {
  active,
  campaignChallenge,
  crateHalfSize,
  hazardClearance,
  hazardHalfSize,
  hazardState,
  hidePost,
  playerRadius,
  portalPost,
  portalSeal,
  wallHalfSize,
  distance,
  inBounds,
  key,
  neighbors,
  isDanger,
  type Hazard,
  type Level,
  type Point,
  type Tile,
} from "./levels";
export type FailureCause = Hazard | "guardian";
export const visionHalfAngle = Math.PI * 0.29;
function playerHitsBox(
  x: number,
  z: number,
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  radius = playerRadius,
) {
  const dx = Math.max(0, Math.abs(x - cx) - hx);
  const dz = Math.max(0, Math.abs(z - cz) - hz);
  return dx * dx + dz * dz < radius * radius;
}
export const catchDuration = 0.85;
export const escapeDuration = 0.28;
export const goldCrystalShards = 6;
export const torchHalfAngle = 0.3;
function rayBox(
  x: number,
  z: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  hx: number,
  hz: number,
  limit: number,
) {
  let near = 0,
    far = limit;
  if (Math.abs(dx) < 0.00001) {
    if (Math.abs(x - cx) >= hx) return limit;
  } else {
    const a = (cx - hx - x) / dx,
      b = (cx + hx - x) / dx;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  if (Math.abs(dz) < 0.00001) {
    if (Math.abs(z - cz) >= hz) return limit;
  } else {
    const a = (cz - hz - z) / dz,
      b = (cz + hz - z) / dz;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near < far ? near : limit;
}
const visionRange = 4.8;
const searchRadius = 1.1;
export type State =
  | "Sleeping"
  | "Restless"
  | "Suspicious"
  | "Investigating"
  | "Partially awake"
  | "Awake"
  | "Searching"
  | "Chasing"
  | "Recovering"
  | "Returning to sleep";
export const stateRules: Record<State, number> = {
  Sleeping: 0,
  Restless: 0.5,
  Suspicious: 0.65,
  Investigating: 1.2,
  "Partially awake": 0.8,
  Awake: 0.65,
  Searching: 3.5,
  Chasing: 1.1,
  Recovering: 1,
  "Returning to sleep": 1.4,
};
const alert: State[] = [
  "Sleeping",
  "Restless",
  "Suspicious",
  "Investigating",
  "Partially awake",
];
const round = (p: Point) => ({ x: Math.round(p.x), z: Math.round(p.z) });
export type Input = {
  x: number;
  z: number;
  sprint: boolean;
  sneak: boolean;
  jump: boolean;
  interact: boolean;
  decoy: boolean;
};
export const idle: Input = {
  x: 0,
  z: 0,
  sprint: false,
  sneak: false,
  jump: false,
  interact: false,
  decoy: false,
};
export type Event = {
  type:
    | "collect"
    | "impact"
    | "glass"
    | "warning"
    | "decoy"
    | "echo"
    | "hide"
    | "step"
    | "ice-step"
    | "push"
    | "trap-cue"
    | "trap-active"
    | "torch"
    | "catch"
    | "jump"
    | "land"
    | "bonus"
    | "skin"
    | "wake"
    | "stomp"
    | "portal"
    | "win"
    | "fail"
    | "award";
  p: Point;
  power?: number;
  text?: string;
  hazard?: Tile["kind"];
};
export type Guardian = {
  pos: Point;
  home: Point;
  echo: Point;
  lastSeen: Point;
  state: State;
  age: number;
  heard: number;
  facing: number;
  lost: number;
  step: number;
  route: Point[];
  repath: number;
  cueUntil: number;
  target: string;
};
export class Simulation {
  time = 0;
  distance = 0;
  player: Point;
  velocity = { x: 0, z: 0 };
  height = 0;
  vertical = 0;
  hidden = false;
  noise = 0;
  peak = 0;
  quiet = 0;
  collisions = 0;
  alerts = 0;
  chases = 0;
  hazardContacts = 0;
  hidesEntered = 0;
  private contacts = new Set<string>();
  collected = 0;
  bonusCollected = 0;
  escapeAge = 0;
  private enteringExit = false;
  bonusRemaining: Set<string>;
  echoes: { at: number; point: Point; power: number }[] = [];
  lastGlass = -Infinity;
  decoys: number;
  events: Event[] = [];
  awards = new Set<string>();
  remaining: Set<string>;
  boxes: Point[];
  walls: Set<string>;
  tiles: Map<string, Level["tiles"][number]>;
  lanterns: Point[];
  broken = new Set<string>();
  guardians: Guardian[];
  outcome: "win" | "fail" | null = null;
  reason = "";
  failureCause: FailureCause | null = null;
  portal = false;
  catching?: { guardian: Guardian; at: Point; height: number; age: number };
  private timedTiles: Tile[];
  private readonly stealthPressure;
  private trapCues = new Map<Tile, number>();
  stepAge = 0;
  impactCooldown = 0;
  close = false;
  hideUsed = false;
  heading = 0;
  constructor(public level: Level) {
    this.stealthPressure =
      level.mode === "story" ? campaignChallenge(level.n) : undefined;
    this.player = { ...level.spawn };
    this.remaining = new Set(level.treasures.map(key));
    this.bonusRemaining = new Set(level.fork.bonus.map(key));
    this.boxes = level.boxes.map((p) => ({ ...p }));
    this.timedTiles = level.tiles.filter((tile) => isDanger(tile.kind));
    this.walls = new Set(level.walls.map(key));
    this.tiles = new Map(level.tiles.map((t) => [key(t), t]));
    this.lanterns = level.tiles.filter((t) => t.kind === "lantern");
    this.decoys = level.decoys;
    this.guardians = level.guardians.map((home) => ({
      home,
      pos: { ...home },
      echo: { ...home },
      lastSeen: { ...home },
      state: level.mode === "rush" ? "Awake" : "Sleeping",
      age: 0,
      heard: 0,
      facing: 0,
      lost: 0,
      step: 0,
      route: [],
      repath: 0,
      cueUntil: 0,
      target: "",
    }));
  }
  snapshot() {
    const {
      time,
      distance,
      player,
      velocity,
      height,
      vertical,
      hidden,
      noise,
      peak,
      quiet,
      collisions,
      alerts,
      chases,
      hazardContacts,
      hidesEntered,
      enteringExit,
      echoes,
      decoys,
      boxes,
      guardians,
      stepAge,
      impactCooldown,
      close,
      hideUsed,
      heading,
    } = this;
    return {
      time,
      distance,
      player,
      velocity,
      height,
      vertical,
      hidden,
      noise,
      peak,
      quiet,
      collisions,
      alerts,
      chases,
      hazardContacts,
      hidesEntered,
      enteringExit,
      echoes,
      decoys,
      boxes,
      guardians,
      stepAge,
      impactCooldown,
      close,
      hideUsed,
      heading,
      lastGlass: Number.isFinite(this.lastGlass) ? this.lastGlass : null,
      remaining: [...this.remaining],
      bonusRemaining: [...this.bonusRemaining],
      broken: [...this.broken],
      awards: [...this.awards],
      contacts: [...this.contacts],
      trapCues: [...this.trapCues].map(
        ([tile, cycle]) => [key(tile), cycle] as const,
      ),
    };
  }

  restore(s: ReturnType<Simulation["snapshot"]>) {
    const {
      remaining,
      bonusRemaining,
      broken,
      awards,
      contacts,
      trapCues,
      lastGlass,
      ...state
    } = s;
    Object.assign(this, state);
    this.lastGlass = lastGlass ?? -Infinity;
    this.remaining = new Set(remaining);
    this.bonusRemaining = new Set(bonusRemaining);
    this.broken = new Set(broken);
    this.awards = new Set(awards);
    this.contacts = new Set(contacts);
    this.trapCues = new Map(
      trapCues.map(([id, value]) => [this.tiles.get(id)!, value]),
    );
    this.collected = this.level.treasures.length - remaining.length;
    this.bonusCollected = this.level.fork.bonus.length - bonusRemaining.length;
    this.portal = remaining.length === 0;
  }

  emit(type: Event["type"], p = this.player, power?: number, text?: string) {
    this.events.push({ type, p: { ...p }, power, text });
  }
  award(text: string) {
    if (!this.awards.has(text)) {
      this.awards.add(text);
      this.emit("award", this.player, undefined, text);
    }
  }
  sound(
    p: Point,
    power: number,
    radius: number,
    kind: Event["type"] = "impact",
  ) {
    if (kind === "glass" && power >= 25) this.lastGlass = this.time;
    this.noise = Math.min(100, this.noise + power);
    this.peak = Math.max(this.peak, this.noise);
    if (power >= 7 || kind === "step" || kind === "ice-step")
      this.emit(kind, p, power);
    for (const g of this.guardians) {
      const d = distance(g.pos, p);
      if (d > radius) continue;
      g.heard = Math.min(100, g.heard + power * (1 - (d / radius) * 0.42));
      if (power >= 7 || g.heard >= 25) {
        g.echo = { ...p };
        g.repath = 0;
        if (power >= 7) {
          g.cueUntil = this.time + 2.7;
          if (g.state !== "Chasing" && d > 0.05)
            g.facing = Math.atan2(p.x - g.pos.x, p.z - g.pos.z);
        }
      }
    }
  }
  open(p: Point) {
    return (
      inBounds(p) &&
      !this.walls.has(key(p)) &&
      !this.boxes.some((b) => key(b) === key(p))
    );
  }
  obscures(x: number, z: number) {
    if (
      Math.abs(x) >= 6.5 ||
      Math.abs(z) >= 5.5 ||
      this.walls.has(Math.round(x) + "," + Math.round(z))
    )
      return true;
    for (const box of this.boxes)
      if (
        Math.abs(x - box.x) < crateHalfSize &&
        Math.abs(z - box.z) < crateHalfSize
      )
        return true;
    for (const p of this.level.hides)
      if (
        Math.abs(z - p.z - hidePost.z) < hidePost.halfZ &&
        Math.abs(Math.abs(x - p.x) - hidePost.x) < hidePost.halfX
      )
        return true;
    const exit = this.level.exit;
    const dx = Math.abs(x - exit.x),
      dz = Math.abs(z - exit.z - portalPost.z);
    return (
      (dz < portalPost.halfZ &&
        Math.abs(dx - portalPost.x) < portalPost.halfX) ||
      (!this.portal && dz < portalSeal.halfZ && dx < portalSeal.halfX)
    );
  }
  private clearDistance(
    x: number,
    z: number,
    dx: number,
    dz: number,
    limit: number,
  ) {
    let reach = limit;
    if (Math.abs(x) >= 6.5 || Math.abs(z) >= 5.5) return 0;
    if (dx !== 0) reach = Math.min(reach, ((dx > 0 ? 6.5 : -6.5) - x) / dx);
    if (dz !== 0) reach = Math.min(reach, ((dz > 0 ? 5.5 : -5.5) - z) / dz);
    for (const wall of this.level.walls)
      reach = rayBox(
        x,
        z,
        dx,
        dz,
        wall.x,
        wall.z,
        wallHalfSize,
        wallHalfSize,
        reach,
      );
    for (const box of this.boxes)
      reach = rayBox(
        x,
        z,
        dx,
        dz,
        box.x,
        box.z,
        crateHalfSize,
        crateHalfSize,
        reach,
      );
    for (const hide of this.level.hides) {
      for (let side = -1; side <= 1; side += 2)
        reach = rayBox(
          x,
          z,
          dx,
          dz,
          hide.x + side * hidePost.x,
          hide.z + hidePost.z,
          hidePost.halfX,
          hidePost.halfZ,
          reach,
        );
    }
    const { x: ex, z: ez } = this.level.exit;
    for (let side = -1; side <= 1; side += 2)
      reach = rayBox(
        x,
        z,
        dx,
        dz,
        ex + side * portalPost.x,
        ez + portalPost.z,
        portalPost.halfX,
        portalPost.halfZ,
        reach,
      );
    if (!this.portal)
      reach = rayBox(
        x,
        z,
        dx,
        dz,
        ex,
        ez + portalPost.z,
        portalSeal.halfX,
        portalSeal.halfZ,
        reach,
      );
    return reach;
  }
  sight(a: Point, b: Point) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    return !d || this.clearDistance(a.x, a.z, dx / d, dz / d, d) >= d;
  }
  torchAim(g: Guardian) {
    return g.state === "Searching"
      ? g.facing + Math.sin(g.age * 4.2) * 0.55
      : g.facing;
  }
  torchRay(x: number, z: number, angle: number, limit: number) {
    return this.clearDistance(x, z, Math.sin(angle), Math.cos(angle), limit);
  }
  tryCatch(g: Guardian) {
    if (
      this.outcome ||
      this.hidden ||
      (g.state !== "Chasing" &&
        (g.state !== "Investigating" || this.time <= 2)) ||
      distance(g.pos, this.player) >= 0.51 ||
      !this.sight(g.pos, this.player)
    )
      return false;
    this.catching = {
      guardian: g,
      at: { ...this.player },
      height: this.height,
      age: 0,
    };
    this.outcome = "fail";
    this.failureCause = "guardian";
    this.reason = "The guardian caught Glim.";
    this.emit("catch", this.player);
    return true;
  }
  sightRange(at: Point) {
    if (
      this.level.world !== 5 ||
      this.lanterns.some((t) => distance(t, at) < 1.3)
    )
      return visionRange;
    if (
      this.level.mode !== "story" ||
      this.tiles.get(key(round(at)))?.kind === "shadow"
    )
      return 2.35;
    return 3.35;
  }
  canSee(g: Guardian, p: Point) {
    const dx = p.x - g.pos.x,
      dz = p.z - g.pos.z,
      d = Math.hypot(dx, dz);
    return (
      d < this.sightRange(p) &&
      (d < searchRadius ||
        dx * Math.sin(g.facing) + dz * Math.cos(g.facing) >=
          d * Math.cos(visionHalfAngle)) &&
      this.sight(g.pos, p)
    );
  }
  visionRay(g: Guardian, angle: number) {
    const x = Math.sin(angle),
      z = Math.cos(angle);
    const clear = this.clearDistance(g.pos.x, g.pos.z, x, z, visionRange);
    if (this.level.world !== 5) return clear;
    for (let length = 2.36; length <= clear; length += 0.18) {
      if (
        length >
        this.sightRange({ x: g.pos.x + x * length, z: g.pos.z + z * length })
      )
        return length - 0.18;
    }
    return clear;
  }
  reflect(origin: Point) {
    const candidates = [
      { x: origin.x - 2, z: origin.z },
      { x: origin.x + 2, z: origin.z },
      { x: origin.x, z: origin.z - 2 },
      { x: origin.x, z: origin.z + 2 },
      ...neighbors(origin),
    ];
    candidates.push(
      ...this.level.fork.quiet.filter((p) => distance(p, origin) < 5),
    );
    const open = candidates.filter(
      (p) => this.open(p) && distance(p, origin) > 0,
    );
    const first = open[0];
    const second = first && open.find((p) => key(p) !== key(first));
    if (first && second)
      this.echoes.push(
        { at: this.time + 0.38, point: first, power: 16 },
        { at: this.time + 0.84, point: second, power: 12 },
      );
  }
  route(a: Point, b: Point, clear?: (point: Point, from: Point) => boolean) {
    const start = round(a),
      goal = key(round(b)),
      seen = new Map<string, Point | null>([[key(start), null]]),
      queue = [start];
    for (const p of queue) {
      if (key(p) === goal) {
        const path: Point[] = [];
        let current: Point | null = p;
        while (current && key(current) !== key(start)) {
          path.unshift(current);
          current = seen.get(key(current)) ?? null;
        }
        return path;
      }
      for (const n of neighbors(p)) {
        const id = key(n);
        if (this.open(n) && !seen.has(id) && (!clear || clear(n, p))) {
          seen.set(id, p);
          queue.push(n);
        }
      }
    }
    return [];
  }
  transition(g: Guardian, state: State) {
    if (g.state === state) return;
    g.state = state;
    if (
      state === "Suspicious" ||
      state === "Investigating" ||
      state === "Awake"
    )
      this.alerts++;
    if (state === "Chasing") this.chases++;
    g.age = 0;
    g.repath = 0;
    if (state === "Awake") this.emit("wake", g.pos, 34);
    if (state === "Investigating" || state === "Searching")
      this.emit("torch", g.pos);
    if (state === "Suspicious" || state === "Partially awake")
      this.emit("warning", g.pos);
  }
  steer(g: Guardian, target: Point, speed: number, dt: number) {
    const id = key(round(target));
    g.repath -= dt;
    if (g.repath <= 0 || g.target !== id) {
      g.route = this.route(g.pos, target);
      if (!g.route.length && !this.open(round(target))) {
        const neighborsOfCue = neighbors(round(target)).filter((point) =>
          this.open(point),
        );
        const current = neighborsOfCue.find(
          (point) => key(point) === key(round(g.pos)),
        );
        if (current) {
          if (distance(g.pos, current) > 0.06) g.route = [current];
        } else {
          const routes = neighborsOfCue
            .map((point) => this.route(g.pos, point))
            .filter((path) => path.length);
          routes.sort((left, right) => left.length - right.length);
          g.route = routes[0] ?? [];
        }
      }
      g.repath = 0.45;
      g.target = id;
    }
    if (g.route.length && distance(g.pos, g.route[0]) < 0.06) g.route.shift();
    const next = g.route[0] ?? (key(round(g.pos)) === id ? target : null);
    if (!next) return;
    const d = distance(g.pos, next);
    if (d < 0.035) return;
    const length = Math.min(d, dt * speed);
    const ahead = {
      x: g.pos.x + ((next.x - g.pos.x) * length) / d,
      z: g.pos.z + ((next.z - g.pos.z) * length) / d,
    };
    if (!this.open(round(ahead))) {
      g.repath = 0;
      return;
    }
    g.facing = Math.atan2(next.x - g.pos.x, next.z - g.pos.z);
    Object.assign(g.pos, ahead);
    g.step += length;
    if (g.step > 0.83) {
      g.step = 0;
      this.emit("stomp", g.pos, 14);
    }
  }
  updateGuardian(g: Guardian, dt: number) {
    g.age += dt;
    g.heard = Math.max(0, g.heard - (g.state === "Sleeping" ? 5 : 7) * dt);
    const d = distance(g.pos, this.player);
    const visible = !this.hidden && this.canSee(g, this.player);
    if (visible) g.lastSeen = { ...this.player };
    let ready = g.age >= stateRules[g.state];
    const threshold =
      this.level.difficulty * 9 + (this.stealthPressure?.sensitivity ?? 0);
    if (alert.includes(g.state) && ready) {
      if (g.heard >= 90 - threshold) this.transition(g, "Awake");
      else if (g.heard >= 75 - threshold) this.transition(g, "Partially awake");
      else if (g.heard >= 49 - threshold) this.transition(g, "Investigating");
      else if (g.heard >= 36 - threshold) this.transition(g, "Suspicious");
      else if (g.heard >= 24 - threshold) this.transition(g, "Restless");
      else if (g.state !== "Sleeping" && g.heard < 14)
        this.transition(g, "Recovering");
      ready = g.age >= stateRules[g.state];
    }
    const speed =
      1.35 +
      this.level.difficulty * 0.95 +
      Number(this.level.mode === "rush") * 0.42;
    switch (g.state) {
      case "Sleeping":
        break;
      case "Restless":
      case "Suspicious":
      case "Partially awake":
        g.facing = Math.atan2(g.echo.x - g.pos.x, g.echo.z - g.pos.z);
        break;
      case "Investigating":
        this.steer(g, g.echo, 0.72 + this.level.difficulty * 0.25, dt);
        if (this.tryCatch(g)) break;
        if (
          ready &&
          (distance(g.pos, g.echo) < 0.25 || g.age > 7) &&
          g.heard < 49 - threshold
        )
          this.transition(g, "Recovering");
        break;
      case "Awake":
        if (ready) this.transition(g, visible ? "Chasing" : "Searching");
        break;
      case "Chasing":
        g.lost = visible ? 0 : g.lost + dt;
        this.steer(g, g.lastSeen, speed, dt);
        if (d < 1.12 && d > 0.54 && !this.hidden) this.close = true;
        if (this.tryCatch(g)) break;
        if (ready && g.lost > 0.85 + (this.stealthPressure?.memory ?? 0)) {
          g.echo = { ...g.lastSeen };
          this.transition(g, "Searching");
        }
        break;
      case "Searching":
        this.steer(g, g.echo, speed * 0.72, dt);
        if (visible) {
          g.lost = 0;
          this.transition(g, "Chasing");
        } else if (ready)
          this.transition(
            g,
            this.level.mode === "rush" ? "Awake" : "Recovering",
          );
        break;
      case "Recovering":
        if (ready)
          this.transition(
            g,
            g.heard >= 49 ? "Investigating" : "Returning to sleep",
          );
        break;
      case "Returning to sleep":
        this.steer(g, g.home, 0.85, dt);
        if (ready && (distance(g.home, g.pos) < 0.18 || g.age > 11))
          this.transition(g, "Sleeping");
        break;
    }
  }
  fail(
    reason: string,
    cause: FailureCause = this.time - this.lastGlass < 6 ? "glass" : "guardian",
  ) {
    if (!this.outcome) {
      this.outcome = "fail";
      this.reason = reason;
      this.failureCause = cause;
      this.emit("fail");
    }
  }
  canWalkSegment(point: Point, from: Point) {
    for (let step = 1; step <= 8; step++) {
      const t = step / 8;
      if (
        this.blocked(
          from.x + (point.x - from.x) * t,
          from.z + (point.z - from.z) * t,
        )
      )
        return false;
    }
    return true;
  }
  blocked(x: number, z: number) {
    return this.solidAt(x, z) !== undefined;
  }
  private solidAt(x: number, z: number, radius = playerRadius, only?: string) {
    if (
      (!only || only === "edge") &&
      (Math.abs(x) > 6.5 - radius || Math.abs(z) > 5.5 - radius)
    )
      return "edge";
    const gx = Math.round(x),
      gz = Math.round(z);
    for (let a = gx - 1; a <= gx + 1; a++)
      for (let b = gz - 1; b <= gz + 1; b++) {
        const id = a + "," + b;
        if (
          (!only || only === id) &&
          this.walls.has(id) &&
          playerHitsBox(x, z, a, b, wallHalfSize, wallHalfSize, radius)
        )
          return id;
      }
    for (let index = 0; index < this.boxes.length; index++) {
      const box = this.boxes[index];
      if (
        playerHitsBox(x, z, box.x, box.z, crateHalfSize, crateHalfSize, radius)
      ) {
        const id = "crate:" + index;
        if (!only || only === id) return id;
      }
    }
    for (const p of this.level.hides)
      for (const side of [-1, 1])
        if (
          playerHitsBox(
            x,
            z,
            p.x + side * hidePost.x,
            p.z + hidePost.z,
            hidePost.halfX,
            hidePost.halfZ,
            radius,
          )
        ) {
          const id = "alcove:" + key(p) + ":" + side;
          if (!only || only === id) return id;
        }
    const exit = this.level.exit;
    for (const side of [-1, 1])
      if (
        playerHitsBox(
          x,
          z,
          exit.x + side * portalPost.x,
          exit.z + portalPost.z,
          portalPost.halfX,
          portalPost.halfZ,
          radius,
        )
      ) {
        const id = "post:" + side;
        if (!only || only === id) return id;
      }
    if (
      (!only || only === "seal") &&
      !this.portal &&
      playerHitsBox(
        x,
        z,
        exit.x,
        exit.z + portalPost.z,
        portalSeal.halfX,
        portalSeal.halfZ,
        radius,
      )
    )
      return "seal";
    if (only) return undefined;
    for (const g of this.guardians) {
      const dx = g.pos.x - x,
        dz = g.pos.z - z;
      if (dx * dx + dz * dz < 0.69 * 0.69) return "guardian";
    }
  }
  private moveAxis(axis: "x" | "z", destination: number, sprint: boolean) {
    const origin = this.player[axis];
    const steps = Math.ceil(Math.abs(destination - origin) / playerRadius);
    for (let i = 1; i <= steps; i++) {
      const position = origin + ((destination - origin) * i) / steps;
      const hit = this.solidAt(
        axis === "x" ? position : this.player.x,
        axis === "z" ? position : this.player.z,
      );
      if (!hit) {
        this.player[axis] = position;
        continue;
      }
      if (hit !== "guardian" && !this.contacts.has(hit)) {
        this.contacts.add(hit);
        this.collisions++;
      }
      if (sprint && this.impactCooldown <= 0) {
        this.sound(this.player, 16, 8);
        this.impactCooldown = 0.48;
      }
      this.velocity[axis] = 0;
      break;
    }
  }
  private clearsExit(previousZ: number, wasUnlocked: boolean) {
    const { x, z } = this.level.exit;
    const plane = z + portalPost.z;
    const localX = Math.abs(this.player.x - x);
    const rear = plane - portalPost.halfZ - playerRadius;
    // X resolves first, so this is the accepted longitudinal segment at a fixed X.
    if (!wasUnlocked || this.player.z > plane || localX >= portalPost.x) {
      this.enteringExit = false;
      return false;
    }
    if (previousZ > plane)
      this.enteringExit =
        localX <= portalPost.x - portalPost.halfX - playerRadius;
    // The cleared side of a rounded post permits more lateral room than its center.
    return this.enteringExit && previousZ > rear && this.player.z <= rear;
  }
  update(dt: number, input: Input) {
    if (this.outcome) {
      if (this.outcome === "win")
        this.escapeAge = Math.min(escapeDuration, this.escapeAge + dt);
      if (this.catching && this.catching.age < catchDuration) {
        this.catching.age = Math.min(catchDuration, this.catching.age + dt);
        if (this.catching.age === catchDuration) this.emit("fail");
      }
      return;
    }
    this.time += dt;
    for (const tile of this.timedTiles) {
      const phase = hazardState(tile, this.time);
      if (phase !== "warning" && phase !== "active") continue;
      const dx = tile.x - this.player.x,
        dz = tile.z - this.player.z;
      if (dx * dx + dz * dz > 2.56) continue;
      const cycle =
        Math.floor((this.time + tile.phase) / 4) * 2 +
        Number(phase === "active");
      if (this.trapCues.get(tile) !== cycle) {
        this.trapCues.set(tile, cycle);
        this.events.push({
          type: phase === "warning" ? "trap-cue" : "trap-active",
          p: { x: tile.x, z: tile.z },
          hazard: tile.kind,
        });
        break;
      }
    }
    this.impactCooldown -= dt;
    for (let i = this.echoes.length - 1; i >= 0; i--) {
      const echo = this.echoes[i];
      if (echo.at > this.time) continue;
      this.echoes.splice(i, 1);
      this.sound(echo.point, echo.power, 10, "echo");
    }
    this.noise = Math.max(0, this.noise - 7.4 * dt);
    const hide = this.level.hides.find((p) => distance(p, this.player) < 0.62);
    if (input.interact && hide) {
      this.hidden = !this.hidden;
      if (this.hidden) this.hidesEntered++;
      this.hideUsed = true;
      this.emit("hide");
      if (
        this.hidden &&
        this.guardians.some(
          (g) => g.state === "Chasing" || g.state === "Searching",
        )
      )
        this.award("Close Call");
    }
    const magnitude = Math.hypot(input.x, input.z);
    if (magnitude > 0.1) this.hidden = false;
    if (input.interact && !hide) {
      const box = this.boxes.find((p) => distance(p, this.player) < 1.34);
      if (box) {
        const axis =
          Math.abs(box.x - this.player.x) > Math.abs(box.z - this.player.z);
        const next = {
          x: box.x + (axis ? Math.sign(box.x - this.player.x) : 0),
          z: box.z + (axis ? 0 : Math.sign(box.z - this.player.z)),
        };
        if (
          this.open(next) &&
          this.guardians.every(
            (guardian) => distance(guardian.pos, next) > 0.69,
          ) &&
          ![
            this.level.exit,
            { x: this.level.exit.x, z: this.level.exit.z - 1 },
            ...this.level.treasures,
            ...this.level.fork.quiet,
            ...this.level.fork.shortcut,
            ...this.level.hides,
            ...this.level.guardians,
            this.level.bait,
          ].some((p) => key(p) === key(next))
        ) {
          Object.assign(box, next);
          this.sound(box, 26, 9, "push");
        }
      }
    }
    if (input.decoy && this.decoys > 0) {
      this.decoys--;
      this.sound(this.level.bait, 57, 16, "decoy");
      if (
        this.guardians.some(
          (g) => g.heard >= 45 && distance(g.echo, this.level.bait) < 0.1,
        )
      )
        this.award("Echo Trick");
    }
    const tile = this.tiles.get(key(round(this.player)));
    const friction = ["ice", "moss"].includes(tile?.kind ?? "") ? 2.1 : 13;
    const sprint = input.sprint && !input.sneak;
    const speed = this.hidden ? 0 : input.sneak ? 1.5 : sprint ? 4.6 : 2.8;
    const scale = Math.max(1, magnitude);
    const gentle = input.sneak || (!sprint && magnitude < 0.55);
    this.velocity.x +=
      ((input.x / scale) * speed - this.velocity.x) *
      Math.min(1, dt * friction);
    this.velocity.z +=
      ((input.z / scale) * speed - this.velocity.z) *
      Math.min(1, dt * friction);
    if (tile?.kind === "wind" && !this.hidden)
      this.velocity.x += dt * 8 * Math.sin(this.time * 2 + tile.phase);
    if (magnitude > 0.1) this.heading = Math.atan2(input.x, input.z);
    if (input.jump && this.level.jump && this.height === 0 && !this.hidden) {
      this.vertical = 4.6;
      this.height = 0.01;
      this.emit("jump");
    }
    if (this.height > 0) {
      this.height += this.vertical * dt;
      this.vertical -= 13 * dt;
      if (this.height <= 0) {
        this.height = 0;
        this.vertical = 0;
        this.sound(this.player, 13, 6, "land");
      }
    }
    const x = this.player.x + this.velocity.x * dt,
      z = this.player.z + this.velocity.z * dt;
    const before = { ...this.player };
    const wasUnlocked = this.portal;
    this.moveAxis("x", x, sprint);
    this.moveAxis("z", z, sprint);
    const clearedExit = this.clearsExit(before.z, wasUnlocked);
    for (const id of this.contacts)
      if (!this.solidAt(this.player.x, this.player.z, playerRadius + 0.085, id))
        this.contacts.delete(id);
    const moved = distance(before, this.player);
    this.distance += moved;
    this.stepAge += moved;
    if (this.stepAge > (sprint ? 0.45 : 0.67) && this.height === 0) {
      this.stepAge = 0;
      this.sound(
        this.player,
        (tile?.kind === "snow" ? 0.27 : 1) * (gentle ? 0.6 : sprint ? 9 : 2.3),
        sprint ? 9 : 4,
        tile?.kind === "ice" ? "ice-step" : "step",
      );
    }
    if (tile && this.height < 0.26 && distance(tile, this.player) < 0.53) {
      if (tile.kind === "glass" && !this.broken.has(key(tile))) {
        this.broken.add(key(tile));
        this.sound(tile, gentle ? 12 : sprint ? 45 : 33, 12, "glass");
      }
      if (tile.kind === "resonance" && !this.broken.has(key(tile))) {
        if (this.level.world === 8) this.reflect(tile);
        const queue = [tile];
        this.broken.add(key(tile));
        for (const t of queue) {
          this.sound(t, t === tile ? 22 : 16, 9);
          for (const p of neighbors(t)) {
            const other = this.tiles.get(key(p));
            if (other?.kind === "resonance" && !this.broken.has(key(other))) {
              this.broken.add(key(other));
              queue.push(other);
            }
          }
        }
      }
    }
    const contactTile = this.tiles.get(key(round(this.player)));
    if (
      contactTile &&
      isDanger(contactTile.kind) &&
      active(contactTile, this.time) &&
      this.height < hazardClearance(contactTile.kind) &&
      Math.abs(contactTile.x - this.player.x) <= hazardHalfSize &&
      Math.abs(contactTile.z - this.player.z) <= hazardHalfSize
    ) {
      this.hazardContacts++;
      this.fail(
        `Glim was caught by ${contactTile.kind === "vanish" ? "a fading platform" : "the " + contactTile.kind}.`,
        contactTile.kind,
      );
    }
    if (this.outcome) {
      if (this.noise < 30) this.quiet += dt;
      return;
    }
    for (const p of this.level.fork.bonus) {
      if (
        distance(p, this.player) < 0.49 &&
        this.bonusRemaining.delete(key(p))
      ) {
        this.bonusCollected++;
        this.emit(
          "bonus",
          p,
          undefined,
          `Bonus crystal · +${goldCrystalShards} shards if you escape`,
        );
      }
    }
    for (const p of this.level.treasures)
      if (this.remaining.has(key(p)) && distance(p, this.player) < 0.52) {
        this.remaining.delete(key(p));
        this.collected++;
        this.emit("collect", p);
        if (!this.remaining.size) {
          this.portal = true;
          this.emit("portal", this.level.exit);
          if (this.peak < 25) this.award("Silent Collector");
        }
      }
    this.guardians.forEach((g) => this.updateGuardian(g, dt));
    if (this.noise < 30) this.quiet += dt;
    if (
      this.close &&
      this.guardians.every((g) => distance(g.pos, this.player) > 2)
    )
      this.award("Close Call");
    if (!this.outcome && clearedExit) {
      this.outcome = "win";
      if (this.peak < 25) this.award("Perfect Sneak");
      if (
        this.guardians.some(
          (g) => g.state === "Chasing" || g.state === "Searching",
        ) ||
        this.close
      )
        this.award("Giant Escape");
      if (this.awards.size >= 3) this.award("Legendary Run");
      this.emit("win");
    }
  }
  attemptStats() {
    return {
      time: this.time,
      required: this.collected,
      requiredTotal: this.level.treasures.length,
      optional: this.bonusCollected,
      optionalTotal: this.level.fork.bonus.length,
      collisions: this.collisions,
      alerts: this.alerts,
      chases: this.chases,
      hazardContacts: this.hazardContacts,
      hides: this.hidesEntered,
      peak: Math.round(this.peak),
      quiet:
        this.time > 0
          ? Math.min(100, Math.round((100 * this.quiet) / this.time))
          : null,
    };
  }
}
export function score(sim: Simulation) {
  const stats = sim.attemptStats();
  const stars =
    sim.outcome === "win"
      ? 1 +
        Number((stats.quiet ?? 0) >= 65) +
        Number(sim.peak < 55 && sim.time < 90)
      : 0;
  const coins = stars
    ? sim.collected * 5 +
      sim.bonusCollected * goldCrystalShards +
      stars * 4 +
      sim.awards.size * 2
    : 0;
  return {
    ...stats,
    stars,
    coins,
    points:
      sim.collected * 100 +
      sim.bonusCollected * 140 +
      stars * 75 +
      sim.awards.size * 50 +
      Math.floor(sim.distance * 2),
  };
}
