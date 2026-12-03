import {
  campaign,
  createLevel,
  dailySeed,
  inBounds,
  key,
  X,
  Z,
  type Level,
  type Mode,
} from "./levels";
import { Simulation, stateRules } from "./simulation";

export const modes = [
  "story",
  "endless",
  "daily",
  "rush",
] as const satisfies readonly Mode[];
export const saveBudget = 64 * 1024;
export const snapshotInterval = 5;
export type Activity = "campaign" | "random" | "replay" | "mastery";
export type RunTotals = { points: number; time: number; distance: number };
type State = ReturnType<Simulation["snapshot"]>;
export type Session = {
  schema: 1;
  id: string;
  runId: string;
  mode: Mode;
  mission: number;
  seed: number;
  activity: Activity;
  total: RunTotals;
  state: State;
};
export const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const bounded = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= min &&
  value <= max;
const integer = (value: unknown, min: number, max: number): value is number =>
  bounded(value, min, max) && Number.isInteger(value);
const vector = (value: unknown, x: number, z: number) => {
  const p = object(value);
  return bounded(p.x, -x, x) && bounded(p.z, -z, z);
};
function ids(value: unknown, legal: Set<string>) {
  return (
    Array.isArray(value) &&
    value.length <= legal.size &&
    new Set(value).size === value.length &&
    value.every((id) => legal.has(id))
  );
}
const maxTime = 86400;
const fields = {
  time: maxTime,
  distance: 1e6,
  height: 4,
  noise: 100,
  peak: 100,
  quiet: maxTime,
  collisions: 1e6,
  alerts: 1e6,
  chases: 1e6,
  hazardContacts: 1e6,
  hidesEntered: 1e6,
  decoys: 10,
  stepAge: 20,
};
function validateState(raw: unknown, level: Level): raw is State {
  const s = object(raw);
  const attributes = new Set([
    ...Object.keys(fields),
    "vertical",
    "heading",
    "impactCooldown",
    "hidden",
    "enteringExit",
    "close",
    "hideUsed",
    "player",
    "velocity",
    "lastGlass",
    "remaining",
    "bonusRemaining",
    "broken",
    "boxes",
    "guardians",
    "echoes",
    "awards",
    "contacts",
    "trapCues",
  ]);
  if (
    Object.keys(s).length !== attributes.size ||
    Object.keys(s).some((key) => !attributes.has(key))
  )
    return false;
  if (
    Object.entries(fields).some(([field, max]) => !bounded(s[field], 0, max)) ||
    !bounded(s.vertical, -20, 20) ||
    !bounded(s.impactCooldown, -maxTime, 2) ||
    !bounded(s.heading, -Math.PI, Math.PI) ||
    !bounded(s.quiet, 0, s.time as number) ||
    !bounded(s.noise, 0, s.peak as number) ||
    !integer(s.decoys, 0, level.decoys) ||
    !["hidden", "enteringExit", "close", "hideUsed"].every(
      (field) => typeof s[field] === "boolean",
    ) ||
    !vector(s.player, X + 0.5, Z + 0.5) ||
    !vector(s.velocity, 20, 20) ||
    (s.lastGlass !== null && !bounded(s.lastGlass, 0, s.time as number))
  )
    return false;
  if (
    !ids(s.remaining, new Set(level.treasures.map(key))) ||
    !ids(s.bonusRemaining, new Set(level.fork.bonus.map(key))) ||
    !ids(s.broken, new Set(level.tiles.map(key)))
  )
    return false;
  if (
    !Array.isArray(s.boxes) ||
    s.boxes.length !== level.boxes.length ||
    !s.boxes.every(
      (p) =>
        vector(p, X, Z) &&
        Number.isInteger(p.x) &&
        Number.isInteger(p.z) &&
        inBounds(p) &&
        !level.walls.some((w) => key(w) === key(p)),
    ) ||
    new Set(s.boxes.map(key)).size !== s.boxes.length
  )
    return false;
  if (
    !Array.isArray(s.guardians) ||
    s.guardians.length !== level.guardians.length ||
    !s.guardians.every(
      (g, i) =>
        g &&
        Object.hasOwn(stateRules, g.state) &&
        vector(g.home, X, Z) &&
        key(g.home) === key(level.guardians[i]) &&
        [g.pos, g.echo, g.lastSeen].every((p) => vector(p, X + 0.5, Z + 0.5)) &&
        bounded(g.facing, -Math.PI, Math.PI) &&
        bounded(g.heard, 0, 120) &&
        [g.age, g.lost, g.step, g.cueUntil].every((v) =>
          bounded(v, 0, maxTime + 10),
        ) &&
        bounded(g.repath, -maxTime, 2) &&
        typeof g.target === "string" &&
        g.target.length < 16 &&
        Array.isArray(g.route) &&
        g.route.length <= 160 &&
        g.route.every((p: unknown) => vector(p, X, Z)),
    )
  )
    return false;
  return (
    Array.isArray(s.echoes) &&
    s.echoes.length <= 64 &&
    s.echoes.every(
      (e) =>
        e &&
        vector(e.point, X + 0.5, Z + 0.5) &&
        bounded(e.at, 0, maxTime + 10) &&
        bounded(e.power, 0, 100),
    ) &&
    Array.isArray(s.awards) &&
    s.awards.length <= 24 &&
    s.awards.every((a) => typeof a === "string" && a.length <= 48) &&
    Array.isArray(s.contacts) &&
    s.contacts.length <= 16 &&
    s.contacts.every((c) => typeof c === "string" && c.length <= 32) &&
    Array.isArray(s.trapCues) &&
    s.trapCues.length <= level.tiles.length &&
    s.trapCues.every(
      (e) =>
        Array.isArray(e) &&
        e.length === 2 &&
        level.tiles.some((t) => key(t) === e[0]) &&
        integer(e[1], -10, maxTime),
    )
  );
}

export function readSession(value: unknown, mode: Mode): Session | undefined {
  const s = object(value),
    total = object(s.total);
  if (
    s.schema !== 1 ||
    s.mode !== mode ||
    typeof s.id !== "string" ||
    !/^[a-f0-9-]{36}$/.test(s.id) ||
    typeof s.runId !== "string" ||
    !/^[a-f0-9-]{36}$/.test(s.runId) ||
    !integer(s.mission, 1, mode === "story" ? 100 : 9999) ||
    !integer(s.seed, 0, 0xffffffff) ||
    !["campaign", "random", "replay", "mastery"].includes(
      s.activity as string,
    ) ||
    (mode !== "story" && s.activity !== "campaign") ||
    (mode === "daily" && s.mission !== 1) ||
    !bounded(total.points, 0, 1e8) ||
    !bounded(total.time, 0, 1e8) ||
    !bounded(total.distance, 0, 1e8) ||
    JSON.stringify(s.state ?? {}).length > 12000
  )
    return;
  return s as unknown as Session;
}

export function resumeSession(session: Session) {
  if (session.mode === "daily" && session.seed !== dailySeed()) return;
  const level =
    session.mode === "story"
      ? campaign[session.mission - 1]
      : createLevel(session.mission, session.mode, session.seed);
  if (!validateState(session.state, level)) return;
  const sim = new Simulation(level);
  sim.restore(structuredClone(session.state));
  if (sim.blocked(sim.player.x, sim.player.z) && !sim.hidden) return;
  return sim;
}
