import { describe, expect, it, vi } from "vitest";
import { campaign, createLevel, key } from "../src/levels";
import { RetryHints } from "../src/retry-hints";
import { idle, score, Simulation, type Input } from "../src/simulation";
import { parseSave, SaveStore, unlocked, type StoragePort } from "../src/save";
import { Platform, type SDK } from "../src/platform";
const step = (s: Simulation, seconds: number, input: Partial<Input> = {}) => {
  for (let i = 0; i < seconds * 60; i++)
    s.update(1 / 60, { ...idle, ...input });
};
describe("fixed-step gameplay", () => {
  it("turns toward a heard sound and clips the vision cue at cover", () => {
    const sim = new Simulation(campaign[0]),
      guardian = sim.guardians[0];
    guardian.pos = { x: 0, z: 0 };
    sim.sound({ x: 3, z: 0 }, 32, 10);
    expect(guardian.facing).toBeCloseTo(Math.PI / 2);
    expect(guardian.cueUntil).toBeGreaterThan(sim.time);
    expect(sim.visionRay(guardian, guardian.facing)).toBeLessThan(1);
    expect(sim.canSee(guardian, { x: 3, z: 0 })).toBe(false);
  });
  it("investigates a sound on a blocked tile from reachable cover without crossing the wall", () => {
    const cue = { x: 1, z: 0 };
    const sim = new Simulation({
      ...campaign[0],
      walls: [cue],
      boxes: [],
      guardians: [{ x: -2, z: 0 }],
    });
    const guardian = sim.guardians[0];
    for (let frame = 0; frame < 100; frame++) {
      sim.steer(guardian, cue, 2, 1 / 60);
      expect(
        sim.open({
          x: Math.round(guardian.pos.x),
          z: Math.round(guardian.pos.z),
        }),
      ).toBe(true);
    }
    expect(Math.hypot(guardian.pos.x, guardian.pos.z)).toBeLessThan(0.085);
  });
  it("reflects an echo from two distinct points and slides farther on ice", () => {
    const echo = new Simulation(campaign[80]);
    Object.assign(echo.player, { x: 4, z: 4 });
    step(echo, 0.95);
    expect(
      new Set(echo.events.filter((e) => e.type === "echo").map((e) => key(e.p)))
        .size,
    ).toBe(2);
    const ice = new Simulation(campaign[20]);
    const ordinary = new Simulation(campaign[0]);
    const lane = ice.level.fork.shortcut[3];
    for (const sim of [ice, ordinary]) {
      Object.assign(sim.player, { x: sim === ice ? lane.x : 4, z: 2 });
      sim.velocity.z = -1;
      step(sim, 0.17);
    }
    expect(ice.player.z).toBeLessThan(ordinary.player.z);
  });
  it("offers retry advice after two matching failures and clears it on success", () => {
    const hints = new RetryHints(),
      level = campaign[30];
    expect(hints.record(level, "lava")).toBeUndefined();
    expect(hints.record(level, "guardian")).toBeUndefined();
    expect(hints.record(level, "lava")).toContain("lava");
    expect(hints.record(campaign[31], "lava")).toBeUndefined();
    hints.record(level, null);
    expect(hints.record(level, "lava")).toBeUndefined();
  });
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
    expect(sim.outcome).toBeNull();
    travel({ x: sim.level.exit.x, z: sim.level.exit.z - 1 });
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
  it("bounds joystick preferences and defaults old saves", () => {
    expect(parseSave('{"version":1}').settings).toMatchObject({
      stickSize: 100,
      stickSensitivity: 100,
      floatingStick: false,
    });
    expect(
      parseSave(
        '{"version":1,"settings":{"stickSize":999,"stickSensitivity":0,"floatingStick":true}}',
      ).settings,
    ).toMatchObject({
      stickSize: 120,
      stickSensitivity: 60,
      floatingStick: true,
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
  it("preserves existing SDK progress when the browser has a newer save", () => {
    const local = {
      getItem: () => '{"version":1,"updated":500,"coins":4}',
      setItem: vi.fn(),
    };
    const cloud = {
      getItem: () => '{"version":1,"updated":12,"stars":{"1":3},"coins":70}',
      setItem: vi.fn(),
    };
    const store = new SaveStore(local);
    store.connect(cloud);
    expect(unlocked(store.value)).toBe(2);
    expect(cloud.setItem).not.toHaveBeenCalled();
    store.story(2, 2, 10);
    expect(cloud.setItem).toHaveBeenCalledOnce();
    expect(local.setItem).not.toHaveBeenCalled();
  });

  it("migrates meaningful legacy saves only when the SDK key is absent", () => {
    const cloud = { getItem: () => null, setItem: vi.fn() };
    new SaveStore().connect(cloud);
    expect(cloud.setItem).not.toHaveBeenCalled();
    const store = new SaveStore({
      getItem: () => '{"version":0,"currency":19,"stars":{"1":2}}',
      setItem: vi.fn(),
    });
    store.connect(cloud);
    const migrated = parseSave(cloud.setItem.mock.calls[0][1]);
    expect(migrated.coins).toBe(19);
    expect(unlocked(migrated)).toBe(2);
  });

  it("leaves corrupt SDK data untouched and keeps the browser fallback", () => {
    const cloud = { getItem: () => "{", setItem: vi.fn() };
    const local = { getItem: () => null, setItem: vi.fn() };
    const store = new SaveStore(local);
    store.connect(cloud);
    store.story(1, 3, 70);
    expect(cloud.setItem).not.toHaveBeenCalled();
    expect(local.setItem).toHaveBeenCalledOnce();
  });

  it("preserves rapid completions and restores the latest SDK snapshot on refresh", () => {
    let raw: string | null = null;
    const cloud = {
      getItem: () => raw,
      setItem: vi.fn((_, value: string) => {
        raw = value;
      }),
    };
    const current = new SaveStore();
    current.connect(cloud);
    current.story(1, 3, 30);
    current.story(1, 3, 30);
    current.story(2, 2, 20);
    const restored = new SaveStore();
    restored.connect(cloud);
    expect(unlocked(restored.value)).toBe(3);
    expect(restored.value.coins).toBe(50);
    expect(cloud.setItem).toHaveBeenCalledTimes(3);
  });

  it("refuses to overwrite a different SDK snapshot after a scope or device change", () => {
    let raw = '{"version":1,"coins":50}';
    const onProblem = vi.fn();
    const cloud = { getItem: () => raw, setItem: vi.fn() };
    const current = new SaveStore(undefined, onProblem);
    current.connect(cloud);
    raw = '{"version":1,"coins":90}';
    current.story(1, 3, 30);
    current.story(2, 3, 30);
    expect(cloud.setItem).not.toHaveBeenCalled();
    expect(onProblem).toHaveBeenCalledOnce();
  });

  it("retries a transient cloud failure on reconnection without merging profiles", () => {
    let raw: string | null = '{"version":1,"coins":50}';
    let offline = true;
    const onProblem = vi.fn();
    const cloud = {
      getItem: () => raw,
      setItem: vi.fn((_, value: string) => {
        if (offline) throw Error("offline");
        raw = value;
      }),
    };
    const current = new SaveStore(undefined, onProblem);
    current.connect(cloud);
    current.story(1, 3, 30);
    expect(onProblem).toHaveBeenCalledOnce();
    expect(parseSave(raw).coins).toBe(50);
    offline = false;
    expect(current.retryPendingCloud()).toBe(true);
    expect(parseSave(raw).coins).toBe(80);
    expect(current.retryPendingCloud()).toBe(false);
  });

  it("blocks writes on auth changes even when the new backend snapshot looks identical", () => {
    const cloud = {
      getItem: () => '{"version":1,"coins":50}',
      setItem: vi.fn(),
    };
    const current = new SaveStore();
    current.connect(cloud);
    current.suspendCloud();
    current.story(1, 3, 30);
    expect(cloud.setItem).not.toHaveBeenCalled();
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
  it("signals late SDK readiness without swapping into an active fallback session", async () => {
    vi.useFakeTimers();
    let finish!: () => void;
    const candidate = sdk();
    candidate.init = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    vi.stubGlobal("window", { CrazyGames: { SDK: candidate }, setTimeout });
    try {
      const platform = new Platform("basic");
      const late = vi.fn();
      const mute = vi.fn();
      const started = platform.initialize(mute, late);
      await vi.advanceTimersByTimeAsync(2200);
      await started;
      expect(platform.sdk).toBeUndefined();
      expect(late).not.toHaveBeenCalled();
      finish();
      await vi.advanceTimersByTimeAsync(0);
      expect(late).toHaveBeenCalledOnce();
      expect(platform.sdk).toBeUndefined();
      expect(mute).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("accepts the SDK within the deadline and applies initial and changed mute", async () => {
    vi.useFakeTimers();
    const candidate = sdk();
    candidate.init = () => new Promise((resolve) => setTimeout(resolve, 1800));
    candidate.game.settings = { muteAudio: true };
    const listener = vi.fn();
    candidate.game.addSettingsChangeListener = listener;
    vi.stubGlobal("window", { CrazyGames: { SDK: candidate }, setTimeout });
    try {
      const platform = new Platform("basic");
      const late = vi.fn();
      const mute = vi.fn();
      const started = platform.initialize(mute, late);
      await vi.advanceTimersByTimeAsync(1800);
      await started;
      expect(platform.sdk).toBe(candidate);
      expect(late).not.toHaveBeenCalled();
      listener.mock.calls[0][0]({ muteAudio: false });
      expect(mute.mock.calls).toEqual([[true], [false]]);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it.each(["cancelled after start", "no fill"])(
    "keeps the reward unavailable on %s",
    async (reason) => {
      const platform = new Platform("full");
      platform.ads = true;
      platform.sdk = sdk((_, cb) => {
        if (reason === "cancelled after start") cb.adStarted();
        cb.adError();
        cb.adFinished();
      });
      const mute = vi.fn();
      expect(await platform.request("rewarded", mute)).toBe(false);
      expect(mute.mock.calls).toEqual(
        reason === "cancelled after start" ? [[true], [false]] : [],
      );
    },
  );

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
