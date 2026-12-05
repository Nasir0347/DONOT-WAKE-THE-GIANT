import {
  firstTutorial,
  tutorialCrystal,
  tutorialProgress,
  type TutorialStage,
  type TutorialStep,
} from "./tutorial";
import { Audio } from "./audio";
import { bindings, gameKeys, inputCode, matchesKey } from "./controls";
import {
  campaign,
  createLevel,
  dailySeed,
  key,
  type Point,
  type Level,
  type Mode,
} from "./levels";
import { Platform } from "./platform";
import {
  SaveStore,
  applyStoryReward,
  campaignCompleted,
  grantCampaignReward,
  joystickPreference,
  milestones,
  settleDailyAttempt,
  trackDailyAttempt,
  skins,
  unlocked,
  type Settings,
  type StoragePort,
} from "./save";
import {
  resumeSession,
  snapshotInterval,
  type Activity,
  type Session,
} from "./session";
import { GameScene } from "./scene";
import {
  catchDuration,
  escapeDuration,
  idle,
  score,
  Simulation,
  type Input,
} from "./simulation";
import { missionSelection, modeInfo, UI, type Screen, type View } from "./ui";
import "./styles.css";

import { RetryHints } from "./retry-hints";

const params = new URLSearchParams(location.search);
const channel =
  import.meta.env.MODE === "full"
    ? "full"
    : import.meta.env.MODE === "basic"
      ? "basic"
      : "standalone";
const platform = new Platform(channel);
const ui = new UI(document.querySelector<HTMLElement>("#interface")!);
const mount = document.querySelector<HTMLElement>("#scene")!;
const gameRoot = document.querySelector<HTMLElement>("#game")!;
const viewportNotice = document.querySelector<HTMLElement>("#viewport-notice")!;
let local: StoragePort | undefined;
if (channel === "standalone") {
  try {
    local = window.localStorage;
  } catch {
    /* storage disabled */
  }
}

function offerSaveReload(message: string, canRetry = false) {
  document.querySelector("#save-status")?.remove();
  const banner = document.createElement("aside");
  banner.id = "save-status";
  const notice = document.createElement("span");
  notice.setAttribute("role", "status");
  notice.textContent = message;
  const action = document.createElement("button");
  action.textContent = canRetry ? "Retry save" : "Reload";
  action.addEventListener("click", () => {
    if (canRetry) retrySave();
    else location.reload();
  });
  banner.append(notice, action);
  gameRoot.append(banner);
}

function warnBeforeLeaving(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = true;
}

const saves = new SaveStore(
  local,
  () =>
    offerSaveReload(
      saves.canRetryCloud
        ? "Progress is unsent. Keep this tab open and retry the save."
        : "Save unavailable. Reload to recover the last saved progress.",
      saves.canRetryCloud,
    ),
  (pending) => {
    if (pending) window.addEventListener("beforeunload", warnBeforeLeaving);
    else {
      window.removeEventListener("beforeunload", warnBeforeLeaving);
      document.querySelector("#save-status")?.remove();
    }
  },
);
function retrySave() {
  saves.retryPendingCloud();
}
window.addEventListener("online", retrySave);
const audio = new Audio(saves.value.settings);
const reviewTools =
  channel === "standalone" && import.meta.env.MODE !== "pages";
const diagnostics = reviewTools && params.has("metrics");
const cover = reviewTools && params.has("cover");
const coverVariant = cover
  ? Math.min(3, Math.max(0, Number(params.get("cover")) || 0))
  : 0;
let sim = new Simulation(campaign[0]);
let scene: GameScene;
let screen: Screen = "play";
let back: Screen = "home";
let controlsBack: Screen = "pause";
let selectedWorld = 0;
let selectedMission = 1;
let presentation: Simulation | undefined;
let previewCanvas: HTMLCanvasElement | null = null;
let previewAge = 0;
let previewSkin = 0;
let result: View["result"];
let retryHint: string | undefined;
const retries = new RetryHints();
let lastRun = { points: 0, time: 0, distance: 0 };
let totals = { ...lastRun };
let rewardUsed = false;
let ad = false;
let focusLost = document.hidden;
let running = false;
const coarsePointer = matchMedia("(any-pointer: coarse)");
let platformTouch = false;
let sawTouch = false;
const useTouchControls = () =>
  platformTouch ||
  coarsePointer.matches ||
  navigator.maxTouchPoints > 0 ||
  sawTouch;
let touch = useTouchControls();
let touchInput = touch;
let tutorial: TutorialStep | undefined;
let tutorialReplay = false;
let tutorialVictory = false;
let tutorialDistance = 0;
let tutorialTarget: Point | undefined;
function beginTutorial(replay = false) {
  tutorial = replay ? "move" : firstTutorial(saves.value, sim);
  tutorialReplay = replay;
  tutorialDistance = replay ? sim.distance : 0;
  tutorialTarget = undefined;
  tutorialVictory = false;
}
function updateTutorialDisplay() {
  ui.updateTutorial(
    tutorial,
    touchInput,
    saves.value.settings.floatingStick,
    sim.level.mode,
  );
}

