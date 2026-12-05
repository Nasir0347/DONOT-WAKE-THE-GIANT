import {
  campaign,
  createLevel,
  isDanger,
  key,
  quietRouteBlock,
  type Hazard,
  type Level,
  type Point,
  type Mode,
} from "./levels";
import { idle, Simulation } from "./simulation";
import type { Screen } from "./ui";
import type { GameScene } from "./scene";

type Hooks = {
  load: (level: Level) => void;
  current: () => Simulation;
  show: (screen: Screen) => void;
  scene: GameScene;
};

function guideThroughChamber(sim: Simulation) {
  const level = sim.level;
  const router = new Simulation({
    ...level,
    walls: [
      ...level.walls,
      ...level.tiles.filter((tile) => quietRouteBlock(tile.kind)),
    ],
  });
  for (const target of [
    ...level.treasures,
    level.exit,
    { x: level.exit.x, z: level.exit.z - 1 },
  ]) {
    for (const point of router.route(sim.player, target, (p, from) =>
      sim.canWalkSegment(p, from),
    )) {
      for (let frame = 0; frame < 110 && !sim.outcome; frame++) {
        const x = point.x - sim.player.x,
          z = point.z - sim.player.z;
        const distance = Math.hypot(x, z);
        if (distance < 0.06) break;
        const scale = Math.max(0.29, distance);
        sim.update(1 / 60, {
          ...idle,
          x: x / scale,
          z: z / scale,
          sneak: true,
        });
      }
    }
  }
  if (sim.outcome !== "win")
    throw Error("The review route did not reach the exit.");
}

