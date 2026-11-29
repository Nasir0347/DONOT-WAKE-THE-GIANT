import { describe, expect, it } from "vitest";
import {
  campaign,
  createLevel,
  dailySeed,
  validate,
  active,
  isDanger,
  quietRouteBlock,
  type Point,
  key,
  type Mode,
} from "../src/levels";
import { idle, Simulation } from "../src/simulation";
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
      for (const target of [...level.treasures, level.exit]) {
        const route = routeFinder.route(sim.player, target);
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
      expect(sim.outcome, level.name).toBe("win");
    }
  });
});