let viewportBlocked = false;
let raf = 0;
let last = 0;
let accumulator = 0;
let hudTime = 0;
let firstPaint = 0;
let longTasks = 0;
const held = new Set<string>();
const pending = { jump: false, interact: false, decoy: false };
const runPointers = new Set<number>();
let joy:
  | {
      id: number;
      x: number;
      y: number;
      radius: number;
      el: HTMLElement;
      capture: HTMLElement;
    }
  | undefined;
let move = { x: 0, z: 0 };
const step = 1 / 60;
let activity: Activity = "campaign";
let sessionId = "";
let runId = "";
let trackedThrough = 0;
let sessionStarted = false;
let settled = false;
let adventureBack: Screen = "home";
let lastInterruption = -Infinity;
let qualityApplied: Settings["quality"] | undefined;
const view = (): View => ({
  sim,
  save: saves.value,
  screen,
  world: selectedWorld,
  mission: selectedMission,
  activity,
  previewSkin,
  result,
  retryHint,
  total: lastRun,
  reward: rewardAvailable(),
  ad,
  touch,
  touchInput,
  tutorial,
  tutorialVictory,
  platformMuted: audio.platformMute,
});
function rewardAvailable() {
  const level = sim.level;
  return (
    platform.ads &&
    !rewardUsed &&
    sim.outcome === "win" &&
    level.mode === "story" &&
    level.n % 5 === 0 &&
    level.n % 4 !== 0
  );
}
function resetInput() {
  held.clear();
  runPointers.clear();
  pending.jump = pending.interact = pending.decoy = false;
  releaseJoy();
}
function releaseJoy() {
  if (joy) {
    const { el, capture, id } = joy;
    joy = undefined;
    delete el.dataset.active;
    for (const key of ["--jx", "--jz", "--float-x", "--float-y"])
      el.style.removeProperty(key);
    if (capture.hasPointerCapture(id)) capture.releasePointerCapture(id);
  }
  move = { x: 0, z: 0 };
}
function drawUI() {
  if (scene && screen !== "error") {
    const mission = screen === "worlds" || screen === "levels";
    const level = mission
      ? campaign[selectedWorld * 10]
      : screen === "home"
        ? campaign[0]
        : sim.level;
    if (level !== sim.level) {
      if (presentation?.level !== level) presentation = new Simulation(level);
    } else presentation = undefined;
    if (scene.level !== level)
      scene.load(
        level,
        saves.value.settings.quality,
        skins[saves.value.skin].color,
      );
    scene.shot = mission
      ? "mission"
      : screen === "home"
        ? "home"
        : screen === "shop"
          ? "shop"
          : screen === "win" || screen === "final"
            ? "win"
            : screen === "fail"
              ? "fail"
              : "game";
    scene.setSkin(
      skins[screen === "shop" ? previewSkin : saves.value.skin].color,
    );
  }
  ui.render(view(), coverVariant);
  previewCanvas = ui.root.querySelector("canvas[data-scene-preview]");
  previewAge = 1;
}
let dailyClock: number | undefined;
function refreshDailyClock() {
  if (screen === "daily" && !ui.updateDailyClock(new Date())) drawUI();
}
function show(next: Screen, focusAction?: string) {
  if (dailyClock !== undefined) window.clearInterval(dailyClock);
  dailyClock =
    next === "daily" ? window.setInterval(refreshDailyClock, 1000) : undefined;
  if (next === "shop") previewSkin = saves.value.skin;
  screen = next;
  resetInput();
  platform.play(next === "play" && !viewportBlocked);
  drawUI();
  if (next === "play" && !touch) gameRoot.focus({ preventScroll: true });
  if (focusAction)
    ui.root
      .querySelector<HTMLElement>(`[data-action="${focusAction}"]`)
      ?.focus({ preventScroll: true });
  if (next === "win" || next === "final") {
    const x = scene.aspect < 0.95 ? -0.33 : -2.42;
    scene.effect({ type: "win", p: { x, z: 2.65 } });
  }
}
function settings() {
  audio.settings = saves.value.settings;
  audio.apply();
  scene.reduced = saves.value.settings.reduced;
  scene.allowShake = saves.value.settings.shake;
  if (qualityApplied !== saves.value.settings.quality) {
    qualityApplied = saves.value.settings.quality;
    scene.setQuality(qualityApplied);
  }
}
function trackTime(save: typeof saves.value) {
  const delta = Math.max(0, sim.time - trackedThrough);
  save.activeSeconds[sim.level.mode] += delta;
  if (sim.level.mode === "daily")
    trackDailyAttempt(save, sim.level.seed, sessionId, delta);
  if (activity === "replay") save.replaySeconds += delta;
  trackedThrough = sim.time;
}

function persistAttempt(force = false, stage?: TutorialStage) {
  if (!sessionStarted || cover || settled || sim.outcome) return;
  if (!force && sim.time - trackedThrough < snapshotInterval) return;
  if (
    (!stage || stage === saves.value.tutorial) &&
    sim.time === trackedThrough &&
    saves.value.sessions[sim.level.mode]?.id === sessionId &&
    (sim.level.mode !== "daily" ||
      saves.value.dailyStats[sim.level.seed]?.attemptId === sessionId)
  )
    return;
  const { mode, n, seed } = sim.level;
  const checkpoint = sim.snapshot();
  const session: Session = {
    schema: 1,
    id: sessionId,
    runId,
    mode,
    mission: n,
    seed,
    activity,
    total: totals,
    state: checkpoint,
  };
  saves.change((save) => {
    trackTime(save);
    if (stage) save.tutorial = stage;
    save.lastMode = mode;
    save.sessions[mode] = structuredClone(session);
  });
}