export function installVisualReview(hooks: Hooks) {
  Object.assign(window, {
    giantEnvironmentReview(
      kind: Hazard,
      phase: number,
      load = true,
      closeup = true,
    ) {
      if (load) {
        const level = campaign.find((mission) =>
          mission.tiles.some((tile) => tile.kind === kind),
        );
        if (!level) throw Error("Unknown environment tile " + kind);
        hooks.load(level);
      }
      const sim = hooks.current();
      const tile = sim.level.tiles.find((candidate) => candidate.kind === kind);
      if (!tile) throw Error("The review tile is absent from this chamber.");
      sim.time = 8 + phase - tile.phase;
      const { scene } = hooks;
      if (!closeup) return { mission: sim.level.n, x: tile.x, z: tile.z };
      scene.paint(sim, 1 / 60, true);
      scene.camera.position.set(tile.x + 1.8, 3.05, tile.z + 3.3);
      scene.camera.lookAt(tile.x, 0.18, tile.z);
      scene.renderer.render(scene.scene, scene.camera);
      return {
        mission: sim.level.n,
        x: tile.x,
        z: tile.z,
        png: scene.renderer.domElement.toDataURL(),
      };
    },
    giantReviewRoute(target?: Point) {
      const sim = hooks.current();
      const level = sim.level;
      if (!target)
        return [
          ...level.treasures.filter((p) => sim.remaining.has(key(p))),
          level.exit,
          { x: level.exit.x, z: level.exit.z - 1 },
        ];
      const router = new Simulation({
        ...level,
        walls: [
          ...level.walls,
          ...level.tiles.filter((tile) => quietRouteBlock(tile.kind)),
        ],
      });
      return router.route(sim.player, target, (p, from) =>
        sim.canWalkSegment(p, from),
      );
    },
    giantCoverFrame(concept: "a" | "b" | "c") {
      hooks.load(campaign[0]);
      const { scene } = hooks;
      const sim = hooks.current();
      const giant = sim.guardians[0];
      let camera: [number, number, number];
      let focus: [number, number, number];
      if (concept === "a") {
        giant.pos = { x: -1.05, z: -0.65 };
        sim.player = { x: 0.34, z: 2.28 };
        camera = [1.8, 3.1, 6.8];
        focus = [-0.32, 1.28, 0.4];
      } else if (concept === "b") {
        sim.player = { x: giant.pos.x + 0.25, z: giant.pos.z + 0.37 };
        sim.transition(giant, "Chasing");
        if (!sim.tryCatch(giant)) throw Error("Cover catch could not start");
        for (let frame = 0; frame < 43; frame++) {
          sim.update(1 / 60, idle);
          scene.paint(sim, 1 / 60, true);
        }
        camera = [1.95, 3.6, 2.3];
        focus = [-0.42, 1.44, -3.65];
      } else {
        giant.pos = { x: 1.65, z: -3.45 };
        giant.echo = { x: 3.8, z: -2.05 };
        giant.facing = Math.atan2(
          giant.echo.x - giant.pos.x,
          giant.echo.z - giant.pos.z,
        );
        sim.transition(giant, "Searching");
        sim.player = { x: 4.08, z: -2.27 };
        sim.portal = true;
        sim.remaining.clear();
        sim.collected = sim.level.treasures.length;
        camera = [6.6, 3.55, 3.5];
        focus = [2.92, 1.32, -2.9];
      }
      scene.paint(sim, 0.05, true);
      scene.camera.position.set(...camera);
      scene.camera.lookAt(...focus);
      scene.renderer.render(scene.scene, scene.camera);
      return scene.renderer.domElement.toDataURL("image/png");
    },
    giantOcclusionReview(options: {
      subject: string;
      enabled: boolean;
      world?: number;
      mode?: Mode;
      low?: boolean;
    }) {
      const {
        subject,
        enabled,
        world = 0,
        mode = "story",
        low = false,
      } = options;
      const level =
        mode === "story"
          ? campaign[world * 10 + 4]
          : createLevel(
              mode === "daily" ? 1 : world + 1,
              mode,
              mode === "daily" ? 20261210 + world : 4201,
            );
      hooks.load(level);
      const { scene } = hooks;
      const sim = hooks.current();
      scene.occlusionEnabled = enabled;
      if (low) scene.setQuality("low");
      let point = level.spawn;
      if (subject === "blue") point = level.treasures[0];
      if (subject === "gold") point = level.fork.bonus[0];
      if (subject === "exit") {
        point = level.exit;
        sim.portal = true;
      }
      sim.player =
        subject === "exit"
          ? { x: point.x, z: point.z + 0.67 }
          : { x: point.x - 0.3, z: point.z - 0.24 };
      if (subject === "normal")
        sim.guardians[0].pos = { x: point.x - 4, z: point.z - 4 };
      else sim.guardians[0].pos = { x: point.x + 0.25, z: point.z + 1.23 };
      if (sim.guardians[1])
        sim.guardians[1].pos = { x: point.x + 0.12, z: point.z + 0.95 };
      if (subject === "pursuit") sim.transition(sim.guardians[0], "Chasing");
      for (let index = 0; index < 15; index++) scene.paint(sim, 1 / 60, true);
      return scene.occlusionStats();
    },
    giantOcclusionRestore() {
      const sim = hooks.current();
      for (const guardian of sim.guardians)
        guardian.pos = { x: sim.player.x - 5, z: sim.player.z - 4 };
      for (let index = 0; index < 24; index++)
        hooks.scene.paint(sim, 1 / 60, true);
      return hooks.scene.occlusionStats();
    },
    giantVisualReview(view: string) {
      if (/^mission-[1-9]\d{0,2}$/.test(view)) {
        const level = campaign[Number(view.slice(8)) - 1];
        if (level) hooks.load(level);
        return;
      }
      if (/^world-[0-9]$/.test(view)) {
        hooks.load(campaign[Number(view.at(-1)) * 10]);
        return;
      }
      switch (view) {
        case "training":
          hooks.load(campaign[4]);
          break;
        case "push":
          hooks.load(campaign[4]);
          Object.assign(hooks.current().player, { x: 2, z: 4 });
          break;
        case "tutorial":
          hooks.load(campaign[0]);
          break;
        case "bonus": {
          hooks.load(campaign[0]);
          const sim = hooks.current();
          sim.player = { ...sim.level.fork.bonus[0] };
          sim.update(1 / 60, idle);
          break;
        }
        case "ice": {
          hooks.load(campaign[20]);
          const sim = hooks.current();
          const ice = sim.level.tiles.find((tile) => tile.kind === "ice");
          if (!ice) throw Error("No ice tile in Frozen Sanctuary");
          sim.player = { x: ice.x, z: ice.z + 0.35 };
          break;
        }
        case "hide": {
          hooks.load(campaign[3]);
          const sim = hooks.current();
          Object.assign(sim.player, sim.level.hides[0]);
          break;
        }
        case "torch":
        case "torch-lane": {
          hooks.load(campaign[0]);
          const sim = hooks.current();
          const g = sim.guardians[0];
          if (view === "torch-lane") {
            g.pos = { x: -3.6, z: -0.75 };
            g.echo = { x: -3.95, z: 3.5 };
          } else g.echo = { x: 2, z: -1 };
          g.facing = Math.atan2(g.echo.x - g.pos.x, g.echo.z - g.pos.z);
          sim.transition(g, "Searching");
          break;
        }
        case "catch":
        case "catch-left":
        case "catch-airborne": {
          hooks.load(campaign[0]);
          const sim = hooks.current(),
            g = sim.guardians[0];
          sim.player = {
            x: g.pos.x + (view === "catch-left" ? -0.25 : 0.25),
            z: g.pos.z + 0.37,
          };
          if (view === "catch-airborne") sim.height = 0.38;
          sim.transition(g, "Chasing");
          if (!sim.tryCatch(g))
            throw Error("Fixture did not meet catch eligibility");
          break;
        }
        case "warning":
        case "chase": {
          hooks.load(campaign[3]);
          const sim = hooks.current(),
            guardian = sim.guardians[0];
          if (view === "chase") {
            const near = [
              { x: guardian.pos.x, z: guardian.pos.z + 2 },
              { x: guardian.pos.x + 2, z: guardian.pos.z },
              { x: guardian.pos.x - 2, z: guardian.pos.z },
            ].find(
              (point) => sim.open(point) && sim.sight(guardian.pos, point),
            );
            if (!near) throw Error("No open chase position");
            Object.assign(sim.player, near);
          }
          sim.sound(
            view === "chase"
              ? guardian.pos
              : { x: guardian.pos.x, z: guardian.pos.z + 1.7 },
            view === "chase" ? 100 : 42,
            13,
          );
          for (let step = 0; step < (view === "chase" ? 45 : 3); step++)
            sim.update(1 / 60, idle);
          break;
        }
        case "daily-clear":
        case "daily-fail": {
          const sim = hooks.current();
          if (sim.level.mode !== "daily")
            throw Error("Expected an active Daily Chamber");
          if (view === "daily-clear") guideThroughChamber(sim);
          else sim.fail("The guardian caught Glim.");
          break;
        }
        case "win":
        case "final": {
          hooks.load(campaign[view === "final" ? 99 : 0]);
          guideThroughChamber(hooks.current());
          break;
        }
        case "fail": {
          hooks.load(campaign[34]);
          const sim = hooks.current();
          const trap = sim.level.tiles.find((tile) => isDanger(tile.kind));
          if (!trap) throw Error("The failure chamber has no trap");
          Object.assign(sim.player, trap);
          sim.time = 7 - trap.phase;
          sim.update(1 / 60, idle);
          break;
        }
        case "endless":
          hooks.load(createLevel(3, "endless", 3201));
          hooks.current().fail("The guardian caught Glim.");
          break;
        case "home":
          hooks.show("home");
          break;
        default:
          throw Error("Unknown review state: " + view);
      }
    },
  });
}
