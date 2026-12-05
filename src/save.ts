import { tutorialStages, type TutorialStage } from "./tutorial";
import type { Quality } from "./scene";
import { themes, type Level, type Mode } from "./levels";
import { modes, readSession, saveBudget, type Session } from "./session";
export const saveKey = "dwg-save";
export const skins = [
  { name: "Glim", color: 0xffc13e, cost: 0 },
  { name: "Original Gold", color: 0xffaf50, cost: 70 },
  { name: "Emerald", color: 0x3ded93, cost: 90 },
  { name: "Sapphire", color: 0x4c8aff, cost: 110 },
  { name: "Ruby", color: 0xff466e, cost: 130 },
  { name: "Amethyst", color: 0xbc78ff, cost: 150 },
  { name: "Frost", color: 0x9decff, cost: 170 },
  { name: "Lava Core", color: 0xff652f, cost: 190 },
  { name: "Obsidian", color: 0x4b4b77, cost: 210 },
  { name: "Rainbow", color: 0xff8ad4, cost: 230 },
  { name: "Galaxy", color: 0x8877fc, cost: 250 },
  { name: "Neon Cyan", color: 0x33f5ff, cost: 270 },
  { name: "Neon Magenta", color: 0xff4be1, cost: 290 },
  { name: "Ancient Rune", color: 0xe3a875, cost: 310 },
  { name: "Crystal", color: 0xc8a8fc, cost: 330 },
  { name: "Clockwork", color: 0xca7d47, cost: 350 },
  { name: "Shadow", color: 0x67678e, cost: 370 },
  { name: "Sunlight", color: 0xffe169, cost: 390 },
  { name: "Moonlight", color: 0xb9cbff, cost: 410 },
  { name: "Toxic Green", color: 0xa1fa40, cost: 430 },
  { name: "Legendary Crown", color: 0xffedae, cost: 480 },
  { name: "Royal Glim", color: 0xffbd82, cost: 0, earned: "campaign" },
];
const worldMilestones = [
  "Temple Heart",
  "Cavern Explorer",
  "Frost Survivor",
  "Lava Escape",
  "Clockwork Clear",
  "Shadow Walker",
  "Sky Voyager",
  "Jungle Runner",
  "Echo Master",
  "Ancient King Defeated",
];
export const medalDetails: [string, string][] = [
  ["Perfect Sneak", "Escape with peak noise under 25%."],
  ["Close Call", "Hide from or narrowly escape a guardian."],
  ["Silent Collector", "Collect the last crystal below 25% peak noise."],
  ["Giant Escape", "Reach the portal during a pursuit."],
  ["Echo Trick", "Draw a guardian’s attention with an echo stone."],
  ["Legendary Run", "Earn at least three awards in one chamber."],
  ["First Escape", "Clear the first story chamber."],
  ["Five Chambers", "Clear five story chambers."],
  ...worldMilestones.map((name, i): [string, string] => [
    name,
    `Clear the final chamber of ${themes[i][0]}.`,
  ]),
  ["Triple Star", "Earn three stars in one story chamber."],
  ["Treasure Hunter", "Earn 30 story stars."],
  ["Silent Master", "Earn 100 story stars."],
  ["Flawless Campaign", "Earn all 300 story stars."],
  ["Endless Explorer", "Clear five chambers in the same Endless run."],
  ["Daily Escape", "Complete a Daily Chamber."],
  ["Rush Veteran", "Reach Giant Rush checkpoint five."],
  ["Legendary Explorer", "Complete all 100 Story missions."],
];
export const medals = medalDetails.map(([name]) => name);
export function achievementProgress(save: Save, name: string) {
  const earned = save.medals.includes(name);
  const show = (value: number, goal: number, unit: string) =>
    `${earned ? goal : Math.min(value, goal)} / ${goal} ${unit}`;
  const stars = Object.values(save.stars);
  const world = worldMilestones.indexOf(name);
  if (world >= 0)
    return show(
      Number(Boolean(save.stars[(world + 1) * 10])),
      1,
      "world finale",
    );
  switch (name) {
    case "First Escape":
      return show(Number(Boolean(save.stars[1])), 1, "chamber");
    case "Five Chambers":
      return show(stars.length, 5, "chambers");
    case "Triple Star":
      return show(Math.max(0, ...stars), 3, "stars in one chamber");
    case "Treasure Hunter":
      return show(
        stars.reduce((a, b) => a + b, 0),
        30,
        "story stars",
      );
    case "Silent Master":
      return show(
        stars.reduce((a, b) => a + b, 0),
        100,
        "story stars",
      );
    case "Flawless Campaign":
      return `${stars.reduce((a, b) => a + b, 0)} / 300 story stars`;
    case "Endless Explorer":
      return show(
        Math.max(0, (save.sessions.endless?.mission ?? 1) - 1),
        5,
        earned ? "chambers in one run" : "chambers in current run",
      );
    case "Daily Escape":
      return show(Object.keys(save.daily).length, 1, "daily clear");
    case "Rush Veteran":
      return show(save.rush, 5, "checkpoint");
    case "Legendary Explorer":
      return `${stars.length} / 100 Story missions`;
  }
}