function load(
  level: Level,
  resetRun = true,
  nextActivity: Activity = "campaign",
  restored?: { sim: Simulation; session: Session },
) {
  if (resetRun) totals = { points: 0, time: 0, distance: 0 };
  sim = restored?.sim ?? new Simulation(level);
  beginTutorial();
  if (restored) totals = restored.session.total;
  activity = nextActivity;
  sessionId = restored?.session.id ?? crypto.randomUUID();
  runId = restored?.session.runId ?? (resetRun || !runId ? sessionId : runId);
  trackedThrough = sim.time;
  sessionStarted = true;
  settled = false;
  result = undefined;
  retryHint = undefined;
  rewardUsed = false;
  if (scene.level === level) scene.resetVisuals();
  else
    scene.load(
      level,
      saves.value.settings.quality,
      skins[saves.value.skin].color,
    );
  settings();
  accumulator = 0;
  hudTime = 0;
  scene.paint(sim, 1, false);
  persistAttempt(true);
  show(cover ? "cover" : "play");
}

function resumeMode(mode: Mode) {
  const session = saves.value.sessions[mode];
  if (!session) return false;
  const available = unlocked(saves.value);
  if (
    mode === "story" &&
    (session.mission > available ||
      (session.activity !== "campaign" && !campaignCompleted(saves.value)))
  )
    return false;
  const restored = resumeSession(session);
  if (!restored) return false;
  if (mode === "rush" && restored.level.n !== saves.value.rush) return false;
  if (sessionStarted && !settled && !sim.outcome && sessionId === session.id) {
    show("play");
  } else {
    load(restored.level, false, session.activity, { sim: restored, session });
  }
  return true;
}

function randomMission() {
  if (!campaignCompleted(saves.value)) return;
  const previous = saves.value.randomLast;
  const pick =
    (crypto.getRandomValues(new Uint32Array(1))[0] % (previous ? 99 : 100)) + 1;
  const next = previous && pick >= previous ? pick + 1 : pick;
  saves.value.randomLast = next;
  load(campaign[next - 1], true, "random");
}

