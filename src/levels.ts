export type Point = { x: number; z: number };
export type Hazard =
  | "glass"
  | "resonance"
  | "ice"
  | "snow"
  | "crack"
  | "lava"
  | "bridge"
  | "gear"
  | "barrier"
  | "shadow"
  | "lantern"
  | "vanish"
  | "wind"
  | "moss"
  | "boulder"
  | "vines";
export type Tile = Point & { kind: Hazard; phase: number };
export const themes = [
  [
    "Forgotten Temple",
    "Ancient Stone Guardian",
    0x766452,
    0x43d9ed,
    0x151a57,
    0xd39962,
  ],
  ["Crystal Caverns", "Crystal Titan", 0x474061, 0xbc8dff, 0x130e29, 0x8064aa],
  [
    "Frozen Sanctuary",
    "Frost Guardian",
    0x577689,
    0xa1ebff,
    0x091e32,
    0x87b9cb,
  ],
  ["Lava Kingdom", "Molten Giant", 0x71504c, 0xff7947, 0x251213, 0xa15a4e],
  [
    "Clockwork Citadel",
    "Clockwork Sentinel",
    0x655747,
    0xffc177,
    0x201813,
    0x9d7947,
  ],
  [
    "Shadow Labyrinth",
    "Shadow Colossus",
    0x404364,
    0xb7a5fb,
    0x141325,
    0x646285,
  ],
  ["Sky Ruins", "Sky Guardian", 0x4e7182, 0xd2f4ff, 0x12253c, 0x8cb8bf],
  [
    "Emerald Jungle",
    "Emerald Protector",
    0x38634b,
    0x8af4a1,
    0x081c17,
    0x779556,
  ],
  ["Hall of Echoes", "Echo Titan", 0x55456c, 0xf599ff, 0x211334, 0xa377b0],
  [
    "Throne of the Ancient Giant",
    "Ancient King",
    0x605447,
    0xffd479,
    0x261b20,
    0xad894f,
  ],
] as const;
const hazards: Hazard[][] = [
  [],
  ["glass", "resonance"],
  ["ice", "snow", "crack"],
  ["lava", "bridge"],
  ["gear", "barrier"],
  ["shadow", "lantern"],
  ["vanish", "wind"],
  ["moss", "boulder", "vines"],
  ["resonance", "glass", "barrier"],
  ["lava", "wind", "resonance", "gear", "vanish", "lantern"],
];
const titles = [
  [
    "First Light",
    "Stay Quiet",
    "Fragile Floor",
    "Hide and Seek",
    "The Giant Awakens",
    "The Split Hall",
    "The Watcher",
    "The Long Way",
    "The Inner Court",
    "Temple Heart",
  ],
  [
    "Glass Road",
    "Chime Vault",
    "Twinned Crystals",
    "Brittle Crossing",
    "The First Echo",
    "A Distant Chime",
    "Prism Run",
    "The Resonant Hall",
    "Shards Below",
    "Amethyst Heart",
  ],
  [
    "Thin Ice",
    "Snowdrift",
    "The Frozen Step",
    "Blue Crossing",
    "Crack in the Frost",
    "A Warm Light",
    "Glacier Hall",
    "Sleet Trail",
    "White Silence",
    "Frostheart",
  ],
  [
    "The Ember Path",
    "Scorched Steps",
    "Boiling Floor",
    "Magma Bridge",
    "The Hot Seat",
    "Cinder Vault",
    "The Ash Run",
    "Furnace Crossing",
    "Inferno Gate",
    "The Crucible",
  ],
  [
    "Brass Key",
    "Tick and Tock",
    "Moving Teeth",
    "The Counterweight",
    "Pendulum Vault",
    "The Turning Hall",
    "Spring Works",
    "The Timing Lock",
    "Clocktower",
    "The Main Spring",
  ],
  [
    "First Lantern",
    "Through the Murk",
    "False Silence",
    "The Lantern Fork",
    "Dusk Passage",
    "Umbral Steps",
    "Shadows Turn",
    "Night Watch",
    "Between Lights",
    "Midnight Vault",
  ],
  [
    "Above the Clouds",
    "The Fading Bridge",
    "The Windward Way",
    "Broken Span",
    "Drifting Steps",
    "High Passage",
    "Cloudbreak",
    "The Last Island",
    "Storm Arch",
    "The Sky Gate",
  ],
  [
    "Green Threshold",
    "Mossfield",
    "The Rolling Stone",
    "Vine Maze",
    "Canopy Crossing",
    "Fern Hollow",
    "The Wild Run",
    "Root Vault",
    "The Overgrowth",
    "Emerald Heart",
  ],
  [
    "Double Vision",
    "Answering Chime",
    "The Echo Fork",
    "Quiet Chorus",
    "Decoy Passage",
    "The Returning Sound",
    "Double Trouble",
    "Resonant Crossing",
    "The Last Echo",
    "Hall of Voices",
  ],
  [
    "Royal Gate",
    "The Crown Road",
    "A Throne of Glass",
    "Air and Fire",
    "The Court Guards",
    "The Forgotten Crown",
    "The King’s Trial",
    "The Final Chime",
    "The Royal Pursuit",
    "The Ancient King",
  ],
];
export const X = 6,
  Z = 5;
