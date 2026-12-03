import { describe, expect, it } from "vitest";
import { active, campaign, portalPost } from "../src/levels";
import { idle, Simulation } from "../src/simulation";

function chamber() {
  return {
    ...campaign[49],
    spawn: { x: 0.22, z: -2.8 },
    exit: { x: 0, z: -3 },
    walls: [],
    boxes: [],
    hides: [],
    tiles: [],
    guardians: [],
  };
}

describe("V1.2 reported gameplay defects", () => {
  it("completes when a sprint turns around the rear corner of an unlocked gate", () => {
    const sim = new Simulation(chamber());
    const plane = sim.level.exit.z + portalPost.z;
    sim.portal = true;
    for (let i = 0; i < 90 && sim.player.z > plane - 0.22; i++)
      sim.update(1 / 60, { ...idle, z: -1, sprint: true });
    expect(sim.outcome).toBeNull();
    expect(sim.player.z).toBeLessThan(plane);
    sim.player.z = plane - 0.36;
    sim.velocity.x = 3.15;
    sim.update(1 / 60, { ...idle, x: 1, z: -1, sprint: true });
    expect(sim.player.x).toBeGreaterThan(0.25);
    expect(sim.player.z).toBeLessThan(plane - 0.39);
    expect(sim.outcome).toBe("win");
  });
});

it("handles valid forward crossings at full speed across every campaign gate", () => {
  for (const level of campaign) {
    for (const input of [
      idle,
      { ...idle, sprint: true },
      { ...idle, sneak: true },
      { ...idle, sprint: true, jump: true },
    ]) {
      const sim = new Simulation({
        ...level,
        guardians: [],
        spawn: { x: level.exit.x, z: level.exit.z + portalPost.z + 0.28 },
      });
      sim.portal = true;
      for (let i = 0; i < 100 && !sim.outcome; i++) {
        sim.update([1 / 120, 1 / 60, 1 / 30, 0.09][i % 4], { ...input, z: -1 });
      }
      expect(sim.outcome, level.name + " " + JSON.stringify(input)).toBe("win");
      for (let i = 0; i < 4; i++) sim.update(0.2, idle);
      expect(
        sim.events.filter((event) => event.type === "win"),
        level.name,
      ).toHaveLength(1);
    }
  }
});

it("counts distinct wall contacts without counting sustained contact frames", () => {
  const sim = new Simulation({
    ...chamber(),
    spawn: { x: -1.4, z: 0 },
    walls: [{ x: 0, z: 0 }],
  });
  expect(sim.attemptStats()).toMatchObject({
    time: 0,
    quiet: null,
    collisions: 0,
    required: 0,
    optional: 0,
    peak: 0,
  });
  const move = (x: number, frames: number) => {
    for (let i = 0; i < frames; i++)
      sim.update(1 / 60, { ...idle, x, sneak: true });
  };
  for (let i = 1; i <= 3; i++) {
    move(1, 82);
    expect(sim.attemptStats().collisions).toBe(i);
    expect(sim.player.x).toBeLessThan(-0.5);
    move(-1, 38);
  }
  expect(sim.attemptStats().time).toBeCloseTo(6);
  expect(sim.attemptStats().quiet).toBe(100);
});

it("keeps measured quiet time and the maximum rather than the final noise", () => {
  const sim = new Simulation(chamber());
  for (let i = 0; i < 360; i++) sim.update(1 / 60, idle);
  sim.sound(sim.player, 70, 8);
  for (let i = 0; i < 240; i++) sim.update(1 / 60, idle);
  expect(sim.attemptStats().time).toBeCloseTo(10);
  expect(sim.attemptStats().quiet).toBe(60);
  expect(sim.attemptStats().peak).toBe(70);
  expect(sim.noise).toBeLessThan(70);
});

it("reports an active timed hazard hit on the entering frame independently of solid contacts", () => {
  const sim = new Simulation({
    ...chamber(),
    spawn: { x: -0.503, z: 0 },
    tiles: [{ x: 0, z: 0, kind: "gear", phase: 0 }],
  });
  sim.time = 2.5;
  sim.velocity.x = 4.6;
  sim.update(1 / 60, { ...idle, x: 1, sprint: true });
  expect(sim.player.x).toBeGreaterThan(-0.47);
  expect(sim.outcome).toBe("fail");
  expect(sim.attemptStats()).toMatchObject({
    collisions: 0,
    hazardContacts: 1,
  });
  sim.update(1, idle);
  expect(sim.attemptStats()).toMatchObject({
    collisions: 0,
    hazardContacts: 1,
    time: 2.5 + 1 / 60,
  });
});

it("checks occupied solid footprints and intentional lanes from four sides in Levels 50–60", () => {
  for (const level of campaign.slice(49, 60)) {
    const sim = new Simulation(level);
    for (const p of [...level.walls, ...level.boxes]) {
      for (const [dx, dz] of [
        [0.3, 0],
        [-0.3, 0],
        [0, 0.3],
        [0, -0.3],
      ]) {
        expect(
          sim.blocked(p.x + dx, p.z + dz),
          level.name + " solid " + JSON.stringify(p),
        ).toBe(true);
      }
    }
    for (const p of level.tiles.filter((t) =>
      ["shadow", "lantern", "gear", "barrier"].includes(t.kind),
    )) {
      expect(
        sim.blocked(p.x, p.z),
        level.name + " surface " + JSON.stringify(p),
      ).toBe(false);
    }
  }
});

it("gives Shadow Labyrinth a solid crossing with safe shade and dangerous timed lanes", () => {
  for (const level of campaign.slice(50, 60)) {
    const trap = level.tiles.find(
      (t) => t.z === 0 && (t.kind === "gear" || t.kind === "barrier"),
    )!;
    const shade = level.tiles.find((t) => t.z === 0 && t.kind === "shadow")!;
    expect(trap, level.name).toBeDefined();
    expect(shade, level.name).toBeDefined();
    expect(level.treasures[0].z, level.name).toBeLessThan(trap.z);
    expect(
      level.walls.filter((p) => p.z === 0).length,
      level.name,
    ).toBeGreaterThanOrEqual(5);

    for (const lane of [shade, trap]) {
      expect(
        level.tiles.filter((p) => p.x === lane.x && p.z === lane.z),
        level.name,
      ).toHaveLength(1);
      const start = { x: lane.x, z: 1 };
      const sim = new Simulation({ ...level, spawn: start, guardians: [] });
      expect(sim.blocked(start.x, start.z), level.name).toBe(false);
      expect(sim.blocked(lane.x, -1), level.name).toBe(false);
      if (lane === trap) {
        const phase = Array.from({ length: 40 }, (_, i) => i / 10).find(
          (t) => active(trap, t) && active(trap, t + 0.8),
        )!;
        expect(phase, level.name).toBeDefined();
        sim.time = phase;
      }
      for (let i = 0; i < 35 && !sim.outcome && sim.player.z >= -0.15; i++)
        sim.update(1 / 60, { ...idle, z: -1, sprint: true });
      if (lane === trap) expect(sim.failureCause, level.name).toBe(trap.kind);
      else {
        expect(sim.player.z, level.name).toBeLessThan(-0.15);
        expect(sim.outcome, level.name).toBeNull();
      }
    }
  }
});