function unlockAudio() {
  audio.unlock();
}
function chooseMode(mode: Mode, fromContinue = false) {
  if (unlocked(saves.value) < modeInfo[mode].unlock) return;
  if (mode === "daily" && !fromContinue) {
    show("daily");
    return;
  }
  if (resumeMode(mode)) return;
  if (mode === "story") {
    if (campaignCompleted(saves.value)) {
      show("endgame");
      return;
    }
    load(campaign[unlocked(saves.value) - 1]);
    return;
  }
  if (mode === "daily") {
    show("daily");
    return;
  }
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  load(createLevel(mode === "rush" ? saves.value.rush : 1, mode, seed));
}
function finish() {
  if (screen !== "play" || !sim.outcome || settled) return;
  settled = true;
  const stats = score(sim);
  const walletBefore = saves.value.coins;
  const l = sim.level;
  const dailyPreviousBest = saves.value.daily[l.seed];
  let daily: NonNullable<View["result"]>["daily"];
  lastRun = {
    points: totals.points + stats.points,
    time: totals.time + stats.time,
    distance: totals.distance + sim.distance,
  };
  const won = sim.outcome === "win";
  tutorialVictory = won && tutorial !== undefined;
  retryHint = retries.record(l, sim.failureCause);
  const best =
    l.mode === "endless" && lastRun.points > saves.value.endless.points;
  saves.change((s) => {
    trackTime(s);
    if (tutorialVictory && !tutorialReplay) s.tutorial = "complete";
    if (s.sessions[l.mode]?.id === sessionId) delete s.sessions[l.mode];
    s.lastMode = l.mode;
    if (l.mode === "daily") {
      const settlement = settleDailyAttempt(
        s,
        l.seed,
        sessionId,
        won,
        stats.points,
        stats.coins,
      );
      daily = {
        previousBest: dailyPreviousBest,
        best: s.daily[l.seed],
        settlement,
      };
    }
    if (l.mode === "endless") {
      s.endlessBestTime = Math.max(s.endlessBestTime, Math.floor(lastRun.time));
      s.endlessBestChamber = Math.max(s.endlessBestChamber, l.n);
      if (!won) s.endlessRuns++;
    }
    if (won) {
      if (l.mode === "story") {
        applyStoryReward(s, l.n, stats.stars, stats.coins);
        if (l.n === 1) s.intro = true;
        grantCampaignReward(s);
        if (activity === "replay") s.replayNext = l.n < 100 ? l.n + 1 : 0;
      } else if (l.mode === "rush") {
        if (l.n >= s.rush) {
          s.coins += stats.coins;
          s.rush = l.n + 1;
        }
      } else if (l.mode === "endless") {
        s.coins += stats.coins;
      }
      for (const achievement of milestones(s, l, stats.stars))
        sim.award(achievement);
    }
    if (won && (l.mode === "endless" || l.mode === "rush") && l.n < 9999) {
      const next = createLevel(l.n + 1, l.mode, l.seed);
      s.sessions[l.mode] = {
        schema: 1,
        id: crypto.randomUUID(),
        runId,
        mode: l.mode,
        mission: next.n,
        seed: next.seed,
        activity: "campaign",
        total: lastRun,
        state: new Simulation(next).snapshot(),
      };
    }
    s.medals = [...new Set([...s.medals, ...sim.awards])];
    if (best)
      s.endless = {
        points: lastRun.points,
        time: Math.floor(lastRun.time),
        distance: Math.floor(lastRun.distance),
      };
  });
  const walletAfter = saves.value.coins;
  result = {
    ...stats,
    coins: walletAfter - walletBefore,
    walletBefore,
    walletAfter,
    daily,
  };
  if (won && l.mode === "story") {
    platform.progress(Object.keys(saves.value.stars).length);
    if ((l.n === 10 || l.n === 100) && result.coins > 0) platform.happy();
  }
  if (best && l.n > 3 && !won) platform.happy();
  if (result.coins > 0) audio.coins();
  show(
    won
      ? l.mode === "story" && l.n === 100 && campaignCompleted(saves.value)
        ? "final"
        : "win"
      : "fail",
  );
}
async function advertise(kind: "midgame" | "rewarded") {
  if (ad || !platform.ads) return false;
  ad = true;
  drawUI();
  const ok = await platform.request(kind, (mute) => {
    audio.adMute = mute;
    audio.apply();
  });
  ad = false;
  if (!platform.ads) drawUI();
  return ok;
}
async function action(value: string) {
  if (
    viewportBlocked ||
    (screen === "play" && sim.catching && sim.catching.age < catchDuration)
  )
    return;
  if (value === "reload") {
    location.reload();
    return;
  }
  if (!running || ad) return;
  if (value === "mute") {
    const newMute = !saves.value.settings.mute;
    saves.change((s) => {
      s.settings.mute = newMute;
    });
    audio.apply();
    ui.updateSound(newMute, audio.platformMute);
    return;
  }
  if (value === "pause" && screen === "play") {
    persistAttempt(true);
    show("pause");
    return;
  }
  if (value === "continue") {
    const mode = saves.value.lastMode ?? "story";
    chooseMode(mode, true);
    return;
  }
  if (value === "endgame" && campaignCompleted(saves.value)) {
    show("endgame");
    return;
  }
  if (value === "random") {
    randomMission();
    return;
  }
  if (value === "replay-adventure" && campaignCompleted(saves.value)) {
    if (
      saves.value.sessions.story?.activity === "replay" &&
      resumeMode("story")
    )
      return;
    const next = saves.value.replayNext || 1;
    saves.value.replayNext = next;
    load(campaign[next - 1], true, "replay");
    return;
  }
  if (value === "mastery" && campaignCompleted(saves.value)) {
    const target = campaign.find((level) => saves.value.stars[level.n] < 3);
    if (target) load(target, true, "mastery");
    return;
  }
  if (
    value === "new-endless" &&
    unlocked(saves.value) >= modeInfo.endless.unlock
  ) {
    load(
      createLevel(1, "endless", crypto.getRandomValues(new Uint32Array(1))[0]),
    );
    return;
  }
  if (value === "resume") {
    show("play");
    return;
  }
  if (value === "restart") {
    persistAttempt(true);
    const l = sim.level;
    if (l.mode === "daily" && l.seed !== dailySeed()) show("daily");
    else if (l.mode === "endless" && (screen === "fail" || screen === "win"))
      load(
        createLevel(
          1,
          "endless",
          crypto.getRandomValues(new Uint32Array(1))[0],
        ),
      );
    else if (l.mode === "rush" && screen === "win")
      load(createLevel(saves.value.rush, "rush", l.seed));
    else load(l, l.mode !== "endless", activity);
    return;
  }
  if (value === "controls") {
    if (screen === "play") persistAttempt(true);
    controlsBack = screen;
    show("controls");
    return;
  }
  if (value === "tutorial-skip" && tutorial) {
    if (!tutorialReplay) persistAttempt(true, "skipped");
    tutorial = undefined;
    updateTutorialDisplay();
    return;
  }
  if (value === "tutorial-replay" && screen === "controls") {
    if (!sessionStarted || settled || sim.outcome) {
      if (!resumeMode("story")) load(campaign[0]);
    }
    beginTutorial(!tutorial || tutorialReplay);
    show("play");
    return;
  }
  if (value === "close-controls") {
    show(controlsBack, "controls");
    return;
  }
  if (value === "settings") {
    back = screen;
    show("settings");
    return;
  }
  if (value === "return") {
    show(back, "settings");
    return;
  }
  if (value === "home") {
    if (screen === "pause" || screen === "controls") persistAttempt(true);
    show("home");
    return;
  }
  if (value === "adventure-back") {
    if (screen === "levels") show("worlds", "world:" + selectedWorld);
    else show(adventureBack, "worlds");
    return;
  }
  if (value === "worlds") {
    adventureBack =
      screen === "pause" || screen === "endgame" ? screen : "home";
    selectedMission = unlocked(saves.value);
    selectedWorld = Math.floor((selectedMission - 1) / 10);
    show("worlds");
    return;
  }
  if (value === "mission-play") {
    if (
      Math.floor((selectedMission - 1) / 10) === selectedWorld &&
      selectedMission <= unlocked(saves.value)
    )
      load(campaign[selectedMission - 1]);
    return;
  }
  if (
    value === "modes" ||
    value === "shop" ||
    value === "achievements" ||
    value === "credits"
  ) {
    show(value);
    return;
  }
  if (value === "daily-play") {
    chooseDaily();
    return;
  }
  if (value === "reward" && rewardAvailable()) {
    if (await advertise("rewarded")) {
      rewardUsed = true;
      saves.change((s) => {
        s.coins += 15;
      });
      if (result) {
        result.walletAfter = saves.value.coins;
        result.coins = result.walletAfter - result.walletBefore;
      }
    }
    drawUI();
    return;
  }
  if (value === "next" && sim.outcome === "win") {
    const l = sim.level;
    if (
      l.mode === "story" &&
      l.n >= 4 &&
      l.n % 4 === 0 &&
      sim.time >= 4 &&
      performance.now() - lastInterruption > 180000 &&
      platform.ads
    ) {
      lastInterruption = performance.now();
      await advertise("midgame");
    }
    if (l.mode === "story" && activity === "random") randomMission();
    else if (l.mode === "story" && l.n < 100)
      load(campaign[l.n], true, activity);
    else if (l.mode === "endless" || l.mode === "rush") resumeMode(l.mode);
    return;
  }
  const [prefix, id] = value.split(":");
  const n = Number(id);
  if (prefix === "world" && Number.isInteger(n) && n >= 0 && n < 10) {
    selectedWorld = n;
    const first = n * 10 + 1,
      highest = unlocked(saves.value);
    selectedMission = highest >= first ? Math.min(first + 9, highest) : 0;
    show("levels");
  }
  if (
    prefix === "select" &&
    campaign[n - 1] &&
    Math.floor((n - 1) / 10) === selectedWorld &&
    n <= unlocked(saves.value)
  ) {
    selectedMission = n;
    ui.root.querySelectorAll(".mission-tile").forEach((tile) => {
      const selected = tile.getAttribute("data-action") === "select:" + n;
      tile.classList.toggle("selected", selected);
      tile.setAttribute("aria-pressed", String(selected));
    });
    ui.root.querySelector<HTMLButtonElement>(
      '[data-action="mission-play"]',
    )!.disabled = false;
    ui.set("mission-selection", missionSelection(n, saves.value.coins));
  }
  if (prefix === "mode" && Object.hasOwn(modeInfo, id)) chooseMode(id as Mode);
  if (prefix === "preview" && skins[n] && screen === "shop") {
    previewSkin = n;
    const preview = ui.root.querySelector<HTMLElement>(".skin-preview")!;
    preview.style.setProperty(
      "--world",
      "#" + skins[n].color.toString(16).padStart(6, "0"),
    );
    preview.querySelector("strong")!.textContent = skins[n].name;
    scene.setSkin(skins[n].color);
    previewAge = 1;
  }
  if (prefix === "skin") {
    const wasOwned = saves.value.owned.includes(n);
    if (!saves.purchase(n)) return;
    if (!wasOwned) audio.event({ type: "skin", p: sim.player });
    previewSkin = n;
    scene.setSkin(skins[n].color);
    drawUI();
  }
}
function chooseDaily() {
  if (unlocked(saves.value) >= modeInfo.daily.unlock && !resumeMode("daily"))
    load(createLevel(1, "daily", dailySeed()));
}
ui.root.addEventListener("click", (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>(
    "[data-action]",
  );
  if (button && !button.disabled) {
    unlockAudio();
    audio.click();
    void action(button.dataset.action!);
    if (screen === "play" && !touch && e.detail > 0)
      gameRoot.focus({ preventScroll: true });
  }
});
ui.root.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  const k = el.dataset.setting as keyof Settings | undefined;
  if (!k) return;
  saves.change((s) => {
    if (k === "quality") s.settings.quality = el.value as Settings["quality"];
    else if (k === "music" || k === "effects") s.settings[k] = Number(el.value);
    else if (k === "stickSize")
      s.settings[k] = joystickPreference(Number(el.value), 80, 120);
    else if (k === "stickSensitivity")
      s.settings[k] = joystickPreference(Number(el.value), 60, 150);
    else s.settings[k] = el.checked;
  });
  settings();
});

