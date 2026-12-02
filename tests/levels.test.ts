import { describe, expect, it } from "vitest";
import {
  campaign,
  createLevel,
  dailySeed,
  validate,
  active,
  hazardState,
  hidePost,
  portalPost,
  playerRadius,
  isDanger,
  quietRouteBlock,
  type Point,
  key,
  type Mode,
} from "../src/levels";
import { escapeDuration, idle, Simulation } from "../src/simulation";
import { SaveStore, unlocked } from "../src/save";
import { trapMotion } from "../src/trap-motion";
function walk(sim: Simulation, p: Point) {
  for (let i = 0; i < 130 && !sim.outcome; i++) {
    const x = p.x - sim.player.x,
      z = p.z - sim.player.z,
      d = Math.hypot(x, z);
    if (d < 0.06) return;
    sim.update(1 / 60, {
      ...idle,
      x: x / Math.max(0.29, d),
      z: z / Math.max(0.29, d),
      sneak: true,
    });
  }
}
describe("chamber validation", () => {
  it("traverses both paths in every chamber and collects all optional shortcut crystals", () => {
    for (const level of campaign) {
      for (const variant of ["quiet", "shortcut"] as const) {
        const sim = new Simulation(level);
        const route = level.fork[variant];
        const router = new Simulation({
          ...level,
          walls: [
            ...level.walls,
            ...level.fork.shortcut.slice(1, -1),
            ...level.tiles.filter((t) => quietRouteBlock(t.kind)),
          ],
        });
        for (const p of router.route(sim.player, route[0])) walk(sim, p);
        for (const p of route.slice(1)) {
          const tile = sim.tiles.get(key(p));
          if (tile && isDanger(tile.kind)) {
            let wait = 0;
            while (
              Array.from({ length: 9 }, (_, i) =>
                active(tile, sim.time + i * 0.14),
              ).some(Boolean) &&
              wait++ < 250
            ) {
              sim.update(1 / 60, idle);
            }
          }
          walk(sim, p);
        }
        expect(
          sim.outcome,
          level.name + " " + variant + " " + sim.reason,
        ).toBeNull();
        expect(
          key({ x: Math.round(sim.player.x), z: Math.round(sim.player.z) }),
          level.name + " " + variant,
        ).toBe(key(route.at(-1)!));
        expect(sim.bonusCollected, level.name + " " + variant).toBe(
          variant === "quiet" ? 0 : level.fork.bonus.length,
        );
      }
    }
  });
  it("validates all 100 campaign levels with permanent routes", () => {
    expect(campaign).toHaveLength(100);
    for (const l of campaign) expect(validate(l), l.name).toEqual([]);
    expect(
      new Set(
        campaign.map((l) => JSON.stringify([l.walls, l.tiles, l.treasures])),
      ).size,
    ).toBe(100);
  });
  it("validates 360 procedural levels across seeds and modes", () => {
    const modes: Mode[] = ["endless", "daily", "rush"];
    for (const mode of modes)
      for (let seed = 0; seed < 6; seed++)
        for (let n = 1; n <= 20; n++) {
          const l = createLevel(n, mode, 20261120 + seed);
          expect(validate(l), mode + " " + seed + " " + n).toEqual([]);
          for (const tile of l.tiles.filter((t) => isDanger(t.kind))) {
            expect(
              Array.from({ length: 16 }, (_, i) =>
                active(tile, i * 0.25),
              ).filter(Boolean),
            ).toHaveLength(6);
          }
        }
  });
  it("generates the same layout for the same input", () => {
    expect(createLevel(4, "endless", 95712)).toEqual(
      createLevel(4, "endless", 95712),
    );
    expect(createLevel(4, "endless", 95712).walls).not.toEqual(
      createLevel(4, "endless", 95713).walls,
    );
  });
  it("uses the UTC calendar date", () => {
    expect(dailySeed(new Date("2026-11-30T00:05:00+05:00"))).toBe(20261129);
  });
  it("completes all 100 chambers using fixed-step movement on quiet routes", () => {
    for (const level of campaign) {
      const sim = new Simulation(level);
      const routeFinder = new Simulation({
        ...level,
        walls: [
          ...level.walls,
          ...level.tiles.filter((t) => quietRouteBlock(t.kind)),
        ],
      });
      for (const target of [
        ...level.treasures,
        level.exit,
        { x: level.exit.x, z: level.exit.z - 1 },
      ]) {
        const route = routeFinder.route(sim.player, target, (p, from) =>
          sim.canWalkSegment(p, from),
        );
        for (const p of route) {
          expect(routeFinder.open(p), level.name + ": " + key(p)).toBe(true);
          for (let i = 0; i < 110; i++) {
            const x = p.x - sim.player.x,
              z = p.z - sim.player.z,
              d = Math.hypot(x, z);
            if (d < 0.06 || sim.outcome) break;
            sim.update(1 / 60, {
              ...idle,
              x: x / Math.max(0.29, d),
              z: z / Math.max(0.29, d),
              sneak: true,
            });
          }
        }
      }
      expect(
        sim.outcome,
        JSON.stringify({
          name: level.name,
          player: sim.player,
          portal: sim.portal,
          remaining: [...sim.remaining],
          guardians: sim.guardians.map((g) => g.pos),
        }),
      ).toBe("win");
    }
  });
});