export function milestones(save: Save, level: Level, stars: number) {
  const earned: string[] = [];
  if (level.mode === "story") {
    const count = Object.keys(save.stars).length;
    const total = Object.values(save.stars).reduce((a, b) => a + b, 0);
    if (count >= 1) earned.push("First Escape");
    if (count >= 5) earned.push("Five Chambers");
    for (let i = 0; i < worldMilestones.length; i++)
      if (save.stars[(i + 1) * 10]) earned.push(worldMilestones[i]);
    if (stars === 3) earned.push("Triple Star");
    if (total >= 30) earned.push("Treasure Hunter");
    if (total >= 100) earned.push("Silent Master");
    if (total === 300) earned.push("Flawless Campaign");
  }
  if (level.mode === "endless" && level.n >= 5) earned.push("Endless Explorer");
  if (level.mode === "daily") earned.push("Daily Escape");
  if (level.mode === "rush" && save.rush >= 5) earned.push("Rush Veteran");
  return earned.filter((name) => !save.medals.includes(name));
}
export type Settings = {
  mute: boolean;
  music: number;
  effects: number;
  quality: Quality;
  reduced: boolean;
  shake: boolean;
  left: boolean;
  stickSize: number;
  stickSensitivity: number;
  floatingStick: boolean;
};
type RecordScore = { points: number; time: number; distance: number };
type DailyStats = {
  attempts: number;
  completed: number;
  failed: number;
  seconds: number;
  attemptId: string;
  settled: boolean;
};
const dailyHistoryLimit = 180;

export type Save = {
  version: 1;
  updated: number;
  intro: boolean;
  tutorial?: TutorialStage;
  coins: number;
  stars: Record<number, number>;
  paid: Record<number, number>;
  owned: number[];
  skin: number;
  medals: string[];
  settings: Settings;
  daily: Record<string, number>;
  dailyStats: Record<string, DailyStats>;
  endless: RecordScore;
  rush: number;
  lastMode?: Mode;
  sessions: Partial<Record<Mode, Session>>;
  activeSeconds: Record<Mode, number>;
  replaySeconds: number;
  replayNext: number;
  randomLast: number;
  campaignReward: boolean;
  endlessRuns: number;
  endlessBestTime: number;
  endlessBestChamber: number;
};
const number = (x: unknown, max = 1e8) =>
  typeof x === "number" && Number.isFinite(x)
    ? Math.max(0, Math.min(max, Math.floor(x)))
    : 0;
const obj = (x: unknown): Record<string, unknown> =>
  x !== null && typeof x === "object" && !Array.isArray(x)
    ? (x as Record<string, unknown>)
    : {};