window.addEventListener("keydown", (e) => {
  if (viewportBlocked) return;
  if (screen === "play" && sim.catching && sim.catching.age < catchDuration) {
    if (gameKeys.has(inputCode(e))) e.preventDefault();
    return;
  }
  const code = inputCode(e);
  if (
    !running ||
    !gameKeys.has(code) ||
    e.isComposing ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    (e.target instanceof Element &&
      e.target.closest("input, select, textarea, [contenteditable=true]"))
  )
    return;
  if (
    code === "Escape" &&
    (channel !== "standalone" || document.fullscreenElement)
  )
    return;
  if (code === "Escape" || matchesKey("pause", code)) {
    if (screen === "play" || screen === "pause") {
      e.preventDefault();
      if (!e.repeat) void action(screen === "play" ? "pause" : "resume");
    }
    return;
  }
  noteInput(false);
  if (
    matchesKey("controls", code) &&
    (screen === "play" || screen === "controls")
  ) {
    e.preventDefault();
    if (!e.repeat)
      void action(screen === "play" ? "controls" : "close-controls");
    return;
  }
  if (screen !== "play") return;
  if (code === "Space" && (e.target as HTMLElement | null)?.closest("button"))
    return;
  e.preventDefault();
  unlockAudio();
  held.add(code);
  if (e.repeat) return;
  if (matchesKey("interact", code)) pending.interact = true;
  if (matchesKey("echo", code)) {
    if (sim.decoys) pending.decoy = true;
    else
      ui.toast(
        sim.level.decoys
          ? "No echoes left in this chamber."
          : "Echo is available in later chambers.",
      );
  }
  if (matchesKey("jump", code)) {
    if (sim.level.jump) pending.jump = true;
    else ui.toast("Jump unlocks in Level 3.");
  }
  if (matchesKey("restart", code)) void action("restart");
});
window.addEventListener("keyup", (e) => held.delete(inputCode(e)));
function visibility() {
  if (document.hidden && screen === "play") {
    if (sim.outcome) finish();
    else persistAttempt(true);
  }
  focusLost = document.hidden;
  if (!focusLost) refreshDailyClock();
  resetInput();
  audio.background = focusLost;
  audio.apply();
  last = 0;
  accumulator = 0;
}
document.addEventListener("visibilitychange", visibility);
window.addEventListener("pagehide", () => {
  if (screen === "play") {
    if (sim.outcome) finish();
    else persistAttempt(true);
  }
});
window.addEventListener("blur", () => {
  resetInput();
  audio.background = true;
  audio.apply();
});
window.addEventListener("focus", () => {
  audio.background = document.hidden;
  audio.apply();
});
mount.addEventListener("pointerdown", () => {
  if (running && screen === "play" && !touch)
    gameRoot.focus({ preventScroll: true });
});
function noteInput(isTouch: boolean) {
  if (touchInput === isTouch) return;
  touchInput = isTouch;
  ui.root.dataset.input = isTouch ? "touch" : "keyboard";
  updateTutorialDisplay();
}
gameRoot.addEventListener(
  "pointerdown",
  (event) => noteInput(event.pointerType === "touch"),
  { capture: true, passive: true },
);
window.addEventListener("pointerdown", unlockAudio, { passive: true });
function refreshInputMode() {
  const next = useTouchControls();
  if (touch === next) return;
  touch = next;
  resetInput();
  if (running) drawUI();
}
coarsePointer.addEventListener("change", refreshInputMode);
gameRoot.addEventListener("pointerup", (event) => {
  if (event.pointerType !== "touch" || sawTouch) return;
  sawTouch = true;
  if (!touch) window.setTimeout(refreshInputMode, 0);
});
window.addEventListener("touchend", unlockAudio, { passive: true });
function syncViewport() {
  const tooSmall = gameRoot.clientWidth < 320 || gameRoot.clientHeight < 240;
  if (tooSmall === viewportBlocked) return;
  viewportBlocked = tooSmall;
  viewportNotice.hidden = !tooSmall;
  ui.root.inert = tooSmall;
  resetInput();
  last = 0;
  accumulator = 0;
  if (running && screen === "play") {
    if (tooSmall) persistAttempt(true);
    platform.play(!tooSmall);
  }
}
if (typeof ResizeObserver === "function")
  new ResizeObserver(syncViewport).observe(gameRoot);