export const key = (p: Point) => `${p.x},${p.z}`;
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.z - b.z);
export const neighbors = (p: Point) => [
  { x: p.x + 1, z: p.z },
  { x: p.x - 1, z: p.z },
  { x: p.x, z: p.z + 1 },
  { x: p.x, z: p.z - 1 },
];
export const inBounds = (p: Point) => Math.abs(p.x) <= X && Math.abs(p.z) <= Z;
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}
export type Mode = "story" | "endless" | "daily" | "rush";
export type Fork = {
  quiet: Point[];
  shortcut: Point[];
  bonus: Point[];
};
export type Level = {
  n: number;
  world: number;
  name: string;
  mode: Mode;
  seed: number;
  spawn: Point;
  exit: Point;
  walls: Point[];
  treasures: Point[];
  hides: Point[];
  boxes: Point[];
  tiles: Tile[];
  bait: Point;
  decoys: number;
  jump: boolean;
  guardians: Point[];
  difficulty: number;
  fork: Fork;
};
export const worldFeature: { tile: Hazard; tip: string }[] = [
  { tile: "glass", tip: "Glass cracks loudly. Sneak to muffle the sound." },
  {
    tile: "resonance",
    tip: "Touch one chime crystal and nearby crystals answer.",
  },
  { tile: "ice", tip: "Ice carries your momentum. Slow down before turning." },
  { tile: "lava", tip: "Lava pulses. Wait for its glow to dim." },
  { tile: "gear", tip: "Watch the gears, then cross during the pause." },
  {
    tile: "shadow",
    tip: "Shadows shorten the giant’s sight. Lanterns reveal Glim.",
  },
  { tile: "wind", tip: "Wind shifts Glim sideways. Steer against the gust." },
  { tile: "boulder", tip: "Boulders move in a rhythm. Cross after they pass." },
  {
    tile: "resonance",
    tip: "Chime crystals echo twice from different directions.",
  },
  {
    tile: "barrier",
    tip: "Time the royal barrier, then cross before it cycles.",
  },
];

function chamberFork(stage: number): Fork {
  const entrance = { x: 4, z: 5 },
    exit = { x: 4, z: 0 };
  return {
    quiet: [
      entrance,
      { x: 5, z: 5 },
      ...[5, 4, 3, 2, 1, 0].map((z) => ({ x: 6, z })),
      { x: 5, z: 0 },
      exit,
    ],
    shortcut: [entrance, ...[4, 3, 2, 1].map((z) => ({ x: 4, z })), exit],
    bonus: [
      { x: 4, z: 3 },
      { x: 4, z: 1 },
      ...(stage >= 6 ? [{ x: 4, z: 2 }] : []),
    ],
  };
}

