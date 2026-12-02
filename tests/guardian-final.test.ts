import * as T from "three";
import { describe, expect, it } from "vitest";
import { campaign, createLevel, type Mode } from "../src/levels";
import { catchDuration, idle, Simulation } from "../src/simulation";
import {
  GuardianEffects,
  catchPose,
  makeBeam,
  searchPower,
} from "../src/guardian-visual";
import { newSave, parseSave } from "../src/save";
import { Audio } from "../src/audio";

function fixture(mode: Mode = "story") {
  const level = mode === "story" ? campaign[0] : createLevel(1, mode, 13);
  const sim = new Simulation({
    ...level,
    spawn: { x: 0, z: 0.42 },
    guardians: [{ x: 0, z: 0 }],
    boxes: [],
    walls: [],
    hides: [],
    tiles: [],
  });
  sim.guardians[0].state = "Chasing";
  return sim;
}

describe("guardian interaction", () => {
  it.each(["story", "daily", "endless", "rush"] as const)(
    "attaches one catch timeline in %s",
    (mode) => {
      const sim = fixture(mode);
      const g = sim.guardians[0];
      expect(sim.tryCatch(g)).toBe(true);
      expect(sim.tryCatch(g)).toBe(false);
      expect(sim.catching?.at).toEqual(sim.player);
      expect(sim.events.map((e) => e.type)).toEqual(["catch"]);
      sim.update(0.33, { ...idle, x: 1, jump: true, interact: true });
      expect(sim.player).toEqual({ x: 0, z: 0.42 });
      expect(sim.catching?.age).toBeCloseTo(0.33);
      sim.update(1, idle);
      sim.update(1, idle);
      expect(sim.catching?.age).toBe(catchDuration);
      expect(sim.events.map((e) => e.type)).toEqual(["catch", "fail"]);
      expect(new Simulation(sim.level).catching).toBeUndefined();
    },
  );
  it("rejects distance, a hidden player, resting guardians and a clipped wall or crate corner", () => {
    const sim = fixture();
    const g = sim.guardians[0];
    sim.hidden = true;
    expect(sim.tryCatch(g)).toBe(false);
    sim.hidden = false;
    sim.player.z = 0.7;
    expect(sim.tryCatch(g)).toBe(false);
    sim.player.z = 0.42;
    g.state = "Sleeping";
    expect(sim.tryCatch(g)).toBe(false);
    const corner = new Simulation({ ...sim.level, walls: [{ x: 0, z: 0 }] });
    const guard = corner.guardians[0];
    guard.state = "Chasing";
    guard.pos = { x: -0.6, z: 0.4 };
    corner.player = { x: -0.42, z: 0.57 };
    expect(corner.sight(guard.pos, corner.player)).toBe(false);
    expect(corner.tryCatch(guard)).toBe(false);
    const crate = new Simulation({ ...sim.level, boxes: [{ x: 0, z: 0 }] });
    const chaser = crate.guardians[0];
    chaser.state = "Chasing";
    chaser.pos = { x: -0.48, z: 0.26 };
    crate.player = { x: -0.29, z: 0.44 };
    expect(crate.tryCatch(chaser)).toBe(false);
  });
  it("uses a visual sweep without changing detection and clips beam rays at wall faces", () => {
    const sim = new Simulation({ ...fixture().level, walls: [{ x: 0, z: 1 }] });
    const g = sim.guardians[0];
    g.facing = 0;
    g.state = "Investigating";
    expect(sim.torchAim(g)).toBe(0);
    expect(searchPower(g.state)).toBeGreaterThan(0);
    g.state = "Searching";
    g.age = 0.4;
    expect(sim.torchAim(g)).not.toBe(g.facing);
    expect(g.facing).toBe(0);
    expect(searchPower("Sleeping")).toBe(0);
    expect(searchPower("Returning to sleep")).toBe(0);
    expect(sim.torchRay(0, 0, 0, 3.8)).toBeCloseTo(0.5);
    expect(sim.canSee(g, { x: 0, z: 2 })).toBe(false);
    const beam = makeBeam();
    new GuardianEffects().drawBeam(
      beam,
      sim,
      new T.Vector3(0, 1, 0),
      0,
      1,
      3.8,
      true,
    );
    expect(beam.visible).toBe(true);
    const positions = beam.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++)
      expect(positions.getZ(i)).toBeLessThan(0.51);
    const strength = Array.from(beam.geometry.getAttribute("strength").array);
    expect(Math.max(...strength)).toBeGreaterThan(0.7);
    expect(strength[1]).toBe(0);
  });
  it("places a grip on a reachable point and keeps the hand contact and lift continuous", () => {
    const root = new T.Group(),
      arm = new T.Group(),
      elbow = new T.Group(),
      palm = new T.Group(),
      grip = new T.Group();
    root.add(arm);
    arm.add(elbow);
    elbow.add(palm);
    palm.add(grip);
    elbow.position.set(0.39, -0.73, 0.12);
    palm.position.set(0, -0.28, 0.86);
    grip.position.set(0, -0.12, 0.37);
    root.scale.setScalar(1.12);
    root.rotation.y = 0.27;
    root.position.set(-1, 1.4, -4);
    const point = new T.Vector3(-0.42, 0.56, -3.7);
    expect(new GuardianEffects().reach(arm, elbow, palm, grip, point, 1)).toBe(
      true,
    );
    expect(
      grip.getWorldPosition(new T.Vector3()).distanceTo(point),
    ).toBeLessThan(0.001);
    expect(catchPose(0, false).contact).toBe(false);
    expect(catchPose(0, false).bend).toBe(0);
    expect(catchPose(0.2, false).bend).toBeGreaterThan(0.1);
    expect(catchPose(0.4, false).lift).toBe(0);
    expect(catchPose(0.4, false).contact).toBe(true);
    expect(catchPose(0.74, false).lift).toBeCloseTo(1);
    expect(catchPose(catchDuration, true).lift).toBeLessThan(0.6);
    expect(catchPose(catchDuration, false).reaction).toBeCloseTo(1);
    expect(catchPose(0.37, false).grip).toBeLessThan(
      catchPose(0.5, false).grip,
    );
  });
});

describe("audio settings", () => {
  it("uses new defaults only when no valid stored preference exists", () => {
    expect(newSave().settings).toMatchObject({ music: 65, effects: 85 });
    expect(
      parseSave('{"version":1,"settings":{"mute":true,"music":0,"effects":24}}')
        .settings,
    ).toMatchObject({ mute: true, music: 0, effects: 24 });
  });
  it("silences the post-compressor master when the SDK mutes audio", () => {
    const audio = new Audio(newSave().settings);
    let target = -1;
    const node = {
      gain: {
        setTargetAtTime(value: number) {
          target = value;
        },
      },
    };
    audio.ctx = { currentTime: 0 } as AudioContext;
    audio.master = node as unknown as GainNode;
    audio.music = { gain: { setTargetAtTime() {} } } as unknown as GainNode;
    audio.effects = audio.music;
    audio.apply();
    expect(target).toBe(0.8);
    audio.platformMute = true;
    audio.apply();
    expect(target).toBe(0);
    audio.platformMute = false;
    audio.background = true;
    audio.apply();
    expect(target).toBe(0);
  });
});