else window.addEventListener("resize", syncViewport);
syncViewport();
function resetTouchOnResize() {
  if (joy || runPointers.size) resetInput();
}
window.addEventListener("resize", resetTouchOnResize);
window.visualViewport?.addEventListener("resize", resetTouchOnResize);
window.screen.orientation?.addEventListener("change", resetTouchOnResize);
function setJoy(e: PointerEvent) {
  if (!joy || e.pointerId !== joy.id) return;
  const dx = e.clientX - joy.x,
    dz = e.clientY - joy.y,
    distance = Math.hypot(dx, dz);
  const deadZone = joy.radius * 0.1;
  const strength = Math.min(
    1,
    Math.max(
      0,
      ((distance - deadZone) / (joy.radius * 0.48)) *
        (saves.value.settings.stickSensitivity / 100),
    ),
  );
  const scale = distance ? strength / distance : 0;
  move = { x: dx * scale, z: dz * scale };
  const travel = joy.radius * 0.48;
  joy.el.style.setProperty("--jx", move.x * travel + "px");
  joy.el.style.setProperty("--jz", move.z * travel + "px");
}
ui.root.addEventListener("pointerdown", (e) => {
  if (screen !== "play") return;
  const target = e.target as HTMLElement;
  const control = target.closest<HTMLButtonElement>("[data-control]");
  const floating = touch && saves.value.settings.floatingStick;
  const joystick = floating
    ? e.pointerType === "touch" &&
      !target.closest(
        "button, input, select, textarea, a, summary, [role=button], .hud-pill, .toast, .veil",
      )
      ? ui.root.querySelector<HTMLElement>(".joystick")
      : null
    : target.closest<HTMLElement>(".joystick");
  if (joystick && !joy) {
    e.preventDefault();
    const b = joystick.getBoundingClientRect();
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const capture = floating ? ui.root : joystick;
    if (floating) {
      const bounds = ui.root.getBoundingClientRect();
      const dock = joystick.closest(".touch")!.getBoundingClientRect();
      const topInset =
        parseFloat(getComputedStyle(ui.root.querySelector(".game-hud")!).top) ||
        0;
      const bottomInset = bounds.bottom - dock.bottom;
      const viewport = window.visualViewport;
      const left = Math.max(dock.left, viewport?.offsetLeft ?? 0);
      const top = Math.max(bounds.top + topInset, viewport?.offsetTop ?? 0);
      const right = Math.min(
        dock.right,
        (viewport?.offsetLeft ?? 0) + (viewport?.width ?? innerWidth),
      );
      const bottom = Math.min(
        bounds.bottom - bottomInset,
        (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight),
      );
      const x = Math.max(
        left + b.width / 2,
        Math.min(right - b.width / 2, e.clientX),
      );
      const y = Math.max(
        top + b.height / 2,
        Math.min(bottom - b.height / 2, e.clientY),
      );
      joystick.style.setProperty("--float-x", x - cx + "px");
      joystick.style.setProperty("--float-y", y - cy + "px");
      joystick.dataset.active = "true";
    }
    joy = {
      id: e.pointerId,
      x: floating ? e.clientX : cx,
      y: floating ? e.clientY : cy,
      radius: Math.min(b.width, b.height) / 2,
      el: joystick,
      capture,
    };
    capture.setPointerCapture(e.pointerId);
    setJoy(e);
  }
  if (control) {
    e.preventDefault();
    control.setPointerCapture(e.pointerId);
    const key = control.dataset.control;
    if (key === "sprint") runPointers.add(e.pointerId);
    if (key === "jump" || key === "decoy" || key === "interact")
      pending[key] = true;
  }
});
ui.root.addEventListener("pointermove", setJoy);
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  ui.root.addEventListener(event, (e) => {
    const id = (e as PointerEvent).pointerId;
    runPointers.delete(id);
    if (joy?.id === id) releaseJoy();
  });
