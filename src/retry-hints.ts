import type { Level } from "./levels";
import type { FailureCause } from "./simulation";

const advice: Partial<Record<FailureCause, string>> = {
  glass: "Ease off Run before crossing glass. On a keyboard, hold C to sneak.",
  crack: "Wait for the cracks to dim before crossing.",
  lava: "Wait for the lava’s bright pulse to dim, then cross.",
  bridge: "Cross when the bridge is solid and glowing steadily.",
  gear: "Wait for the gear’s bright danger phase to end.",
  barrier: "Cross the barrier while its tile is dim.",
  vanish: "Wait for the platform to rise before stepping on it.",
  boulder: "Let the boulder pass, then cross while the tile is dim.",
};

export class RetryHints {
  private attempts = new Map<string, Map<FailureCause, number>>();

  record(level: Level, cause: FailureCause | null) {
    const chamber = `${level.mode}:${level.n}:${level.seed}`;
    if (!cause) {
      this.attempts.delete(chamber);
      return;
    }
    const failures =
      this.attempts.get(chamber) ?? new Map<FailureCause, number>();
    const count = (failures.get(cause) ?? 0) + 1;
    failures.set(cause, Math.min(2, count));
    this.attempts.set(chamber, failures);
    if (count >= 2)
      return (
        advice[cause] ??
        "Leave the giant’s search light and use a lit hiding alcove."
      );
  }
}
