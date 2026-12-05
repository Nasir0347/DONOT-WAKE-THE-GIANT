import { distance, key, type Point } from "./levels";
import type { Save } from "./save";
import type { Simulation } from "./simulation";

export const tutorialStages = [
  "move",
  "crystals",
  "quiet",
  "portal",
  "complete",
  "skipped",
] as const;
export type TutorialStage = (typeof tutorialStages)[number];
export type TutorialStep = Exclude<TutorialStage, "complete" | "skipped">;

export function firstTutorial(
  save: Save,
  sim: Simulation,
): TutorialStep | undefined {
  if (
    save.tutorial === "complete" ||
    save.tutorial === "skipped" ||
    save.intro ||
    Object.keys(save.stars).length ||
    Object.keys(save.daily).length ||
    save.endless.points ||
    save.rush > 1
  )
    return;
  if (sim.level.mode !== "story" || sim.level.n !== 1) return;
  return save.tutorial ?? "move";
}

export function tutorialProgress(
  step: TutorialStep,
  sim: Simulation,
  distanceAtStart: number,
): TutorialStep {
  if (step === "move" && sim.distance - distanceAtStart < 0.62) return "move";
  if (sim.portal) return "portal";
  if (step === "portal" || (step === "quiet" && !sim.collected))
    return "crystals";
  if (sim.collected > 0) return "quiet";
  if (step === "move") return "crystals";
  return step;
}

export function tutorialCrystal(sim: Simulation): Point | undefined {
  return sim.level.treasures
    .filter((point) => sim.remaining.has(key(point)))
    .sort((a, b) => distance(a, sim.player) - distance(b, sim.player))
    .find(
      (point) =>
        sim.canWalkSegment(point, sim.player) ||
        sim.route(sim.player, point, (to, from) => sim.canWalkSegment(to, from))
          .length > 0,
    );
}