it.each(["story", "daily", "endless", "rush"] as const)(
  "requires a full forward crossing of the unlocked gate in %s",
  (mode) => {
    const level = createLevel(4, mode, 17);
    const { x, z } = level.exit;
    const plane = z + portalPost.z;
    const rear = plane - portalPost.halfZ - playerRadius;
    const make = () =>
      new Simulation({
        ...level,
        spawn: { x, z: z + 1 },
        treasures: [{ x: x - 1, z: z + 1 }],
        walls: [],
        boxes: [],
        hides: [],
        guardians: [],
        tiles: [],
      });
    const sim = make();
    sim.update(0.43, { ...idle, z: -1, sprint: true, jump: true });
    expect(sim.player.z).toBeGreaterThan(plane);
    expect(sim.outcome).toBeNull();

    walk(sim, sim.level.treasures[0]);
    expect(sim.portal).toBe(true);
    walk(sim, { x, z: plane + 0.17 });
    expect(sim.outcome).toBeNull();
    walk(sim, { x, z: plane - 0.12 });
    expect(sim.player.z).toBeLessThan(plane);
    expect(sim.player.z).toBeGreaterThan(rear);
    expect(sim.outcome).toBeNull();
    walk(sim, { x, z: plane + 0.48 });
    expect(sim.outcome).toBeNull();
    walk(sim, { x, z: rear - 0.16 });
    expect(sim.outcome).toBe("win");
    expect(sim.player.z).toBeLessThanOrEqual(rear);
    sim.update(1, idle);
    sim.update(1, idle);
    expect(sim.escapeAge).toBe(escapeDuration);
    expect(sim.events.filter((event) => event.type === "win")).toHaveLength(1);

    const side = make();
    side.portal = true;
    side.player = { x: x + 1, z: plane + 0.04 };
    walk(side, { x: x + 1, z: rear - 0.25 });
    walk(side, { x, z: rear - 0.25 });
    walk(side, { x, z: plane + 0.4 });
    expect(side.outcome).toBeNull();
  },
);

it("checks solid centers, playable edges, the locked seal and hide entrances on all campaign missions", () => {
  for (const level of campaign) {
    const sim = new Simulation(level);
    expect(sim.blocked(level.spawn.x, level.spawn.z), level.name).toBe(false);
    for (const solid of [...level.walls, ...level.boxes, ...level.guardians])
      expect(sim.blocked(solid.x, solid.z), level.name + " " + key(solid)).toBe(
        true,
      );
    for (const alcove of level.hides) {
      expect(sim.blocked(alcove.x, alcove.z), level.name).toBe(false);
      expect(
        sim.blocked(alcove.x + hidePost.x, alcove.z + hidePost.z),
        level.name,
      ).toBe(true);
      const occupant = new Simulation(level);
      occupant.player = { ...alcove };
      occupant.update(1 / 60, { ...idle, interact: true });
      expect(occupant.hidden, level.name).toBe(true);
      occupant.update(1 / 60, { ...idle, interact: true });
      expect(occupant.hidden, level.name).toBe(false);
    }
    for (const edge of [
      { x: -6.5, z: 0 },
      { x: 6.5, z: 0 },
      { x: 0, z: 5.5 },
      { x: 0, z: -5.5 },
    ])
      expect(sim.blocked(edge.x, edge.z), level.name).toBe(true);
    expect(
      sim.blocked(level.exit.x, level.exit.z + portalPost.z),
      level.name,
    ).toBe(true);
    sim.portal = true;
    expect(
      sim.blocked(level.exit.x, level.exit.z + portalPost.z),
      level.name,
    ).toBe(false);
  }
});