const defaultSettings: Settings = {
  mute: false,
  music: 65,
  effects: 85,
  quality: "auto",
  reduced: false,
  shake: true,
  left: false,
  stickSize: 100,
  stickSensitivity: 100,
  floatingStick: false,
};
export function newSave(): Save {
  return {
    version: 1,
    updated: 0,
    intro: false,
    coins: 0,
    stars: {},
    paid: {},
    owned: [0],
    skin: 0,
    medals: [],
    settings: { ...defaultSettings },
    daily: {},
    dailyStats: {},
    endless: { points: 0, time: 0, distance: 0 },
    rush: 1,
    sessions: {},
    activeSeconds: { story: 0, endless: 0, daily: 0, rush: 0 },
    replaySeconds: 0,
    replayNext: 0,
    randomLast: 0,
    campaignReward: false,
    endlessRuns: 0,
    endlessBestTime: 0,
    endlessBestChamber: 0,
  };
}
export function parseSave(raw: string | null): Save {
  const fresh = newSave();
  if (!raw) return fresh;
  let d;
  try {
    d = obj(JSON.parse(raw));
  } catch {
    return fresh;
  }
  if (d.version === 0) d = { ...d, version: 1, coins: d.coins ?? d.currency };
  if (d.version !== 1) return fresh;
  const s = obj(d.settings),
    e = obj(d.endless);
  const owned = Array.isArray(d.owned)
    ? d.owned.filter(
        (i): i is number => Number.isInteger(i) && i >= 1 && i < skins.length,
      )
    : [];
  fresh.owned = [0, ...new Set(owned)];
  fresh.skin =
    typeof d.skin === "number" && fresh.owned.includes(d.skin) ? d.skin : 0;
  fresh.version = 1;
  fresh.updated = number(d.updated, Number.MAX_SAFE_INTEGER);
  fresh.coins = number(d.coins);
  fresh.intro = d.intro === true;
  fresh.tutorial = tutorialStages.find((stage) => stage === d.tutorial);
  for (let i = 1; i <= 100; i++) {
    const stars = number(obj(d.stars)[i], 3);
    if (stars) {
      fresh.stars[i] = stars;
      fresh.paid[i] = number(obj(d.paid)[i], 200);
    }
  }
  for (const [day, points] of Object.entries(obj(d.daily))
    .filter(([day]) => /^\d{8}$/.test(day))
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, dailyHistoryLimit))
    fresh.daily[day] = number(points);
  for (const [day, rawStats] of Object.entries(obj(d.dailyStats))
    .filter(([day]) => /^\d{8}$/.test(day))
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, dailyHistoryLimit)) {
    const stats = obj(rawStats);
    const attempts = number(stats.attempts);
    const completed = number(stats.completed, attempts);
    fresh.dailyStats[day] = {
      attempts,
      completed,
      failed: number(stats.failed, attempts - completed),
      seconds:
        typeof stats.seconds === "number" && Number.isFinite(stats.seconds)
          ? Math.max(0, Math.min(stats.seconds, 1e8))
          : 0,
      attemptId:
        typeof stats.attemptId === "string" ? stats.attemptId.slice(0, 64) : "",
      settled: stats.settled === true,
    };
  }
  fresh.medals = Array.isArray(d.medals)
    ? medals.filter((m) => (d.medals as unknown[]).includes(m))
    : [];
  fresh.endless = {
    points: number(e.points),
    time: number(e.time),
    distance: number(e.distance),
  };
  fresh.rush = Math.max(1, number(d.rush, 9999));
  for (const mode of modes) {
    const session = readSession(obj(d.sessions)[mode], mode);
    if (session) fresh.sessions[mode] = session;
    const value = obj(d.activeSeconds)[mode];
    fresh.activeSeconds[mode] =
      typeof value === "number" && Number.isFinite(value)
        ? Math.min(1e8, Math.max(0, value))
        : 0;
  }
  fresh.lastMode = modes.find((mode) => mode === d.lastMode);
  fresh.campaignReward = d.campaignReward === true && campaignCompleted(fresh);
  fresh.replayNext = campaignCompleted(fresh) ? number(d.replayNext, 100) : 0;
  fresh.randomLast = campaignCompleted(fresh) ? number(d.randomLast, 100) : 0;
  fresh.replaySeconds =
    typeof d.replaySeconds === "number" && Number.isFinite(d.replaySeconds)
      ? Math.max(0, Math.min(1e8, d.replaySeconds))
      : 0;
  fresh.endlessRuns = number(d.endlessRuns);
  fresh.endlessBestTime = number(d.endlessBestTime);
  fresh.endlessBestChamber = number(d.endlessBestChamber, 9999);
  fresh.settings = {
    mute: s.mute === true,
    music:
      typeof s.music === "number"
        ? number(s.music, 100)
        : defaultSettings.music,
    effects:
      typeof s.effects === "number"
        ? number(s.effects, 100)
        : defaultSettings.effects,
    quality:
      s.quality === "low" || s.quality === "medium" || s.quality === "high"
        ? s.quality
        : "auto",
    reduced: s.reduced === true,
    shake: s.shake !== false,
    left: s.left === true,
    stickSize: joystickPreference(s.stickSize, 80, 120),
    stickSensitivity: joystickPreference(s.stickSensitivity, 60, 150),
    floatingStick: s.floatingStick === true,
  };
  return fresh;
}
export function joystickPreference(value: unknown, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.round(value)))
    : 100;
}
export type StoragePort = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};
export class SaveStore {
  value: Save;
  cloud?: StoragePort;
  private cloudSnapshot: string | null = null;
  private standaloneSnapshot: string | null = null;
  private cloudSuspended = false;
  private pending = false;
  constructor(
    private local?: StoragePort,
    private onCloudProblem: () => void = () => {},
    private onPendingChange: (pending: boolean) => void = () => {},
  ) {
    try {
      this.standaloneSnapshot = local?.getItem(saveKey) ?? null;
      this.value = parseSave(this.standaloneSnapshot);
    } catch {
      this.value = newSave();
    }
  }
  connect(cloud?: StoragePort) {
    if (!cloud) return;
    try {
      const raw = cloud.getItem(saveKey);
      this.cloud = cloud;
      this.cloudSnapshot = raw;
      if (raw !== null) {
        const stored = obj(JSON.parse(raw));
        if (stored.version !== 0 && stored.version !== 1) {
          throw Error("Unrecognized CrazyGames save format");
        }
        this.value = parseSave(raw);
      } else if (JSON.stringify(this.value) !== JSON.stringify(newSave())) {
        this.flush();
      }
    } catch {
      this.cloud = undefined;
      this.onCloudProblem();
    }
  }
  suspendCloud() {
    this.cloudSuspended = true;
  }