function controls(): Input {
  const pressed = (action: keyof typeof bindings) =>
    bindings[action].codes.some((code) => held.has(code));
  return {
    ...idle,
    ...pending,
    x: move.x + Number(pressed("right")) - Number(pressed("left")),
    z: move.z + Number(pressed("down")) - Number(pressed("up")),
    sprint: pressed("run") || runPointers.size > 0,
    sneak: pressed("sneak"),
  };
}
function frame(now: number) {
  raf = requestAnimationFrame(frame);
  if (focusLost || viewportBlocked) return;
  const elapsed = last ? (now - last) / 1000 : 0;
  last = now;
  const dt = Math.min(0.045, elapsed);
  const playing = screen === "play";
  if (playing) {
    accumulator += Math.min(0.25, elapsed);
    while (accumulator >= step) {
      sim.update(step, controls());
      pending.interact = pending.decoy = pending.jump = false;
      accumulator -= step;
    }
    const saveEvent = sim.events.some(
      (event) =>
        event.type === "collect" ||
        event.type === "bonus" ||
        event.type === "portal",
    );
    let stage: TutorialStep | undefined;
    if (tutorial && !sim.outcome) {
      const next = tutorialProgress(tutorial, sim, tutorialDistance);
      if (next !== tutorial) {
        tutorial = next;
        tutorialTarget = undefined;
        if (!tutorialReplay) stage = next;
        updateTutorialDisplay();
      }
      if (
        tutorial === "crystals" &&
        (hudTime + elapsed > 0.065 || stage) &&
        (!tutorialTarget || !sim.remaining.has(key(tutorialTarget)))
      )
        tutorialTarget = tutorialCrystal(sim);
    }
    persistAttempt(saveEvent || !!stage, stage);
    for (const e of sim.events) {
      scene.effect(e);
      if (e.type !== "win") audio.event(e, sim.player);
      if (e.text) ui.toast(e.text);
    }
    sim.events.length = 0;
    const threat = Math.max(
      ...sim.guardians.map((g) =>
        g.state === "Chasing"
          ? 3
          : g.state === "Awake" ||
              g.state === "Searching" ||
              g.state === "Partially awake"
            ? 2
            : g.state === "Sleeping" || g.state === "Returning to sleep"
              ? 0
              : 1,
      ),
    );
    audio.update(
      threat,
      sim.level.world,
      sim.portal,
      sim.guardians.some((guardian) => guardian.state === "Sleeping"),
    );
    hudTime += elapsed;
    if (hudTime > 0.065) {
      hudTime = 0;
      ui.tick(view());
    }
    if (
      sim.outcome &&
      (!sim.catching || sim.catching.age >= catchDuration) &&
      (sim.outcome !== "win" || sim.escapeAge >= escapeDuration)
    ) {
      if (sim.outcome === "win")
        audio.event({ type: "win", p: sim.player }, sim.player);
      finish();
    }
  }
  if (screen === "home") audio.update(0, 0, false);
  scene.paint(presentation ?? sim, dt, playing, elapsed);
  if (screen === "play" && tutorial) {
    const target =
      tutorial === "move"
        ? sim.player
        : tutorial === "crystals"
          ? tutorialTarget
          : tutorial === "quiet"
            ? sim.guardians[0]?.pos
            : sim.level.exit;
    ui.positionTutorialMarker(
      target &&
        scene.projectTutorialTarget(
          target,
          tutorial === "quiet" ? 3.6 : tutorial === "portal" ? 2.1 : 1.12,
        ),
    );
  }
  if (previewCanvas && (previewAge += elapsed) > 0.19) {
    scene.copyPreview(
      previewCanvas,
      previewCanvas.dataset.scenePreview ?? "world",
    );
    previewAge = 0;
  }
  if (!firstPaint) firstPaint = performance.now();
}
async function start() {
  const mark = (name: string) => {
    if (diagnostics) performance.mark("dwg:" + name);
  };
  mark("sdk-start");
  let sdkArrivedLate = false;
  const sdkReady = platform
    .initialize(
      (mute) => {
        audio.platformMute = mute;
        ui.updateSound(saves.value.settings.mute, mute);
        audio.apply();
      },
      () => {
        sdkArrivedLate = true;
        offerSaveReload(
          "CrazyGames is ready. Reload to restore saved progress. This session’s unsaved progress cannot transfer.",
        );
      },
    )
    .then(() => mark("sdk-ready"));
  try {
    mark("renderer-start");
    scene = new GameScene(mount);
    mark("renderer-ready");
  } catch {
    screen = "error";
    drawUI();
    return;
  }
  await sdkReady;
  platform.setLoading(true);
  saves.connect(platform.sdk?.data);
  if (!saves.value.campaignReward && campaignCompleted(saves.value))
    saves.change(grantCampaignReward);
  if (channel !== "standalone" && !platform.sdk?.data && !sdkArrivedLate)
    offerSaveReload(
      "CrazyGames save is unavailable. Progress in this session stays in this tab.",
    );

  platform.sdk?.user?.addAuthListener?.(() => {
    saves.suspendCloud();
    offerSaveReload(
      "CrazyGames sign-in changed. Reload to continue with your account.",
    );
  });
  const device = platform.sdk?.user?.systemInfo?.device?.type?.toLowerCase();
  if (device === "mobile" || device === "tablet" || device === "desktop")
    platformTouch = device !== "desktop";
  touch = useTouchControls();
  scene.cover = cover;
  scene.coverVariant = coverVariant;
  if (diagnostics) {
    if (params.has("diagnostic")) {
      const panel = document.createElement("output");
      panel.id = "device-diagnostics";
      gameRoot.append(panel);
      window.setInterval(() => {
        const { fps, p95, calls, triangles, pixelRatio } = scene.stats();
        panel.textContent =
          "Startup " +
          Math.round(firstPaint) +
          " ms · " +
          fps.toFixed(1) +
          " FPS · p95 " +
          p95.toFixed(1) +
          " ms · " +
          calls +
          " draws · " +
          triangles +
          " triangles · DPR " +
          pixelRatio.toFixed(2);
      }, 1000);
    }
    if (PerformanceObserver.supportedEntryTypes.includes("longtask"))
      new PerformanceObserver((list) => {
        longTasks += list.getEntries().length;
      }).observe({ entryTypes: ["longtask"] });
    Object.assign(window, {
      gameMetrics: () => ({
        ...scene.stats(),
        cameraAspect: scene.camera.aspect,
        firstPaint,
        catchAge: sim.catching?.age ?? null,
        catchVisual:
          screen === "play" && sim.catching
            ? scene.catchStats(sim.guardians.indexOf(sim.catching.guardian))
            : null,
        grip: scene.gripEngaged,
        torch: scene.torchVisible,
        longTasks,
        x: sim.player.x,
        z: sim.player.z,
        height: sim.height,
        hidden: sim.hidden,
        decoys: sim.decoys,
        collected: sim.collected,
        firstBox: sim.boxes[0],
        n: sim.level.n,
        screen,
        elapsed: sim.time,
        noise: sim.noise,
      }),
    });
  }
  const n = cover
    ? Math.max(1, Math.min(100, Number(params.get("level")) || 1))
    : unlocked(saves.value);
  sim = new Simulation(campaign[n - 1]);
  mark("geometry-start");
  scene.load(
    sim.level,
    saves.value.settings.quality,
    skins[saves.value.skin].color,
  );
  if (cover) {
    sim.player.x = coverVariant === 1 ? -0.45 : 0.75;
    sim.player.z = -0.42;
    scene.reduced = true;
  }
  mark("geometry-ready");
  settings();
  mark("first-render-start");
  scene.paint(sim, 1, false);
  firstPaint = performance.now();
  mark("first-render-ready");
  platform.setLoading(false);
  running = true;
  if (cover || saves.value.intro || saves.value.lastMode)
    show(cover ? "cover" : "home");
  else {
    sessionStarted = true;
    sessionId = crypto.randomUUID();
    runId = sessionId;
    beginTutorial();
    show("play");
  }
  if (
    (import.meta.env.DEV || import.meta.env.MODE === "visualqa") &&
    params.has("visual-review")
  ) {
    void import("./visual-review").then(({ installVisualReview }) =>
      installVisualReview({ load, current: () => sim, show, scene }),
    );
  }
  platform.progress(Object.keys(saves.value.stars).length);
  raf = requestAnimationFrame(frame);
  let interrupted: Screen = screen;
  scene.renderer.domElement.addEventListener("webglcontextlost", (e) => {
    interrupted = screen;
    e.preventDefault();
    cancelAnimationFrame(raf);
    running = false;
    show("error");
  });
  scene.renderer.domElement.addEventListener("webglcontextrestored", () => {
    last = 0;
    accumulator = 0;
    running = true;
    show(interrupted);
    raf = requestAnimationFrame(frame);
  });
}
void start();