it("blocks solid walls during fixed-step walking, sprinting, sneaking and diagonal jumping", () => {
  const level = {
    ...campaign[4],
    spawn: { x: -1.6, z: -0.5 },
    walls: [{ x: 0, z: 0 }],
    boxes: [],
    guardians: [],
    hides: [],
    tiles: [],
    treasures: [],
  };
  for (const input of [
    { ...idle, x: 1, z: 0.2 },
    { ...idle, x: 1, z: 0.2, sprint: true },
    { ...idle, x: 1, z: 0.2, sneak: true },
    { ...idle, x: 1, z: 0.27, sprint: true, jump: true },
  ]) {
    const sim = new Simulation(level);
    for (let i = 0; i < 100; i++) {
      sim.update(1 / 60, input);
      expect(Math.abs(sim.player.x) < 0.5 && Math.abs(sim.player.z) < 0.5).toBe(
        false,
      );
    }
  }
});

it("tests warning and exact active contact across all timed hazard types in the campaign", () => {
  const examples = new Map(
    campaign.flatMap((level) =>
      level.tiles
        .filter((tile) => isDanger(tile.kind))
        .map((tile) => [tile.kind, tile] as const),
    ),
  );
  expect(examples.size).toBe(7);
  for (const tile of examples.values()) {
    const t = { ...tile, x: 0, z: 0, phase: 0 };
    const level = {
      ...campaign[4],
      spawn: { x: 0, z: 0 },
      walls: [],
      boxes: [],
      guardians: [],
      hides: [],
      tiles: [t],
      treasures: [],
    };
    const sim = new Simulation(level);
    sim.time = 1.81;
    sim.update(1 / 60, idle);
    sim.update(1 / 60, idle);
    expect(hazardState(t, sim.time)).toBe("warning");
    expect(sim.events.filter((event) => event.type === "trap-cue")).toEqual([
      { type: "trap-cue", hazard: t.kind, p: { x: 0, z: 0 } },
    ]);
    expect(sim.outcome).toBeNull();
    sim.time = 2.5;
    Object.assign(sim.player, { x: 0.46, z: 0.46 });
    sim.update(1 / 60, idle);
    expect(sim.failureCause).toBe(t.kind);
    expect(hazardState(t, 4.1)).toBe("recovery");
  }
});

it("keeps the parked mechanisms and visible danger synchronized with each trap cycle", () => {
  for (const tile of campaign.flatMap((level) =>
    level.tiles.filter((t) => isDanger(t.kind)),
  )) {
    const pose = (cycle: number) => trapMotion(tile, 8 + cycle - tile.phase);
    expect(pose(1.7)).toMatchObject({
      phase: "idle",
      active: false,
      gearAngle: 0,
      roll: 0,
    });
    expect(pose(1.95).warning).toBeLessThan(pose(2.45).warning);
    expect(pose(2.4999).active).toBe(false);
    expect(pose(2.5001).active).toBe(true);
    expect(pose(3.25).roll).toBeCloseTo(1);
    expect(pose(3.9999).roll).toBeCloseTo(0);
    expect(pose(3.9999).gearAngle).toBeCloseTo(2 * Math.PI);
    expect(pose(4.0001)).toMatchObject({
      phase: "recovery",
      active: false,
      gearAngle: 0,
      roll: 0,
    });
    expect(pose(4.03).recovery).toBeGreaterThan(pose(4.35).recovery);
  }
});

it("round-trips rewards and unlocks across all 100 campaign levels without duplicate payments", () => {
  let raw: string | null = null;
  const storage = {
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value;
    },
  };
  const store = new SaveStore(storage);
  for (const level of campaign) {
    expect(unlocked(store.value)).toBe(level.n);
    expect(store.story(level.n, 2, 35)).toBe(35);
    expect(store.story(level.n, 2, 35)).toBe(0);
  }
  const restored = new SaveStore(storage);
  expect(restored.value.coins).toBe(3500);
  expect(Object.keys(restored.value.stars)).toHaveLength(100);
});