export function dailySeed(date = new Date()) {
  return Number(date.toISOString().slice(0, 10).replaceAll("-", ""));
}
export function dailyCountdown(date: Date) {
  const day = 86_400_000;
  const seconds = Math.ceil((day - (date.getTime() % day)) / 1000);
  return [
    Math.floor(seconds / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}
const challengeProfiles = [
  ["Sneak over glass", 1.5, 0, "glass"],
  ["Read echoes", 2, 0.05, "resonance"],
  ["Brake before the cracked slab", 2.25, 0.05, "crack"],
  ["Time vents and the bridge", 3, 0.1, "bridge"],
  ["Read gear and barrier warnings", 3, 0.15, "barrier"],
  ["Use shadow and avoid lantern exposure", 4, 0.16, "shadow"],
  ["Steer against gusts before the deck", 3.25, 0.2, "vanish"],
  ["Brake on moss before the boulder", 4, 0.23, "moss"],
  ["Draw both guardians away with echoes", 4.5, 0.25, "barrier"],
  ["Time the royal mechanisms around two guardians", 5, 0.3, "gear"],
] as const satisfies readonly (readonly [string, number, number, Hazard])[];

export function campaignChallenge(n: number) {
  const world = Math.floor((n - 1) / 10);
  const stage = (n - 1) % 10;
  const [focus, sensitivity, memory, milestone] = challengeProfiles[world];
  const weight = n <= 5 ? 0 : 0.5 + stage / 18;
  return {
    focus,
    sensitivity: sensitivity * weight,
    memory: memory * weight,
    milestone,
    mirror: n > 5 && (stage + world * 2) % 5 >= 3,
    isMilestone: stage === 9,
  };
}
export function createLevel(n: number, mode: Mode = "story", seed = 0): Level {
  const world =
    mode === "story"
      ? Math.floor((n - 1) / 10)
      : mode === "daily"
        ? seed % 10
        : (n - 1) % 10;
  const stage = (n - 1) % 10;
  const rng = random(seed + n * 319 + world * 573);
  const spawn = { x: 0, z: 4 },
    exit = { x: 4, z: -3 };
  const hides = [
    { x: -4, z: 2 },
    { x: 6, z: 2 },
    { x: -3, z: -3 },
  ];
  const guardians = [{ x: -1, z: -4 }];
  if (world === 8 || (world === 9 && stage >= 4))
    guardians.push({ x: -5, z: -2 });
  const bait = { x: -5, z: 0 };
  const treasures =
    n === 1 && mode === "story"
      ? [
          { x: 0, z: 2 },
          { x: -3, z: 0 },
          { x: 3, z: -2 },
        ]
      : [
          { x: (stage % 3) - 1, z: 2 },
          { x: -3 - (stage % 2), z: 1 - (stage % 4) },
          { x: 3 + (stage % 2), z: -2 },
          { x: (stage % 5) - 2, z: -2 },
          { x: 2, z: 0 },
        ].slice(0, 3 + Number(stage >= 3) + Number(stage >= 7));
  const boxes = n > 3 ? [{ x: 2, z: 3 }] : [];
  const fork = chamberFork(stage);
  const shadowStory = mode === "story" && world === 5;
  const cover = [3, 5].flatMap((x) => [1, 2, 3, 4].map((z) => ({ x, z })));
  const crossing = shadowStory
    ? {
        safeX: stage % 2 ? -4 : 2,
        trapX: stage % 3 === 0 ? -1 : 0,
        phase: (stage * 1.25) % 4,
      }
    : undefined;
  if (crossing) {
    // Put a required crystal across the wall, where the routes meet again.
    treasures[0].z = -1;
    if (treasures[1].z === 0) treasures[1].z = stage < 5 ? 1 : -1;
    if (treasures[4]) treasures[4].z = -1;
    for (let x = -4; x <= 2; x++)
      if (x !== crossing.safeX && x !== crossing.trapX) cover.push({ x, z: 0 });
  }
  const forkTiles: Tile[] = [
    {
      x: 4,
      z: 4,
      kind: world === 1 || world === 8 ? "resonance" : "glass",
      phase: 0,
    },
    { x: 4, z: 2, kind: worldFeature[world].tile, phase: stage % 4 },
  ];
  if (world === 1) forkTiles.push({ x: 4, z: 3, kind: "resonance", phase: 0 });
  if (world === 5) forkTiles.push({ x: 6, z: 3, kind: "lantern", phase: 0 });
  const challenge = mode === "story" ? campaignChallenge(n) : undefined;
  if (challenge?.isMilestone && world !== 1 && !shadowStory)
    forkTiles.push({ x: 4, z: 3, kind: challenge.milestone, phase: stage % 4 });
  const crossingAccess: Point[] = [];
  if (crossing) {
    for (const x of [crossing.safeX, crossing.trapX])
      for (const z of [-1, 0, 1]) crossingAccess.push({ x, z });
    forkTiles.push(
      { x: crossing.safeX, z: 0, kind: "shadow", phase: 0 },
      {
        x: crossing.trapX,
        z: 0,
        kind: stage < 4 ? "gear" : "barrier",
        phase: crossing.phase,
      },
    );
    if (stage === 9)
      forkTiles.push({ x: 4, z: 3, kind: "barrier", phase: 1.5 });
  }
  const reserved = new Set(
    [
      spawn,
      exit,
      { x: exit.x, z: exit.z - 1 },
      bait,
      ...hides,
      ...guardians,
      ...treasures,
      ...boxes,
      ...fork.quiet,
      ...fork.shortcut,
      ...crossingAccess,
      ...cover,
      ...[0, 1, 2, 3].map((x) => ({ x, z: 5 })),
    ].map(key),
  );
  const walls: Point[] = [...cover];
  const tiles: Tile[] = [...forkTiles];
  if (n === 1 && mode === "story") {
    walls.push(
      { x: -2, z: 1 },
      { x: -2, z: 2 },
      { x: 1, z: 0 },
      { x: 1, z: -1 },
      { x: -5, z: -2 },
    );
    tiles.push({ x: 0, z: 1, kind: "glass", phase: 0 });
  } else {
    const row = stage % 2 === 0;
    for (let j = -5; j <= 5; j++) {
      const p = row
        ? { x: j, z: (stage % 3) - 1 }
        : { x: (stage % 5) - 2, z: j };
      if (!reserved.has(key(p)) && (j + stage + 5) % 4 < 2) {
        walls.push(p);
        reserved.add(key(p));
      }
    }
    for (let i = 0; i < 6 + Math.min(6, Math.floor(n / 8)); i++) {
      const p = { x: Math.floor(rng() * 11) - 5, z: Math.floor(rng() * 8) - 4 };
      if (!reserved.has(key(p))) {
        walls.push(p);
        reserved.add(key(p));
      }
    }
    if (mode === "story" && n === 3) {
      const glass = [
        { x: 0, z: 1 },
        { x: 1, z: 1 },
      ].filter((point) => !reserved.has(key(point)));
      for (const point of glass) {
        tiles.push({ ...point, kind: "glass", phase: 0 });
        reserved.add(key(point));
      }
    }
    const types = hazards[world];
    for (let i = 0; i < (types.length ? 9 + stage : 0); i++) {
      const p = { x: Math.floor(rng() * 11) - 5, z: Math.floor(rng() * 7) - 3 };
      if (!reserved.has(key(p))) {
        tiles.push({
          ...p,
          kind: types[i % types.length],
          phase: Math.floor(rng() * 4),
        });
        reserved.add(key(p));
      }
    }
    if (world === 1 || world === 8 || world === 9)
      for (const a of tiles.filter((t) => t.kind === "resonance")) {
        const p = neighbors(a).find(
          (b) => inBounds(b) && !reserved.has(key(b)),
        );
        if (p) {
          tiles.push({ ...p, kind: "resonance", phase: a.phase });
          reserved.add(key(p));
        }
      }
  }
  const level = {
    n,
    world,
    fork,
    name: mode === "story" ? titles[world][stage] : `Chamber ${n}`,
    mode,
    seed,
    spawn,
    exit,
    walls,
    treasures,
    hides,
    boxes,
    tiles,
    bait,
    decoys:
      n === 5 && mode === "story"
        ? 1
        : world >= 1 || mode !== "story"
          ? 2 + Number(world >= 8)
          : 0,
    jump: n >= 3 || mode !== "story",
    guardians,
    difficulty: Math.min(1.25, (mode === "story" ? n - 1 : n * 4) / 100),
  };
  // Preserve a permanent route around timed surfaces and movable obstructions.
  while (walls.length > cover.length && validate(level).length)
    walls.splice(walls.length - 1, 1);
  while (tiles.length && validate(level).length) {
    const index = tiles.findIndex(
      (t, i) => i >= forkTiles.length && quietRouteBlock(t.kind),
    );
    if (index < 0) break;
    tiles.splice(index, 1);
  }
  preserveQuietAccess(level, cover);
  if (challenge?.mirror) {
    // Mirror the complete layout while keeping the gate's approach direction.
    for (const point of new Set([
      level.spawn,
      level.exit,
      level.bait,
      ...level.walls,
      ...level.treasures,
      ...level.hides,
      ...level.boxes,
      ...level.tiles,
      ...level.guardians,
      ...level.fork.quiet,
      ...level.fork.shortcut,
      ...level.fork.bonus,
    ]))
      point.x = -point.x || 0;
  }
  return level;
}
export const isDanger = (kind: Hazard) =>
  ["crack", "lava", "bridge", "gear", "barrier", "vanish", "boulder"].includes(
    kind,
  );
export const quietRouteBlock = (kind: Hazard) =>
  isDanger(kind) || kind === "resonance" || kind === "glass";
// Preserve the original generated layout unless a solid guardian or seal
// cuts the quiet route to a required objective.
function preserveQuietAccess(level: Level, cover: Point[]) {
  const fixed = new Set(
    [
      ...cover,
      ...level.boxes,
      ...level.guardians,
      ...level.fork.shortcut.slice(1, -1),
    ].map(key),
  );
  const exit = level.exit;
  const canCross = (a: Point, b: Point) =>
    a.x !== exit.x ||
    b.x !== exit.x ||
    Math.min(a.z, b.z) !== exit.z - 1 ||
    Math.max(a.z, b.z) !== exit.z;

  const removable = new Set(
    [
      ...level.walls,
      ...level.tiles.filter((tile) => quietRouteBlock(tile.kind)),
    ].map(key),
  );
  const start = level.spawn;
  const startKey = key(start);
  const quietReachable = () =>
    reachable(
      start,
      (p) => {
        const id = key(p);
        return inBounds(p) && !fixed.has(id) && !removable.has(id);
      },
      canCross,
    );
  let seen = quietReachable();
  for (const target of [...level.treasures, exit]) {
    const goal = key(target);
    if (seen.has(goal)) continue;

    const pending = [{ point: start, cost: 0 }];
    const costs = new Map([[startKey, 0]]);
    const parents = new Map<string, Point>();
    while (pending.length) {
      pending.sort((a, b) => b.cost - a.cost);
      const { point, cost } = pending.pop()!;
      if (cost !== costs.get(key(point))) continue;
      if (key(point) === goal) break;
      for (const next of neighbors(point)) {
        const id = key(next);
        if (!inBounds(next) || fixed.has(id) || !canCross(point, next))
          continue;
        const nextCost = cost + Number(removable.has(id));
        if (nextCost >= (costs.get(id) ?? Infinity)) continue;
        costs.set(id, nextCost);
        parents.set(id, point);
        pending.push({ point: next, cost: nextCost });
      }
    }
    if (!parents.has(goal)) continue;
    const clearance = new Set<string>();
    for (
      let point = target;
      key(point) !== startKey;
      point = parents.get(key(point))!
    )
      if (removable.has(key(point))) clearance.add(key(point));
    level.walls = level.walls.filter((wall) => !clearance.has(key(wall)));
    level.tiles = level.tiles.filter((tile) => !clearance.has(key(tile)));
    for (const id of clearance) removable.delete(id);
    seen = quietReachable();
  }
}

export const wallHalfSize = 0.5;
export const crateHalfSize = 0.37;
export const playerRadius = 0.17;
export const hazardHalfSize = 0.47;
export const hidePost = { x: 0.4, z: -0.38, halfX: 0.115, halfZ: 0.12 };
export const portalPost = { x: 0.55, z: -0.43, halfX: 0.13, halfZ: 0.22 };
export const portalSeal = { halfX: 0.43, halfZ: 0.09 };

export function hazardState(
  t: Tile,
  time: number,
): "active" | "warning" | "recovery" | "idle" {
  const phase = hazardCycle(t, time);
  if (phase >= 2.5) return "active";
  if (phase >= 1.8) return "warning";
  if (phase < 0.36 && time + t.phase >= 4) return "recovery";
  return "idle";
}
export function hazardCycle(t: Tile, time: number) {
  return (time + t.phase) % 4;
}
export function active(t: Tile, time: number) {
  return hazardState(t, time) === "active";
}
export function hazardClearance(kind: Hazard) {
  return kind === "barrier" ? 0.76 : kind === "boulder" ? 0.63 : 0.26;
}

export const surfaceHelp: Record<Hazard, string> = {
  glass: "Sneak over the cracked glass to muffle the sound.",
  resonance: "Resonance tiles carry sound. Walk around them to stay quiet.",
  ice: "Ice carries your momentum. Release movement early before turns.",
  snow: "Snow softens footsteps.",
  crack: "Wait for the cracked slab to go dark.",
  lava: "Cross while the lava is dim. The warning pulse comes before the flare.",
  bridge: "Cross the bridge before it sinks.",
  gear: "Cross when the gear is recessed. Wait if it rises and turns.",
  barrier: "Cross when the gate is flush with the floor.",
  shadow: "The shadowed floor shortens the guardian’s sight range.",
  lantern: "The lantern makes it easier for the guardian to see Glim.",
  vanish: "Wait for the platform to return before crossing.",
  wind: "Wind shifts Glim sideways. Steer against the drift.",
  moss: "Moss changes how quickly Glim can stop or turn.",
  boulder: "Wait off the stone trough until the boulder settles.",
  vines: "Follow the visible path between the vines.",
};
export function reachable(
  start: Point,
  open: (p: Point) => boolean,
  canCross?: (from: Point, to: Point) => boolean,
) {
  const queue = [start],
    seen = new Map([[key(start), start]]);
  for (const p of queue)
    for (const next of neighbors(p)) {
      const id = key(next);
      if (open(next) && !seen.has(id) && (!canCross || canCross(p, next))) {
        seen.set(id, p);
        queue.push(next);
      }
    }
  return seen;
}
export function validate(
  level: Level,
  extra = new Set(
    [
      ...level.tiles.filter((t) => quietRouteBlock(t.kind)),
      ...level.fork.shortcut.slice(1, -1),
    ].map(key),
  ),
) {
  const blocked = new Set([...level.walls, ...level.boxes].map(key));
  const open = (p: Point) =>
    inBounds(p) && !blocked.has(key(p)) && !extra.has(key(p));
  if (!open(level.spawn)) return ["spawn obstructed"];
  const seen = reachable(level.spawn, open);
  const required = [
    level.exit,
    ...level.treasures,
    ...level.hides,
    ...level.guardians,
    ...(level.decoys ? [level.bait] : []),
  ];
  const errors = required
    .filter((p) => !seen.has(key(p)))
    .map((p) => `unreachable ${key(p)}`);
  for (let z = -Z; z <= Z; z++)
    for (let x = -X; x <= X; x++) {
      if (open({ x, z }) && !seen.has(key({ x, z })))
        errors.push(`isolated floor ${x},${z}`);
    }
  if (
    level.tiles.some(
      (t) =>
        isDanger(t.kind) &&
        !Array.from({ length: 16 }, (_, i) => i / 4).some((t0) =>
          Array.from({ length: 6 }, (_, i) => i / 4).every(
            (dt) => !active(t, t0 + dt),
          ),
        ),
    )
  )
    errors.push("no safe interval");
  if (level.tiles.some((t) => t.kind === "resonance") && level.decoys < 1)
    errors.push("echo stones unavailable");
  const { quiet, shortcut, bonus } = level.fork;
  const physicallyOpen = (p: Point) => inBounds(p) && !blocked.has(key(p));
  const routeValid = (route: Point[], canUse: (p: Point) => boolean) =>
    route.every((p, i) => canUse(p) && (!i || distance(route[i - 1], p) === 1));
  if (
    !routeValid(quiet, open) ||
    !quiet.some((p) => level.hides.some((h) => key(h) === key(p)))
  )
    errors.push("quiet path lacks cover or passable floor");
  if (!routeValid(shortcut, physicallyOpen) || shortcut.length >= quiet.length)
    errors.push("shortcut is not a shorter passable path");
  if (
    key(quiet[0]) !== key(shortcut[0]) ||
    key(quiet.at(-1)!) !== key(shortcut.at(-1)!)
  )
    errors.push("routes do not share endpoints");
  if (
    !shortcut.some((p) =>
      level.tiles.some((t) => key(p) === key(t) && quietRouteBlock(t.kind)),
    )
  )
    errors.push("shortcut lacks risk");
  if (
    bonus.length < 2 ||
    bonus.some(
      (p) =>
        !shortcut.slice(1, -1).some((s) => key(p) === key(s)) ||
        level.treasures.some((t) => key(t) === key(p)),
    )
  )
    errors.push("bonus crystals must stay on the shortcut");
  if (level.treasures.length !== new Set(level.treasures.map(key)).size)
    errors.push("duplicate treasure");
  return errors;
}
export const campaign = Array.from({ length: 100 }, (_, i) =>
  createLevel(i + 1),
);
