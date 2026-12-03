import { describe, expect, it } from "vitest";
import { campaign, createLevel, dailySeed, type Mode } from "../src/levels";
import {
  campaignCompleted,
  grantCampaignReward,
  newSave,
  parseSave,
  SaveStore,
  saveKey,
} from "../src/save";
import { modes, resumeSession, saveBudget, type Session } from "../src/session";
import { idle, Simulation } from "../src/simulation";

const id = "fae124bf-6a11-4c68-a8a6-206535d98a40";

function snapshot(mode: Mode): Session {
  const level =
    mode === "story"
      ? campaign[4]
      : createLevel(1, mode, mode === "daily" ? dailySeed() : 3811);
  const sim = new Simulation(level);
  for (let i = 0; i < 42; i++)
    sim.update(1 / 60, { ...idle, z: -1, sneak: true });
  return {
    schema: 1,
    id,
    runId: id,
    mode,
    mission: level.n,
    seed: level.seed,
    activity: "campaign",
    total: { points: 0, time: 0, distance: 0 },
    state: sim.snapshot(),
  };
}

describe("independent versioned sessions", () => {
  it.each(modes)("round trips exact logical state in %s", (mode) => {
    const s = snapshot(mode);
    const fromDisk = parseSave(
      JSON.stringify({ ...newSave(), sessions: { [mode]: s }, lastMode: mode }),
    );
    const restored = resumeSession(fromDisk.sessions[mode]!);
    expect(restored?.snapshot()).toEqual(s.state);
    expect(restored?.outcome).toBeNull();
    expect(fromDisk.lastMode).toBe(mode);
    const next = restored?.snapshot();
    restored?.update(1 / 60, idle);
    expect(restored?.time).toBeGreaterThan(next!.time);
  });
  it("keeps all four attempts and global progression within the write budget", () => {
    const sessions = Object.fromEntries(
      modes.map((mode) => [mode, snapshot(mode)]),
    );
    const raw = JSON.stringify({
      ...newSave(),
      sessions,
      coins: 230,
      skin: 1,
      owned: [0, 1],
      lastMode: "rush",
      stars: { 1: 3 },
    });
    const saved = parseSave(raw);
    expect(Object.keys(saved.sessions)).toHaveLength(4);
    expect(saved).toMatchObject({
      coins: 230,
      skin: 1,
      owned: [0, 1],
      lastMode: "rush",
      stars: { 1: 3 },
    });
    expect(new TextEncoder().encode(raw).length).toBeLessThan(saveBudget);
  });
  it("rejects expired daily, corrupted location and injected terminal state without touching the wallet", () => {
    const daily = snapshot("daily");
    const story = snapshot("story");
    const malformed = { ...story, state: { ...story.state, outcome: "win" } };
    const corrupt = {
      ...story,
      state: { ...story.state, player: { x: 600, z: 7 } },
    };
    const saved = parseSave(
      JSON.stringify({
        ...newSave(),
        coins: 450,
        stars: { 1: 2 },
        sessions: { story: malformed, daily: { ...daily, seed: 20200101 } },
      }),
    );
    expect(saved).toMatchObject({ coins: 450, stars: { 1: 2 } });
    expect(resumeSession(saved.sessions.story!)).toBeUndefined();
    expect(resumeSession(saved.sessions.daily!)).toBeUndefined();
    expect(resumeSession(corrupt)).toBeUndefined();
  });
  it("rejects stale standalone writes from a second live tab", () => {
    const data = new Map<string, string>();
    const store = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    };
    const first = new SaveStore(store),
      late = new SaveStore(store);
    first.change((save) => {
      save.coins = 15;
    });
    late.change((save) => {
      save.coins = 500;
    });
    expect(parseSave(store.getItem(saveKey)).coins).toBe(15);
  });
  it("grants only one campaign entitlement to fully eligible legacy saves", () => {
    const legacy = parseSave(
      JSON.stringify({
        version: 1,
        coins: 90,
        stars: Object.fromEntries(campaign.map((l) => [l.n, 2])),
      }),
    );
    expect(campaignCompleted(legacy)).toBe(true);
    expect(grantCampaignReward(legacy)).toBe(500);
    expect(legacy.coins).toBe(590);
    const roundTrip = parseSave(JSON.stringify(legacy));
    expect(grantCampaignReward(roundTrip)).toBe(0);
    expect(roundTrip.medals).toContain("Legendary Explorer");
    expect(roundTrip.coins).toBe(590);
    const malformed = parseSave('{"version":1,"stars":{"100":3}}');
    expect(grantCampaignReward(malformed)).toBe(0);
  });
});
