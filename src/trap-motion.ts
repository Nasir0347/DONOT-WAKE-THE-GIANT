import { hazardCycle, hazardState, type Tile } from "./levels";

function settle(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// The marked square is the collision footprint. Components inside it communicate
// each phase while the simulation continues to own contact and jump clearance.
export function trapMotion(tile: Tile, time: number) {
  const phase = hazardState(tile, time);
  const cycle = hazardCycle(tile, time);
  const active = phase === "active";
  const warning = phase === "warning" ? settle((cycle - 1.8) / 0.7) : 0;
  const recovery = phase === "recovery" ? 1 - settle(cycle / 0.36) : 0;
  const travel = active ? settle((cycle - 2.5) / 1.5) : 0;
  return {
    phase,
    active,
    warning,
    recovery,
    // A full turn ends at the parked orientation on each cycle.
    gearAngle: 2 * Math.PI * travel,
    // The rock rolls from one stop to the other and back, with eased reversals.
    roll: active ? (1 - Math.cos(2 * Math.PI * travel)) / 2 : 0,
  };
}
