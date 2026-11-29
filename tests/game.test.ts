import { describe, expect, it, vi } from "vitest";
import { campaign, createLevel, key } from "../src/levels";
import { idle, score, Simulation, type Input } from "../src/simulation";
import { parseSave, SaveStore, unlocked, type StoragePort } from "../src/save";
import { Platform, type SDK } from "../src/platform";
const step = (s: Simulation, seconds: number, input: Partial<Input> = {}) => {
  for (let i = 0; i < seconds * 60; i++)
    s.update(1 / 60, { ...idle, ...input });
};
describe("fixed-step gameplay", () => {
  it("decays noise and observes positional hearing", () => {
    const sim = new Simulation(campaign[0]);
    const g = sim.guardians[0];
    sim.sound(sim.player, 25, 1);
    expect(g.heard).toBe(0);
    expect(sim.noise).toBe(25);
    step(sim, 1);
    expect(sim.noise).toBeCloseTo(17.6);
    sim.sound(g.pos, 100, 2);
    step(sim, 0.04);
    expect(g.state).toBe("Awake");
    expect(sim.events.some((e) => e.type === "wake")).toBe(true);
  });
  it("investigates the decoy and remembers its position", () => {
    const sim = new Simulation(createLevel(11));
    sim.update(1 / 60, { ...idle, decoy: true });
    const g = sim.guardians[0];
    expect(sim.decoys).toBe(1);
    expect(g.state).toBe("Investigating");
    expect(g.echo).toEqual(sim.level.bait);
    expect(sim.awards.has("Echo Trick")).toBe(true);
  });
  it("does not see a player hidden inside an alcove", () => {
    const sim = new Simulation(createLevel(1, "rush", 2));
    sim.player = { ...sim.level.hides[0] };
    sim.update(1 / 60, { ...idle, interact: true });
    step(sim, 1.5);
    expect(sim.hidden).toBe(true);
    expect(sim.guardians[0].state).not.toBe("Chasing");
    step(sim, 0.2, { x: 1 });
    expect(sim.hidden).toBe(false);
  });
  it("blocks solid walls and collects the first crystal with normal movement", () => {
    const sim = new Simulation(campaign[0]);
    step(sim, 0.75, { z: -1 });
    expect(sim.collected).toBe(1);
    sim.player = { x: 0, z: 0 };
    step(sim, 0.4, { x: 1, sprint: true });
    expect(sim.player.x).toBeLessThan(0.34);
    expect(sim.events.some((e) => e.type === "impact")).toBe(true);
  });
  it("crosses a permanent route from spawn through all treasures to the exit", () => {
    const sim = new Simulation(campaign[0]);
    const travel = (point: { x: number; z: number }) => {
      for (let i = 0; i < 75; i++) {
        const x = point.x - sim.player.x,
          z = point.z - sim.player.z,
          d = Math.hypot(x, z);
        if (d < 0.09) break;
        sim.update(1 / 60, {
          ...idle,
          x: x / Math.max(0.22, d),
          z: z / Math.max(0.22, d),
          sneak: true,
        });
      }
    };
    expect(sim.portal).toBe(false);
    for (const target of [...sim.level.treasures, sim.level.exit]) {
      for (const tile of sim.route(sim.player, target)) travel(tile);
    }
    expect(sim.remaining.size).toBe(0);
    expect(sim.portal).toBe(true);
    expect(sim.outcome).toBe("win");
    expect(score(sim).stars).toBeGreaterThanOrEqual(2);
  });
  it("fails when an active hazard is reached and reinitializes cleanly", () => {
    const level = createLevel(35);
    const tile = level.tiles.find(
      (t) => t.kind === "lava" || t.kind === "bridge",
    )!;
    expect(tile).toBeDefined();
    const sim = new Simulation(level);
    sim.player = { ...tile };
    sim.time = 7 - tile.phase;
    step(sim, 0.05);
    expect(sim.outcome).toBe("fail");
    const reset = new Simulation(level);
    expect(reset.remaining.has(key(level.treasures[0]))).toBe(true);
    expect(reset.outcome).toBeNull();
  });
});
describe("save transactions", () => {
  it("recovers from corrupt data and migrates old saves", () => {
    expect(parseSave("{").coins).toBe(0);
    expect(parseSave('{"version":0,"currency":19}').coins).toBe(19);
    expect(parseSave('{"version":1,"skin":5,"stars":{"4":99}}')).toMatchObject({
      skin: 0,
      stars: { 4: 3 },
    });
  });
  it("persists stars, settings and equipped skins without duplicate rewards", () => {
    const mem = new Map<string, string>();
    const storage: StoragePort = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => void mem.set(k, v),
    };
    const s = new SaveStore(storage);
    expect(s.purchase(1)).toBe(false);
    expect(s.story(1, 3, 70)).toBe(70);
    expect(s.story(1, 3, 70)).toBe(0);
    expect(s.purchase(1)).toBe(true);
    expect(s.purchase(1)).toBe(true);
    expect(s.value.coins).toBe(0);
    s.change((data) => {
      data.settings.music = 38;
    });
    const after = new SaveStore(storage);
    expect(after.value.skin).toBe(1);
    expect(after.value.settings.music).toBe(38);
    expect(unlocked(after.value)).toBe(2);
  });
  it("falls back to memory when browser storage throws", () => {
    const s = new SaveStore({
      getItem: () => {
        throw Error();
      },
      setItem: () => {
        throw Error();
      },
    });
    expect(s.story(1, 2, 21)).toBe(21);
    expect(s.value.coins).toBe(21);
  });
});
function sdk(requestAd: NonNullable<SDK["ad"]>["requestAd"] = vi.fn()): SDK {
  return {
    environment: "local",
    init: async () => {},
    game: {
      loadingStart: vi.fn(),
      loadingStop: vi.fn(),
      gameplayStart: vi.fn(),
      gameplayStop: vi.fn(),
      happytime: vi.fn(),
    },
    ad: { requestAd },
  };
}
describe("platform lifecycle and advertising", () => {
  it("deduplicates gameplay and loading transitions", () => {
    const p = new Platform("basic");
    p.sdk = sdk();
    p.play(true);
    p.play(true);
    p.play(false);
    p.play(false);
    p.setLoading(true);
    p.setLoading(false);
    expect(p.sdk.game.gameplayStart).toHaveBeenCalledTimes(1);
    expect(p.sdk.game.gameplayStop).toHaveBeenCalledTimes(1);
    expect(p.sdk.game.loadingStart).toHaveBeenCalledTimes(1);
    expect(p.sdk.game.loadingStop).toHaveBeenCalledTimes(1);
  });
  it("settles exactly once after a completed rewarded ad", async () => {
    const p = new Platform("full");
    p.ads = true;
    p.sdk = sdk((_, c) => {
      c.adStarted();
      c.adFinished();
      c.adFinished();
      c.adError();
    });
    const mute = vi.fn();
    expect(await p.request("rewarded", mute)).toBe(true);
    expect(mute.mock.calls).toEqual([[true], [false]]);
  });
  it("recovers from errors, premature completion and unresponsive calls", async () => {
    const p = new Platform("full", 10);
    p.ads = true;
    p.sdk = sdk((_, c) => {
      c.adStarted();
      c.adError();
    });
    const mute = vi.fn();
    expect(await p.request("rewarded", mute)).toBe(false);
    expect(mute.mock.calls).toEqual([[true], [false]]);
    p.sdk = sdk((_, c) => c.adFinished());
    expect(await p.request("rewarded", mute)).toBe(false);
    p.sdk = sdk();
    expect(await p.request("midgame", mute)).toBe(false);
    expect(p.pending).toBe(false);
    expect(await new Platform("standalone").request("rewarded", mute)).toBe(
      false,
    );
  });
});
