import type { TutorialStep } from "./tutorial";
import { bindings, movementLabels } from "./controls";
import {
  campaign,
  dailyCountdown,
  dailySeed,
  distance,
  hazardState,
  isDanger,
  surfaceHelp,
  themes,
  worldFeature,
  type Level,
  type Mode,
} from "./levels";
import {
  achievementProgress,
  campaignCompleted,
  medalDetails,
  skins,
  unlocked,
  type DailySettlement,
  type Save,
} from "./save";
import type { Activity } from "./session";
import { goldCrystalShards, type Simulation } from "./simulation";
const paths: Record<string, string> = {
  crown: '<path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z"/><path d="M7 16h10"/>',
  star: '<path d="m12 2 3 6.4 7 .9-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-.9Z"/>',
  trophy:
    '<path d="M7 3h10v7a5 5 0 0 1-10 0V3ZM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 3v5m-4 1h8"/>',
  home: '<path d="m3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  play: '<path d="m7 4 14 8-14 8Z" fill="currentColor"/>',
  run: '<circle cx="16" cy="4.5" r="2"/><path d="m5 11 4-4 4 1 4 4h4m-8-4-3 6 5 3v4m-5-7-4 6H2"/>',
  hide: '<path d="M12 3c4 0 6 5 6 7l3 10H3l3-10c0-2 2-7 6-7Z"/><path d="M9 11h6"/>',
  finger:
    '<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5h6a2.5 2.5 0 0 1 2.5 2.5v2a5.5 5.5 0 0 1-5.5 5.5h-2a3 3 0 0 1-2.4-1.2L5.2 14a1.6 1.6 0 0 1 2.4-2.1L10 14M3 7h2m8 0h2M9.5 1v2"/>',
  jump: '<path d="m5 12 7-7 7 7m-7-7v15"/>',
  cog: '<path d="m9 3-1 3-3 1-2 3 2 2-1 4 3 2 3-1 2 4 3-2 1-3h4l1-4-3-2V6l-4-1-2-3Z"/><circle cx="12" cy="12" r="3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  eye: '<path d="M2 12s3.4-6 10-6 10 6 10 6-3.4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  gem: '<path d="m12 2 7 7-7 13-7-13 7-7Z"/><path d="M5 9h14M12 2l-3 7 3 13 3-13-3-7Z"/>',
  sound: '<path d="M3 13h3m3-4v8m3-12v16m3-12v8m3-4h3"/>',
  mute: '<path d="m4 9 4 0 4-4v14l-4-4H4zM16 9l5 6m0-6-5 6"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6 6-2Z"/>',
  door: '<path d="M5 21V11a7 7 0 0 1 14 0v10M9 21V11a3 3 0 0 1 6 0v10"/>',
  moon: '<path d="M19 15.3A8 8 0 0 1 8.7 5 8.2 8.2 0 1 0 19 15.3Z"/>',
  spark:
    '<path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z"/>',
  lock: '<rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  restart: '<path d="M4 11a8 8 0 1 1 1.9 6M4 4v7h7"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h1m4 0h1m4 0h2M6 14h1m4 0h7"/>',
  wardrobe: '<path d="m8 3 4 3 4-3 6 5-3 4-3-2v11H8V10l-3 2-3-4z"/>',
  video:
    '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
  crate:
    '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m4 4 16 16M4 20 20 4"/>',
  temple: '<path d="m2 8 10-5 10 5H2m2 12h16M6 10v8m6-8v8m6-8v8"/>',
  cavern: '<path d="m2 19 7-14 3 5 4-7 6 16H2Zm7 0 3-5 3 5"/>',
  frost:
    '<path d="M12 2v20M3.3 7l17.4 10m0-10L3.3 17M8 4l4 4 4-4M8 20l4-4 4 4"/>',
  flame:
    '<path d="M12 22c-8 0-10-7-5-12 0 3 2 4 2 4 4-3 2-7 4-11 0 4 7 7 7 13 0 4-3 6-8 6Z"/>',
  cloud: '<path d="M6 18a4 4 0 1 1 1-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 0 9H6Z"/>',
  leaf: '<path d="M4 20c1-12 8-16 16-16 0 10-6 17-14 13m-2 3 10-10"/>',
  echo: '<path d="M4 10h4l4-5v14l-4-5H4zm12-2q4 4 0 8m3-11q7 7 0 14"/>',
  shields:
    '<path d="m12 2 8 4v6c0 4-4 8-8 10-4-2-8-6-8-10V6Z"/><path d="m8 12 3 3 5-6"/>',
  stack: '<path d="m3 8 9-4 9 4-9 4zm0 4 9 4 9-4m-18 4 9 4 9-4"/>',
  three:
    '<path d="m5 7 1 2 2 .2-1.5 1.6.4 2.2L5 12l-1.9 1 .4-2.2L2 9.2 4 9zm14 0 1 2 2 .2-1.5 1.6.4 2.2-1.9-1-1.9 1 .4-2.2L16 9.2l2-.2zm-7 5 1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5Z"/>',
  chest:
    '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 12h18m-9-2v5"/>',
  ribbon: '<circle cx="12" cy="9" r="6"/><path d="M7 13 5 22l7-3 7 3-2-9"/>',
  infinity:
    '<path d="M12 12c-2-3-4-5-6-5a5 5 0 0 0 0 10c2 0 4-2 6-5s4-5 6-5a5 5 0 0 1 0 10c-2 0-4-2-6-5Z"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4m-7 8 2 2 4-4"/>',
  flag: '<path d="M5 22V3h13l-3 4 3 4H5"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M4 15v5h5"/>',
};
export const icon = (name: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.spark}</svg>`;
const medalEmblems = [
  "hide",
  "eye",
  "gem",
  "run",
  "sound",
  "spark",
  "door",
  "stack",
  "temple",
  "cavern",
  "frost",
  "flame",
  "cog",
  "moon",
  "cloud",
  "leaf",
  "echo",
  "crown",
  "three",
  "chest",
  "ribbon",
  "trophy",
  "infinity",
  "calendar",
  "flag",
  "map",
];
const actionIcons: Record<string, string> = {
  continue: "play",
  pause: "pause",
  resume: "play",
  worlds: "compass",
  modes: "door",
  shop: "wardrobe",
  settings: "cog",
  controls: "keyboard",
  "close-controls": "close",
  "tutorial-replay": "restart",
  credits: "info",
  home: "home",
  restart: "restart",
  "mission-play": "arrow",
  "daily-play": "play",
  next: "arrow",
  reward: "video",
  reload: "restart",
};
const btn = (action: string, label: string, kind = "", disabled = false) =>
  `<button class="btn ${kind}" data-action="${action}" ${disabled ? "disabled" : ""}>${label.includes("<svg") ? "" : icon(actionIcons[action] ?? "spark")}${label}</button>`;
export const modeInfo: Record<
  Mode,
  { title: string; description: string; unlock: number; icon: string }
> = {
  story: {
    title: "Story Adventure",
    description: "Explore ten worlds across 100 chambers.",
    unlock: 1,
    icon: "compass",
  },
  endless: {
    title: "Endless Escape",
    description: "One run, a new route through every chamber.",
    unlock: 3,
    icon: "door",
  },
  daily: {
    title: "Daily Chamber",
    description: "A shared puzzle that changes at midnight UTC.",
    unlock: 4,
    icon: "spark",
  },
  rush: {
    title: "Giant Rush",
    description: "The guardian starts awake. Reach the next checkpoint.",
    unlock: 5,
    icon: "eye",
  },
};
export type Screen =
  | "play"
  | "home"
  | "pause"
  | "settings"
  | "controls"
  | "worlds"
  | "levels"
  | "shop"
  | "win"
  | "fail"
  | "modes"
  | "daily"
  | "achievements"
  | "credits"
  | "final"
  | "endgame"
  | "error"
  | "cover";
export type View = {
  sim: Simulation;
  save: Save;
  screen: Screen;
  world: number;
  previewSkin: number;
  mission: number;
  activity: Activity;
  retryHint?: string;
  result?: ReturnType<typeof import("./simulation").score> & {
    walletBefore: number;
    walletAfter: number;
    daily?: {
      previousBest?: number;
      best?: number;
      settlement: DailySettlement;
    };
  };
  total: { points: number; time: number; distance: number };
  reward: boolean;
  ad: boolean;
  touch: boolean;
  touchInput: boolean;
  tutorial?: TutorialStep;
  tutorialVictory: boolean;
  platformMuted: boolean;
};
const worldColor = (i: number) =>
  "#" + themes[i][3].toString(16).padStart(6, "0");
export const missionSelection = (mission: number, coins: number) =>
  (campaign[mission - 1]
    ? `Level ${mission} · ${campaign[mission - 1].name}`
    : "World locked") + ` · ${coins} banked shards`;
const attemptTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const quietDisplay = (percent: number | null) =>
  percent === null ? "—" : percent + "%";
function activeSession(save: Save, mode: Mode) {
  const session = save.sessions[mode];
  return mode === "daily" && session?.seed !== dailySeed()
    ? undefined
    : session;
}
function activityTitle(activity: Activity) {
  return {
    campaign: "Story Adventure",
    random: "Random Mission",
    replay: "Replay Adventure",
    mastery: "Mastery",
  }[activity];
}
function campaignSummary(save: Save) {
  const stars = Object.values(save.stars);
  const worlds = themes.filter((_, world) =>
    Array.from({ length: 10 }, (_, i) => world * 10 + i + 1).every(
      (n) => save.stars[n],
    ),
  ).length;
  const three = stars.filter((value) => value === 3).length;
  const total = stars.reduce((sum, n) => sum + n, 0);
  return `<progress value="${stars.length}" max="100" aria-label="Campaign completion"></progress><p>${stars.length}/100 missions · ${worlds}/10 worlds · ${total}/300 stars</p><p>${three}/100 three-star clears · ${300 - total} stars to mastery</p><p>Story time since update ${attemptTime(save.activeSeconds.story)} · Replay ${attemptTime(save.replaySeconds)}</p><p>${save.coins} banked shards</p>`;
}
function modeProgress(save: Save, mode: Mode) {
  const session = activeSession(save, mode);
  const active = session
    ? mode === "story"
      ? `${activityTitle(session.activity)} · Level ${session.mission}`
      : mode === "daily"
        ? "Resume today's chamber"
        : mode === "rush"
          ? `Resume checkpoint ${session.mission}`
          : `Resume run · Chamber ${session.mission} · ${session.total.points} banked run points`
    : "";
  if (mode === "endless") {
    const hasRunTracking =
      !save.endless.points || save.endlessBestTime > 0 || save.endlessRuns > 0;
    const hasTimeTracking =
      !save.endless.points || save.activeSeconds.endless > 0;
    const current = session
      ? `${active} · ${attemptTime(session.total.time + session.state.time)} active`
      : "No active run";
    return `<small>${current}</small><small>Best score ${save.endless.points}</small><small>${hasRunTracking ? `Longest tracked run ${attemptTime(save.endlessBestTime)} · ${save.endlessRuns} runs ended` : "Historical duration and ended-run count unavailable"}</small><small>${hasTimeTracking ? `Tracked active time ${attemptTime(save.activeSeconds.endless)}` : "Historical active time unavailable"}</small>`;
  }
  const progress =
    mode === "story"
      ? `${Object.keys(save.stars).length}/100 cleared`
      : mode === "daily"
        ? `${Object.keys(save.daily).length} daily records`
        : `Checkpoint ${save.rush} · ${save.rush - 1} cleared`;
  return `${active ? `<small>${active}</small>` : ""}<small>${progress}</small><small>Active time since update ${attemptTime(save.activeSeconds[mode])}</small>`;
}
function endgameActions(save: Save) {
  return `<div class="menu-actions">${btn("random", "Play Random Mission", "primary")}${btn("worlds", "Replay Any Mission")}${btn("replay-adventure", save.replayNext ? "Continue Replay Adventure" : "Replay Adventure")}${btn(
    "mastery",
    "Play Mastery Challenge",
    "",
    Object.values(save.stars).every((n) => n === 3),
  )}${btn("modes", "Game Modes")}</div>`;
}
function wrap(
  title: string,
  label: string,
  body: string,
  back: string | null = "home",
  panelClass = "",
  footer = "",
) {
  const content = `<h2>${title}</h2>${body}`;
  return `<section class="panel ${panelClass}" role="dialog" aria-label="${title}"><div class="panel-top">${back === null ? '<span class="panel-back-space" aria-hidden="true"></span>' : `<button class="icon-button" data-action="${back}" aria-label="Back">${icon("back")}</button>`}<span class="eyebrow">${label}</span><button class="icon-button" data-action="home" aria-label="Home">${icon("home")}</button></div>${footer ? `<div class="result-body">${content}</div>${footer}` : content}</section>`;
}
const logo = (large = false) =>
  `<div class="wordmark ${large ? "wordmark-large" : ""}">${large ? `<i class="crown">${icon("crown")}</i>` : ""}<span>DON’T WAKE</span><strong>THE GIANT</strong></div>`;
const movementDiagram = () =>
  `<div class="movement-diagrams" aria-hidden="true">${Object.values(
    movementLabels,
  )
    .map(
      ([up, left, down, right]) =>
        `<div><kbd>${up}</kbd><kbd>${left}</kbd><kbd>${down}</kbd><kbd>${right}</kbd></div>`,
    )
    .join("")}</div>`;
const keyboardGuide = (level: Level, diagram = false) =>
  `${diagram ? movementDiagram() : ""}<dl class="keyboard-guide" aria-label="Keyboard shortcuts"><div><dt><kbd>${movementLabels.primary.join("")} / Arrows</kbd></dt><dd>Move</dd></div>${Object.values(
    bindings,
  )
    .filter(
      (binding) =>
        binding.label &&
        (diagram || binding === bindings.sneak || binding === bindings.pause),
    )
    .map(({ keys, label }) => {
      const text =
        keys === bindings.jump.keys && !level.jump
          ? "Jump · L3+"
          : keys === bindings.echo.keys && !level.decoys
            ? "Echo · later"
            : label;
      return `<div><dt><kbd>${keys}</kbd></dt><dd>${text}</dd></div>`;
    })
    .join("")}</dl>`;
export class UI {
  last = new Map<string, string>();
  hud = false;
  private tutorialCard?: HTMLElement;
  private tutorialMarker?: HTMLElement;
  private tutorialCopy = "";

  constructor(public root: HTMLElement) {}

  updateTutorial(
    step: TutorialStep | undefined,
    touch: boolean,
    floating: boolean,
    mode: Mode,
  ) {
    if (!this.tutorialCard) return;
    this.tutorialCard.hidden = !step;
    if (!step) {
      delete this.root.dataset.tutorial;
      this.positionTutorialMarker(undefined);
      return;
    }
    this.root.dataset.tutorial = step;
    const signature = `${step}/${touch}/${floating}`;
    if (this.tutorialCopy === signature) return;
    this.tutorialCopy = signature;
    const copy = {
      move: [
        1,
        "Learn to move",
        touch
          ? "Touch and drag to move Glim."
          : "Use WASD or Arrow Keys to move.",
        touch
          ? floating
            ? "Start anywhere on the open playfield."
            : "Drag the joystick in its corner."
          : "",
      ],
      crystals: [
        2,
        "Collect blue crystals",
        "Collect all blue crystals to unlock the exit.",
        "",
      ],
      quiet: [
        3,
        mode === "rush"
          ? "Stay quiet around the giant"
          : "Stay quiet. Don’t wake the giant!",
        mode === "rush"
          ? "The giant starts awake in Rush. Walk quietly near cover."
          : "Loud movement can wake the giant.",
        touch
          ? "Drag gently to sneak. Hold Run to sprint."
          : "Walk with the movement keys. Hold Shift to sprint or C to sneak.",
      ],
      portal: [
        4,
        "Exit unlocked!",
        "Walk through the glowing portal to escape.",
        "",
      ],
    }[step];
    const [number, title, message, note] = copy;
    const illustration =
      step === "move"
        ? touch
          ? `<i class="tutorial-gesture" aria-hidden="true">${icon("finger")}</i>`
          : `<div class="tutorial-keys" aria-hidden="true">${Object.values(
              movementLabels,
            )
              .map(
                (keys) =>
                  `<span>${keys.map((k) => `<i>${k}</i>`).join("")}</span>`,
              )
              .join("")}</div>`
        : icon(step === "crystals" ? "gem" : step === "quiet" ? "eye" : "door");
    this.tutorialCard.querySelector<HTMLElement>(
      ".tutorial-content",
    )!.innerHTML =
      `${illustration}<div class="tutorial-copy" role="status"><span class="tutorial-progress">Tutorial · ${number}/5</span><strong>${title}</strong><small>${message}</small>${note ? `<small>${note}</small>` : ""}</div>`;
  }

  positionTutorialMarker(point: { x: number; y: number } | undefined) {
    const marker = this.tutorialMarker;
    if (!marker) return;
    marker.hidden = !point;
    if (point) {
      marker.style.left = `${point.x.toFixed(2)}%`;
      marker.style.top = `${point.y.toFixed(2)}%`;
    }
  }
  render(v: View, variant = 0) {
    this.last.clear();
    this.tutorialCard = this.tutorialMarker = undefined;
    this.tutorialCopy = "";
    delete this.root.dataset.tutorial;
    this.root.classList.toggle("reduced", v.save.settings.reduced);
    this.root.dataset.threat = "calm";
    this.hud = v.screen === "play";
    const { screen, sim, save } = v;
    const l = sim.level;
    this.root.dataset.screen = screen;
    this.root.dataset.touch = String(v.touch);
    this.root.classList.toggle("left", save.settings.left);
    this.root.dataset.floating = String(save.settings.floatingStick);
    this.root.style.setProperty(
      "--stick-scale",
      String(save.settings.stickSize / 100),
    );
    if (screen === "cover") {
      this.root.innerHTML = `<div class="cover cover-${variant}">${variant === 3 ? "" : logo(true)}</div>`;
      return;
    }
    this.root.dataset.input = v.touchInput ? "touch" : "keyboard";
    if (screen === "play") {
      const modeHeading =
        l.mode === "story"
          ? "Level " + l.n
          : l.mode === "daily"
            ? "Daily Challenge"
            : l.mode === "rush"
              ? "Rush checkpoint " + l.n
              : "Endless chamber " + l.n;
      this.root.innerHTML = `<header class="game-hud">
        <div class="level-pill hud-pill"><div class="level-number">${modeHeading}</div><h1 data-value="mission">${l.mode === "story" ? l.name : themes[l.world][0]}</h1>${l.mode === "story" ? `<small class="hud-world">World ${l.world + 1} · ${themes[l.world][0]}</small>` : ""}</div>
        <div class="crystal-pill hud-pill" aria-label="Required blue crystals">${icon("gem")}<strong data-value="count">0 / ${l.treasures.length}</strong></div>
        <div class="noise hud-pill"><span class="noise-label">NOISE LEVEL</span><div class="meter" role="progressbar" aria-label="Chamber noise" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div><strong data-value="noise">0%</strong></div>
        <button class="icon-button help-button" data-action="controls" aria-label="Controls" aria-keyshortcuts="H">${icon("info")}</button>
        <button class="icon-button mute-button" data-action="mute" aria-label="Toggle sound"></button>
        <button class="icon-button pause-button" data-action="pause" aria-label="Pause game">${icon("pause")}</button>
      <div class="hud-status-row"><div class="guardian-status hud-pill" role="status">${icon("eye")}<span data-value="guardian">Guardian sleeping</span></div>${l.decoys ? `<div class="echo-count hud-pill" title="Echo decoys">${icon("sound")}<b data-value="decoys">${l.decoys}</b><span class="sr-only"> echo decoys remaining</span></div>` : ""}<div class="wallet-pill hud-pill" aria-label="Banked shards">${icon("gem")}<b data-value="wallet">${save.coins}</b><span>shards</span></div><div class="wallet-pill bonus-progress hud-pill" aria-label="Optional gold crystals">${icon("star")}<b data-value="gold-progress">0 / ${l.fork.bonus.length}</b><span>gold</span></div></div>
      </header>
      <div class="hint hud-pill">${icon("star")}<div><strong data-value="hint-title"></strong><small data-value="hint"></small></div></div>
      ${
        v.touch
          ? `<div class="touch"><div class="stick-zone"><div class="joystick" aria-label="Movement joystick"><i>▲</i><b>◀</b><span></span><b>▶</b><i>▼</i></div></div><div class="touch-actions">
        <button data-control="sprint" aria-label="Hold to sprint">${icon("run")}<span>Run</span></button>
        <button data-control="interact" aria-label="Hide" hidden>${icon("hide")}<span>Hide</span></button>
        ${l.jump ? `<button data-control="jump" aria-label="Jump">${icon("jump")}<span>Jump</span></button>` : ""}
        ${l.decoys ? `<button data-control="decoy" aria-label="Decoy">${icon("spark")}<span>Echo</span></button>` : ""}
      </div></div>`
          : ""
      }<div class="toast" aria-live="polite"></div><section class="hud-pill tutorial-card" aria-label="Interactive tutorial" hidden><div class="tutorial-content"></div><button class="tutorial-skip" type="button" data-action="tutorial-skip" aria-label="Skip Tutorial">Skip</button></section><div class="tutorial-marker" aria-hidden="true" hidden>${icon("jump")}</div>`;
      this.tutorialCard =
        this.root.querySelector<HTMLElement>(".tutorial-card")!;
      this.tutorialMarker =
        this.root.querySelector<HTMLElement>(".tutorial-marker")!;
      this.updateTutorial(
        v.tutorial,
        v.touchInput,
        save.settings.floatingStick,
        l.mode,
      );
      this.updateSound(save.settings.mute, v.platformMuted);
      this.tick(v);
      return;
    }
    let contents = "";
    if (screen === "home") {
      const mode = save.lastMode ?? "story";
      const session = activeSession(save, mode);
      const nextLevel =
        campaign[
          (mode === "story"
            ? (session?.mission ?? unlocked(save))
            : unlocked(save)) - 1
        ];
      const returning = save.intro || !!save.lastMode;
      const verb = returning
        ? mode === "endless" && !session
          ? "New Run"
          : "Continue"
        : "Play";
      const label =
        mode === "story"
          ? (session?.activity !== undefined && session.activity !== "campaign"
              ? activityTitle(session.activity) + " · "
              : "") +
            (campaignCompleted(save) && !session
              ? "Campaign complete"
              : "Level " + nextLevel.n + " · " + nextLevel.name)
          : modeInfo[mode].title +
            (mode === "daily"
              ? " · Today's challenge"
              : mode === "rush"
                ? " · Checkpoint " + (session?.mission ?? save.rush)
                : session
                  ? " · Chamber " + session.mission
                  : " · New run");
      contents = `<div class="home-top"><div class="hud-pill currency">${icon("gem")}<strong>${save.coins}</strong><span>Shards</span></div><button class="icon-button trophy-button" data-action="achievements" aria-label="Achievements">${icon("trophy")}</button></div>
      <section class="hero" aria-label="Main menu">
        ${logo(true)}<p class="tagline">Collect crystals. Stay quiet. Escape.</p>
        ${btn("continue", `${icon("play")} <span>${verb}</span>`, "gold play-button")}
        ${returning ? `<p class="continue-destination">${label}</p>` : ""}${campaignCompleted(save) ? btn("endgame", "Campaign complete", "plain") : ""}
        <div class="hero-links">${btn("worlds", "Missions")}${btn("modes", '<span>Modes</span><span class="sr-only">Game modes</span>').replace('data-action="modes"', 'aria-label="Game modes" data-action="modes"')}${btn("shop", "Skins").replace('data-action="shop"', 'aria-label="Glim skins" data-action="shop"')}</div>
        <div class="hero-settings">${btn("settings", icon("cog") + " Settings")}${btn("credits", icon("info") + " Credits")}</div>
      </section>`;
    }
    if (screen === "pause")
      contents = wrap(
        "Chamber paused",
        "TAKE A BREATH",
        `<p class="lead">${l.name} · ${themes[l.world][0]}</p><div class="menu-actions">${btn("resume", "Resume", "primary gold")}${btn("restart", "Restart chamber")}${btn("controls", "How to play")}${btn("settings", "Settings")}${btn("worlds", "Worlds")}${btn("home", "Main menu")}</div>`,
        "resume",
      );
    if (screen === "controls")
      contents = wrap(
        "How to play",
        l.name,
        `<p class="lead">Collect every blue crystal, then walk through the glowing arch.</p><div class="controls-reference">${v.touchInput ? `<p><strong>Drag the joystick</strong> to move. Hold <strong>Run</strong> to sprint and release it to walk. Tap <strong>Jump</strong>, <strong>Hide</strong>, <strong>Push</strong> or <strong>Echo</strong> when available. Use <strong>Pause</strong> to adjust the joystick or restart.</p><p>The fixed joystick stays in its corner. With Floating joystick enabled, start dragging anywhere on the open playfield.</p><details><summary>Keyboard controls</summary>${keyboardGuide(l, true)}</details>` : keyboardGuide(l, true) + (v.touch ? "<details><summary>Touch controls</summary><p>Drag the joystick to move and hold Run to sprint. Use the action buttons when they appear.</p></details>" : "")}</div><p>Teal markers lead to cover. The risky shortcut has optional golden crystals worth ${goldCrystalShards} shards each if you escape.</p><div class="menu-actions">${btn("close-controls", "Close controls", "primary")}${btn("tutorial-replay", "Replay Tutorial")}</div>`,
        "close-controls",
      );
    if (screen === "worlds" || screen === "levels") {
      const first = v.world * 10 + 1;
      const available = unlocked(save);
      const missions = campaign.slice(first - 1, first + 9);
      const cleared = missions.filter((level) => save.stars[level.n]).length;
      const stars = missions.reduce(
        (sum, level) => sum + (save.stars[level.n] ?? 0),
        0,
      );
      contents = `<section class="adventure panel" role="dialog" aria-label="Adventure">
        <div class="panel-top"><button class="icon-button" data-action="adventure-back" aria-label="Back">${icon("back")}</button><div><h2>Adventure</h2><p>Choose your mission</p></div><button class="icon-button" data-action="home" aria-label="Home">${icon("home")}</button></div>
        <nav class="world-tabs" aria-label="Worlds">${themes.map((theme, i) => `<button class="btn ${v.world === i ? "gold" : ""}" data-action="world:${i}" aria-current="${v.world === i}" aria-label="World ${i + 1}" title="${theme[0]}">${icon("compass")}<span><span class="world-tab-prefix">World </span>${i + 1}</span></button>`).join("")}</nav>
        <div class="adventure-body"><figure class="world-preview" style="--world:${worldColor(v.world)}"><canvas data-scene-preview="world" width="480" height="288" aria-hidden="true"></canvas><figcaption><b>${themes[v.world][0]}</b><span>${icon("star")} ${cleared}/10 cleared · ${stars}/30 stars</span>${first > available ? `<span>Clear Level ${first - 1} to unlock</span>` : ""}</figcaption></figure>
        <div class="levels">${missions
          .map((level, i) => {
            const locked = level.n > available,
              earned = save.stars[level.n] ?? 0;
            return `<button class="mission-tile ${level.n === v.mission ? "selected" : ""}" data-action="select:${level.n}" aria-pressed="${level.n === v.mission}" title="${level.name}" aria-label="Level ${level.n}, ${level.name}, ${locked ? "locked" : earned ? earned + " stars" : "available"}" ${locked ? "disabled" : ""}><strong>${i + 1}</strong><span>${locked ? icon("lock") : earned ? `${icon("star")}${earned}` : icon("play")}</span></button>`;
          })
          .join("")}</div></div>
        <div class="adventure-footer"><p data-value="mission-selection">${missionSelection(v.mission, save.coins)}</p>${btn("mission-play", "Continue " + icon("arrow"), "primary", v.mission < first || v.mission >= first + 10 || v.mission > available)}</div></section>`;
    }
    if (screen === "modes")
      contents = wrap(
        "Game modes",
        "CHOOSE A CHALLENGE",
        `<div class="cards">${Object.entries(modeInfo)
          .map(
            ([id, m]) =>
              `<button class="world-card mode-card mode-${id}" data-action="mode:${id}" ${unlocked(save) < m.unlock ? "disabled" : ""}>${icon(m.icon)}<span><b>${m.title}</b><small>${m.description}</small>${unlocked(save) < m.unlock ? `<small>Clear Chamber ${m.unlock - 1} to unlock</small>` : modeProgress(save, id as Mode)}</span>${icon(unlocked(save) < m.unlock ? "lock" : "arrow")}</button>`,
          )
          .join(
            "",
          )}</div>${activeSession(save, "endless") ? `<div class="menu-actions">${btn("new-endless", "New Endless Run")}</div>` : ""}`,
      );
    if (screen === "endgame")
      contents = wrap(
        "Campaign complete",
        "THE KING IS AT REST",
        campaignSummary(save) + endgameActions(save),
      );
    if (screen === "daily") {
      const now = new Date();
      const seed = dailySeed(now);
      const best = save.daily[seed];
      const stats = save.dailyStats[seed];
      const action = activeSession(save, "daily")
        ? "Resume challenge"
        : best === undefined
          ? "Enter chamber"
          : "Replay Daily Challenge";
      contents = wrap(
        "Daily Chamber",
        themes[seed % 10][0],
        `<div class="daily-overview">
          <div class="daily-clock">
            <time datetime="${now.toISOString().slice(0, 10)}">${now.toISOString().slice(0, 10)} UTC</time>
            <span>Next challenge in</span>
            <strong data-daily-seed="${seed}">${dailyCountdown(now)}</strong>
          </div>
          <dl class="daily-stats" aria-label="Today's tracked activity">
            <div><dt>Attempts</dt><dd data-daily-stat="attempts">${stats?.attempts ?? 0}</dd></div>
            <div><dt>Completions</dt><dd data-daily-stat="completed">${stats?.completed ?? 0}</dd></div>
            <div><dt>Failures</dt><dd data-daily-stat="failed">${stats?.failed ?? 0}</dd></div>
            <div><dt>Active playtime</dt><dd data-daily-stat="time">${attemptTime(stats?.seconds ?? 0)}</dd></div>
            <div><dt>Best clear score</dt><dd data-daily-stat="best">${best === undefined ? "—" : best + " pts"}</dd></div>
            <div><dt>First-clear reward</dt><dd data-daily-stat="reward">${best === undefined ? "Available" : "Claimed"}</dd></div>
          </dl>
        </div>
        ${best !== undefined && !stats?.completed ? '<p class="daily-note">Your earlier clear is saved. Only newly tracked attempts appear in the activity totals.</p>' : ""}
        <div class="menu-actions">${btn("daily-play", action, "primary")}</div>`,
        "modes",
        "daily-panel",
      );
    }
    if (screen === "settings") {
      const s = save.settings;
      const check = (
        k: string,
        label: string,
        val: boolean,
        symbol = "spark",
      ) =>
        `<label><span>${icon(symbol)} ${label}</span><input type="checkbox" data-setting="${k}" ${val ? "checked" : ""}></label>`;
      const slider = (
        k: string,
        label: string,
        val: number,
        min = 0,
        max = 100,
      ) =>
        `<label><span>${icon("sound")} ${label}</span><input type="range" min="${min}" max="${max}" value="${val}" data-setting="${k}"></label>`;
      contents = wrap(
        "Settings",
        "MAKE IT YOURS",
        `<div class="settings"><div class="settings-group"><h3>Audio</h3>${check("mute", "Mute all audio", s.mute, "mute")}${slider("music", "Music", s.music)}${slider("effects", "Effects", s.effects)}<h3>Graphics and accessibility</h3><label><span>${icon("eye")} Graphics quality</span><select data-setting="quality">${["auto", "low", "medium", "high"].map((x) => `<option ${x === s.quality ? "selected" : ""} value="${x}">${x[0].toUpperCase() + x.slice(1)}</option>`).join("")}</select></label>${check("reduced", "Reduced motion", s.reduced)}${check("shake", "Camera shake", s.shake)}</div><div class="settings-group"><h3>Controls</h3>${btn("controls", "How to play")}${v.touch ? `${check("left", "Right-side touch joystick", s.left)}${slider("stickSize", "Joystick size", s.stickSize, 80, 120)}${slider("stickSensitivity", "Joystick sensitivity", s.stickSensitivity, 60, 150)}${check("floatingStick", "Floating joystick", s.floatingStick)}` : ""}</div></div>`,
        "return",
        "settings-panel",
      );
    }
    if (screen === "shop") {
      const preview = skins[v.previewSkin];
      contents = wrap(
        "Glim skins",
        `${save.coins} SHARDS`,
        `<div class="skin-preview" aria-live="polite" style="--world:#${preview.color.toString(16).padStart(6, "0")}"><canvas data-scene-preview="skin" width="240" height="180" aria-hidden="true"></canvas><strong>${preview.name}</strong></div>
        <div class="cards">${skins.map((skin, i) => `<div class="skin-card world-card" style="--world:#${skin.color.toString(16).padStart(6, "0")}"><i class="skin-orb"></i><div><b>${skin.name}</b><div class="skin-actions"><button class="btn plain" data-action="preview:${i}" aria-label="Preview ${skin.name}">${icon("eye")}Preview</button><button class="btn" data-action="skin:${i}" aria-label="${i === save.skin ? skin.name + " Equipped" : (save.owned.includes(i) ? "Equip " : "earned" in skin ? "Complete the campaign to unlock " : save.coins < skin.cost ? "Insufficient shards for " : "Buy ") + skin.name}" ${i === save.skin || (!save.owned.includes(i) && ("earned" in skin || save.coins < skin.cost)) ? "disabled" : ""}>${icon(save.owned.includes(i) ? "check" : "gem")}${i === save.skin ? "Equipped" : save.owned.includes(i) ? "Equip" : "earned" in skin ? "Complete the campaign" : (save.coins < skin.cost ? "Needs " : "") + skin.cost + " shards"}</button></div></div></div>`).join("")}</div>`,
      );
    }
    if (screen === "achievements") {
      const entries = medalDetails.map(([name, description], i) => {
        const earned = save.medals.includes(name);
        const progress = achievementProgress(save, name);
        return { name, description, earned, progress, emblem: medalEmblems[i] };
      });
      const earned = entries.filter((entry) => entry.earned).length;
      const remaining = entries.length - earned;
      contents = wrap(
        "Achievements",
        "THE CHAMBER RECORD",
        `<div class="achievement-summary"><strong>${earned}/${entries.length} earned</strong><span>${remaining} locked · ${remaining} remaining · ${Math.round((earned / entries.length) * 100)}% complete</span><progress aria-label="Achievement completion" value="${earned}" max="${entries.length}"></progress></div>
        <fieldset class="achievement-filters"><legend>Show achievements</legend>${["All", "Earned", "Locked"].map((filter) => `<label><input type="radio" name="achievement-filter" value="${filter.toLowerCase()}" ${filter === "All" ? "checked" : ""}><span>${filter}</span></label>`).join("")}</fieldset>
        <div class="cards achievement-cards">${entries.map(({ name, description, earned, progress, emblem }) => `<div class="world-card achievement-card" data-medal-state="${earned ? "earned" : "locked"}"><i class="achievement-emblem">${icon(emblem)}</i><div><b>${name}</b><small>${description}</small>${progress ? `<small class="achievement-progress">${progress}</small>` : ""}<small class="achievement-state">${icon(earned ? "check" : "lock")}${earned ? "Earned" : "Locked"}</small></div></div>`).join("")}<p class="achievement-empty" data-medal-state="empty-earned">No achievements earned yet.</p><p class="achievement-empty" data-medal-state="empty-locked">All achievements earned.</p></div>`,
        "home",
        "achievements-panel",
      );
    }
    if (screen === "credits")
      contents = wrap(
        "Credits & privacy",
        "DON’T WAKE THE GIANT",
        `<div class="credit-sections"><div><h3>The game</h3><p>Glim, the guardian, chamber art and audio are original and built procedurally. Rendering uses Three.js (MIT) and Web Audio.</p></div><div><h3>Progress and privacy</h3><p>Progress and preferences use browser storage. CrazyGames builds can sync saves through the platform SDK.</p></div></div>`,
      );
    if (screen === "win" || screen === "fail" || screen === "final") {
      const r = v.result;
      const won = screen !== "fail";
      const endless = l.mode === "endless";
      let title = won ? "Level Completed!" : "Try again, Glim!";
      if (screen === "final") title = "The King is at rest";
      if (endless) title = won ? "Portal secured" : "Endless results";
      if (l.mode === "daily")
        title = won ? "Daily Chamber completed" : "Daily attempt ended";
      if (l.mode === "rush")
        title = won ? "Checkpoint cleared" : "Giant Rush attempt ended";
      const daily = r?.daily;
      const rewardExplanation = daily
        ? {
            first: "First-clear reward banked.",
            zero: "First clear recorded. This attempt earned zero shards.",
            claimed:
              "The first-clear reward was already settled for this UTC day.",
            failed:
              "Escape through the portal to qualify for today's first-clear reward.",
            duplicate:
              "This attempt was already recorded. The reward was not applied twice.",
          }[daily.settlement]
        : "";
      const row = r
        ? `<div class="result-stats"><span><b>${r.coins}</b> shards banked</span><span>Balance <b>${r.walletBefore} → ${r.walletAfter}</b></span><span><b>${quietDisplay(r.quiet)}</b> quiet time</span><span><b>${r.points}</b> mission points</span><span><b>${attemptTime(r.time)}</b> active time</span></div>
        <details class="result-details"><summary>Attempt details</summary><div class="result-stats"><span>Blue <b>${r.required} / ${r.requiredTotal}</b></span><span>Gold <b>${r.optional} / ${r.optionalTotal}</b></span><span>Contacts <b>${r.collisions}</b></span><span>Peak noise <b>${r.peak}%</b></span><span>Alerts <b>${r.alerts}</b></span><span>Chases <b>${r.chases}</b></span><span>Hazard hits <b>${r.hazardContacts}</b></span><span>Hides <b>${r.hides}</b></span></div></details>`
        : "";
      const next =
        won &&
        (l.mode === "endless" ||
          l.mode === "rush" ||
          (l.mode === "story" && l.n < 100 && v.activity !== "mastery"));
      contents = wrap(
        title,
        screen === "final"
          ? "CAMPAIGN COMPLETE"
          : modeInfo[l.mode].title.toUpperCase(),
        `<p class="lead">${l.mode === "story" ? "Level " + l.n + " · " : ""}${l.name} · ${themes[l.world][0]}</p>
   ${v.tutorialVictory ? `<p class="tutorial-victory"><span class="tutorial-progress">Tutorial · 5/5</span><strong>Well done! You’re ready for the adventure.</strong></p>` : ""}
   ${screen === "final" ? "<p>Glim carried the ancient light home.</p>" + campaignSummary(save) : won ? "" : `<p>${sim.reason}</p>`}
   ${won && r ? `<div class="result-stars" aria-label="${r.stars} stars">${[0, 1, 2].map((i) => `<i class="${i < r.stars ? "earned" : ""}">${icon("star")}</i>`).join("")}</div><p class="star-rule">1 star for escaping · +1 for 65% quiet time · +1 for peak noise below 55% and a time under 90s</p>` : ""}${row}
   ${daily ? `<p class="daily-result">${rewardExplanation} ${daily.previousBest === undefined ? "" : `Previous best ${daily.previousBest} · `}${daily.best === undefined ? "No personal best yet" : `Personal best ${daily.best}`}</p>` : ""}
   ${next && l.mode === "story" && v.activity !== "random" ? `<p class="result-next-destination">Next · Level ${l.n + 1} · ${campaign[l.n].name}</p>` : ""}
   ${endless ? `<p>Run ${Math.floor(v.total.time)}s · ${Math.floor(v.total.distance)}m · Best ${save.endless.points} points</p>` : ""}
   ${sim.awards.size ? `<p class="award-list">${[...sim.awards].join(" · ")}</p>` : ""}
   ${!won && v.retryHint ? `<details class="retry-hint"><summary>${icon("info")} Show a retry hint</summary><p>${v.retryHint}</p></details>` : ""}`,
        null,
        "",
        `<div class="result-actions">${screen === "final" ? btn("random", "Play Random Mission", "primary") + btn("endgame", "Campaign Options") : ""}${next ? btn("next", l.mode === "rush" ? "Next checkpoint" : l.mode === "story" ? (v.activity === "random" ? "Next Random Mission" : "Next level") : "Next chamber", "primary") : ""}${btn("restart", won ? "Replay" : "Retry", won ? "" : "primary")}${btn("home", icon("home") + " Menu")}${won && v.reward ? btn("reward", "Watch ad for 15 bonus shards", "primary", v.ad) : ""}${v.ad ? '<p role="status">Waiting for advertisement…</p>' : ""}</div>`,
      );
    }
    if (screen === "error")
      contents = `<section class="panel"><span class="eyebrow">GRAPHICS UNAVAILABLE</span><h2>WebGL 2 required</h2><p>Enable hardware acceleration in your browser or open the game in a WebGL 2 compatible browser.</p>${btn("reload", "Reload", "primary")}</section>`;
    const full =
      screen === "home" || screen === "worlds" || screen === "levels";
    const resultScreen =
      screen === "win" || screen === "final" || screen === "fail";
    const won = screen === "win" || screen === "final";
    const confetti = won
      ? `<div class="confetti" aria-hidden="true">${Array.from(
          { length: 30 },
          (_, i) => {
            const x = (i * 31 + 10) % 96,
              y = (i * 17 + 8) % 75,
              angle = (i * 47) % 180;
            return `<i style="--x:${x}%;--y:${y}%;--angle:${angle}deg;--delay:${(i % 6) * 35}ms"></i>`;
          },
        ).join("")}</div>`
      : "";
    this.root.innerHTML = `<div class="veil ${full ? "scenic" : ""} ${resultScreen ? "result-veil" : ""}">${confetti}${contents}</div>`;
    const selectedTab = this.root.querySelector('[aria-current="true"]');
    selectedTab?.scrollIntoView({ block: "nearest", inline: "nearest" });
    this.root.classList.toggle("reduced", save.settings.reduced);
    const focus =
      this.root.querySelector<HTMLElement>(
        ".play-button, button.primary:not([disabled])",
      ) ?? this.root.querySelector<HTMLElement>("button:not([disabled])");
    focus?.focus({ preventScroll: true });
  }
  updateSound(muted: boolean, platformMuted: boolean) {
    const button = this.root.querySelector('[data-action="mute"]');
    if (!button) return;
    const silent = muted || platformMuted;
    button.setAttribute("aria-pressed", String(silent));
    button.setAttribute(
      "aria-description",
      platformMuted
        ? "Sound is muted by the platform."
        : silent
          ? "Sound is off."
          : "Sound is on.",
    );
    button.innerHTML = icon(silent ? "mute" : "sound");
  }
  updateDailyClock(now: Date) {
    const clock = this.root.querySelector<HTMLElement>("[data-daily-seed]");
    if (!clock || clock.dataset.dailySeed !== String(dailySeed(now)))
      return false;
    const remaining = dailyCountdown(now);
    if (clock.textContent !== remaining) clock.textContent = remaining;
    return true;
  }
  set(name: string, text: string) {
    if (this.last.get(name) === text) return;
    this.last.set(name, text);
    const el = this.root.querySelector(`[data-value="${name}"]`);
    if (el) el.textContent = text;
  }
  tick(v: View) {
    if (!this.hud) return;
    const s = v.sim,
      l = s.level;
    const meter = this.root.querySelector<HTMLElement>(".meter")!;
    const n = Math.round(s.noise);
    if (this.last.get("meter") !== String(n)) {
      this.last.set("meter", String(n));
      meter.style.setProperty("--noise", n + "%");
      meter.dataset.zone = n >= 75 ? "critical" : n >= 25 ? "warning" : "quiet";
      meter.setAttribute("aria-valuenow", String(n));
      meter.setAttribute(
        "aria-valuetext",
        n +
          "%, " +
          (n >= 75 ? "high noise" : n >= 25 ? "elevated noise" : "quiet"),
      );
      this.root.querySelector(".noise")?.classList.toggle("hot", n >= 55);
    }
    const g =
      s.guardians.find((g) => g.state === "Chasing") ??
      s.guardians.find((g) => g.state !== "Sleeping") ??
      s.guardians[0];
    this.set("noise", n + "%");
    this.set("guardian", "Guardian " + g.state.toLowerCase());
    this.set("count", `${s.collected} / ${l.treasures.length}`);
    this.set("wallet", String(v.save.coins));
    this.set("gold-progress", `${s.bonusCollected} / ${l.fork.bonus.length}`);
    this.set("decoys", String(s.decoys));
    const crystals = this.root.querySelector(".crystal-pill");
    if (crystals && crystals.classList.contains("goal-met") !== s.portal)
      crystals.classList.toggle("goal-met", s.portal);
    this.root.dataset.threat =
      g.state === "Chasing" || g.state === "Awake"
        ? "chase"
        : g.state === "Sleeping"
          ? "calm"
          : "alert";
    const hide = l.hides.some((p) => distance(p, s.player) < 0.64);
    const push = s.boxes.some((p) => distance(p, s.player) < 1.32);
    const interact = this.root.querySelector<HTMLButtonElement>(
      '[data-control="interact"]',
    );
    if (interact) {
      interact.hidden = !hide && !push && !s.hidden;
      const label = s.hidden ? "Leave" : hide ? "Hide" : "Push";
      const text = interact.querySelector("span")!;
      if (text.textContent !== label) {
        text.textContent = label;
        interact.setAttribute("aria-label", label);
        interact.querySelector("svg")!.outerHTML = icon(
          label === "Push" ? "crate" : label === "Leave" ? "door" : "hide",
        );
      }
    }
    const echo = this.root.querySelector<HTMLButtonElement>(
      '[data-control="decoy"]',
    );
    if (echo) echo.hidden = s.decoys === 0;
    const nearSurface = (tile: Level["tiles"][number]) =>
      distance(tile, s.player) < 1.06;
    const surface =
      l.tiles.find((tile) => {
        if (!isDanger(tile.kind) || !nearSurface(tile)) return false;
        const state = hazardState(tile, s.time);
        return state === "active" || state === "warning";
      }) ?? l.tiles.find(nearSurface);
    const phase =
      surface && isDanger(surface.kind) ? hazardState(surface, s.time) : null;
    const remaining = l.treasures.length - s.collected;
    let title =
        remaining === 1
          ? "Collect the final blue crystal"
          : `Collect ${remaining} more blue crystals`,
      hint = v.touchInput
        ? "Release Run to move quietly."
        : "Walk quietly near the guardian.";
    if (s.hidden) {
      title = "Hidden from the guardian";
      hint = "Move to leave the alcove.";
    } else if (surface && (phase === "warning" || phase === "active")) {
      title = phase === "active" ? "Trap active" : "Trap about to activate";
      hint = surfaceHelp[surface.kind];
    } else if (g.state === "Chasing" || g.state === "Awake") {
      title =
        g.state === "Chasing" ? "Escape the guardian" : "The giant is awake";
      hint = hide
        ? v.touchInput
          ? "Tap Hide in the lit alcove."
          : "Hide in the lit alcove."
        : "Break its line of sight or hide in an alcove.";
    } else if (l.n === 1 && l.mode === "story" && !s.collected) {
      title = "Move toward the first crystal";
      hint = v.touchInput
        ? "Drag the joystick. Blue crystals open the gate."
        : "Blue crystals open the gate.";
    } else if (s.portal) {
      title = "Exit unlocked";
      hint = "Cross the glowing arch to escape.";
    } else if (hide) {
      title = "A safe alcove";
      hint = v.touchInput
        ? "Tap Hide in the lit alcove."
        : "Hide in the alcove or move to leave.";
    } else if (push) {
      title = "Move the wooden crate";
      hint = v.touchInput
        ? "Tap Push to move the crate."
        : "Moving a crate makes noise.";
    } else if (g.state === "Partially awake") {
      title = "The giant is waking";
      hint = "Walk quietly and use cover before it sees Glim.";
    } else if (
      g.state === "Investigating" ||
      g.state === "Suspicious" ||
      g.state === "Restless" ||
      g.state === "Searching" ||
      g.cueUntil > s.time
    ) {
      title =
        g.state === "Searching" ? "Guardian searching" : "It heard something";
      hint = "Stay out of sight. Look for a lit hiding alcove.";
    } else if (l.n === 1 && s.collected === 1 && !s.broken.size) {
      title = "Watch your step";
      hint = v.touchInput
        ? "Release Run before crossing the glass."
        : "Sneak across the noisy glass.";
    } else if (l.mode === "story" && s.time < 5 && l.n >= 2 && l.n <= 4) {
      [title, hint] = [
        [
          "Pick a route",
          "Teal leads to cover. Gold marks the optional shortcut.",
        ],
        [
          "Glass alerts the giant",
          v.touchInput
            ? "Release Run before crossing glass."
            : "Sneak across the glass.",
        ],
        ["Use the lit alcoves", "Hide there when the giant starts searching."],
      ][l.n - 2];
    } else if (distance(s.player, l.fork.quiet[0]) < 1.65) {
      title = "Choose your route";
      hint = "Teal leads to cover. Gold crystals give bonus shards.";
    } else if (
      l.fork.shortcut.slice(1, -1).some((p) => distance(s.player, p) < 0.85)
    ) {
      title = "Bonus shortcut";
      hint = worldFeature[l.world].tip;
    } else if (l.world > 0 && s.time < 4) {
      title = themes[l.world][0];
      hint =
        l.mode === "story" && l.world === 5
          ? "Use the shaded opening or cross when the trap stops."
          : worldFeature[l.world].tip;
    } else if (l.decoys && s.decoys === l.decoys && s.time < 11) {
      title = "Draw the guardian away";
      hint = v.touchInput
        ? "Tap Echo to sound the distant stone."
        : "Use an Echo to draw the guardian away.";
    } else if (!s.portal && distance(l.exit, s.player) < 1.25) {
      title = "Portal sealed";
      hint = "Collect the required crystals to open the stone seal.";
    } else if (surface) {
      hint = surfaceHelp[surface.kind];
    }
    this.set("hint-title", title);
    this.set("hint", hint);
  }
  toast(message: string) {
    const toast = this.root.querySelector<HTMLElement>(".toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.setTimeout(() => {
      if (toast.textContent === message) toast.classList.remove("show");
    }, 2700);
  }
}