  get canRetryCloud() {
    return this.pending && Boolean(this.cloud) && !this.cloudSuspended;
  }

  retryPendingCloud() {
    if (!this.canRetryCloud) return false;
    this.flush();
    return !this.pending;
  }

  private setPending(pending: boolean) {
    if (this.pending === pending) return;
    this.pending = pending;
    this.onPendingChange(pending);
  }

  flush() {
    if (this.cloudSuspended || (!this.cloud && !this.local)) {
      this.setPending(true);
      return;
    }
    const raw = JSON.stringify(this.value);
    if (new TextEncoder().encode(raw).length > saveBudget) {
      this.setPending(true);
      this.onCloudProblem();
      return;
    }
    try {
      if (this.cloud) {
        if (this.cloud.getItem(saveKey) !== this.cloudSnapshot) {
          this.suspendCloud();
          this.setPending(true);
          this.onCloudProblem();
          return;
        }
        this.cloud.setItem(saveKey, raw);
        this.cloudSnapshot = raw;
      } else if (this.local) {
        if (this.local.getItem(saveKey) !== this.standaloneSnapshot) {
          this.cloudSuspended = true;
          this.setPending(true);
          this.onCloudProblem();
          return;
        }
        this.local.setItem(saveKey, raw);
        this.standaloneSnapshot = raw;
      }
      this.setPending(false);
    } catch {
      this.setPending(true);
      this.onCloudProblem();
    }
  }
  change(fn: (save: Save) => void) {
    fn(this.value);
    this.value.updated = Math.max(Date.now(), this.value.updated + 1);
    this.flush();
  }
  purchase(index: number) {
    const skin = skins[index];
    if (!skin || ("earned" in skin && !this.value.owned.includes(index)))
      return false;
    if (!this.value.owned.includes(index) && this.value.coins < skin.cost)
      return false;
    this.change((s) => {
      if (!s.owned.includes(index)) {
        s.coins -= skin.cost;
        s.owned.push(index);
      }
      s.skin = index;
    });
    return true;
  }
  story(n: number, stars: number, currency: number) {
    let gained = 0;
    this.change((s) => {
      gained = applyStoryReward(s, n, stars, currency);
    });
    return gained;
  }
}
export function trackDailyAttempt(
  save: Save,
  seed: number,
  id: string,
  seconds: number,
) {
  const stats = (save.dailyStats[seed] ??= {
    attempts: 0,
    completed: 0,
    failed: 0,
    seconds: 0,
    attemptId: "",
    settled: false,
  });
  const oldest = Object.keys(save.dailyStats).slice(0, -dailyHistoryLimit);
  for (const day of oldest) delete save.dailyStats[day];
  if (stats.attemptId !== id) {
    stats.attempts++;
    stats.attemptId = id;
    stats.settled = false;
  }
  if (!stats.settled) stats.seconds += seconds;
  return stats;
}

export type DailySettlement =
  | "first"
  | "zero"
  | "claimed"
  | "failed"
  | "duplicate";

export function settleDailyAttempt(
  save: Save,
  seed: number,
  id: string,
  won: boolean,
  points: number,
  coins: number,
): DailySettlement {
  const stats = trackDailyAttempt(save, seed, id, 0);
  if (stats.settled) return "duplicate";
  stats.settled = true;
  if (!won) {
    stats.failed++;
    return "failed";
  }
  stats.completed++;
  const firstClear = save.daily[seed] === undefined;
  if (firstClear) save.coins += coins;
  save.daily[seed] = Math.max(points, save.daily[seed] ?? 0);
  return firstClear ? (coins > 0 ? "first" : "zero") : "claimed";
}

export function applyStoryReward(
  save: Save,
  n: number,
  stars: number,
  currency: number,
) {
  const gained = Math.max(0, currency - (save.paid[n] ?? 0));
  save.stars[n] = Math.max(stars, save.stars[n] ?? 0);
  save.paid[n] = Math.max(currency, save.paid[n] ?? 0);
  save.coins += gained;
  return gained;
}
export function unlocked(save: Save) {
  let n = 1;
  while (n < 100 && save.stars[n]) n++;
  return n;
}

export function campaignCompleted(save: Save) {
  return Array.from({ length: 100 }, (_, i) => i + 1).every((n) =>
    Boolean(save.stars[n]),
  );
}

export function grantCampaignReward(save: Save) {
  if (save.campaignReward || !campaignCompleted(save)) return 0;
  save.campaignReward = true;
  save.coins += 500;
  const crown = skins.length - 1;
  if (!save.owned.includes(crown)) save.owned.push(crown);
  if (!save.medals.includes("Legendary Explorer"))
    save.medals.push("Legendary Explorer");
  return 500;
}
