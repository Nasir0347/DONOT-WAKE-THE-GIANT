import { campaign, dailySeed, distance, themes, type Mode } from "./levels";
import { medalDetails, skins, unlocked, type Save } from "./save";
import type { Simulation } from "./simulation";
const paths: Record<string, string> = {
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
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M4 15v5h5"/>',
};
export const icon = (name: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.spark}</svg>`;
const btn = (action: string, label: string, kind = "", disabled = false) =>
  `<button class="btn ${kind}" data-action="${action}" ${disabled ? "disabled" : ""}>${label}</button>`;
const pad = (n: number) => String(n).padStart(2, "0");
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
  | "error"
  | "cover";
export type View = {
  sim: Simulation;
  save: Save;
  screen: Screen;
  world: number;
  previewSkin: number;
  result?: { stars: number; coins: number; quiet: number; points: number };
  total: { points: number; time: number; distance: number };
  reward: boolean;
  ad: boolean;
  touch: boolean;
};
const worldColor = (i: number) =>
  "#" + themes[i][3].toString(16).padStart(6, "0");
function wrap(title: string, label: string, body: string, back = "home") {
  return `<section class="panel" aria-label="${title}"><div class="panel-top"><span class="eyebrow">${label}</span>${btn(back, "← Back", "plain")}</div><h2>${title}</h2>${body}</section>`;
}
const logo = (large = false) =>
  `<div class="wordmark ${large ? "wordmark-large" : ""}"><span>DON’T WAKE</span><strong>THE GIANT<span>.</span></strong></div>`;
export class UI {
  last = new Map<string, string>();
  hud = false;
  constructor(public root: HTMLElement) {}
  render(v: View, variant = 0) {
    this.last.clear();
    this.hud = v.screen === "play";
    const { screen, sim, save } = v;
    const l = sim.level;
    const stage = ((l.n - 1) % 10) + 1;
    this.root.dataset.screen = screen;
    this.root.dataset.touch = String(v.touch);
    this.root.classList.toggle("left", save.settings.left);
    if (screen === "cover") {
      this.root.innerHTML = `<div class="cover cover-${variant}">${variant === 3 ? "" : logo(true)}</div>`;
      return;
    }
    if (screen === "play") {
      this.root.innerHTML = `<header class="topbar"><div class="brand"><span class="brand-icon">${icon("eye")}</span>${logo()}</div><div class="top-actions"><button class="icon-button" data-action="mute" aria-label="Toggle sound" aria-pressed="${save.settings.mute}">${icon(save.settings.mute ? "mute" : "sound")}</button><button class="icon-button pause-button" data-action="pause" aria-label="Pause game">${icon("pause")}<span>Pause</span></button></div></header>
   <aside class="play-sidebar"><div class="chapter"><span class="chapter-mark">${icon("compass")}</span><span>WORLD ${pad(l.world + 1)} <i></i> ${l.mode === "story" ? "CHAMBER " + pad(stage) : modeInfo[l.mode].title.toUpperCase()}</span></div>
   <h1>${themes[l.world][0]}</h1><p class="level-name">${l.name}</p>
   <div class="mission"><div class="card-title"><span>${icon("gem")} TREASURE</span><strong data-value="count">0 / ${l.treasures.length}</strong></div>
   <div class="crystal-track">${l.treasures.map((_, i) => `<span data-crystal="${i}">${icon("gem")}</span>`).join("")}</div>
   <p data-value="objective">Collect the golden crystals.</p></div>
   <div class="mission noise"><div class="card-title"><span>${icon("sound")} NOISE LEVEL</span><strong data-value="noise">0%</strong></div>
   <div class="meter" role="progressbar" aria-label="Chamber noise" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>
   <div class="meter-labels"><span>QUIET</span><span>CRITICAL</span></div>
   <div class="guardian-status" role="status">${icon("moon")}<span data-value="guardian">Guardian sleeping</span></div></div>
   <div class="decoys" ${l.decoys ? "" : "hidden"}>${icon("spark")} <span data-value="decoys"></span></div>
   </aside><div class="stage-caption"><span></span><span data-value="zone">GUARDIAN AT REST</span></div>
   <div class="hint" role="status"><span>${icon("spark")}</span><div><strong data-value="hint-title"></strong><small data-value="hint"></small></div></div>
   <footer class="controls"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</span><span><kbd>Shift</kbd> Sprint</span><span><kbd>C</kbd> Sneak</span><span><kbd>E</kbd> Interact</span>${l.jump ? "<span><kbd>Space</kbd> Jump</span>" : ""}${l.decoys ? "<span><kbd>Q</kbd> Decoy</span>" : ""}</footer>
   <button class="icon-button quick-restart" data-action="restart" aria-label="Restart chamber">${icon("restart")}</button>
   <div class="touch"><div class="joystick" aria-label="Movement joystick"><span></span></div><div class="touch-actions"><button data-control="sprint" aria-label="Hold to sprint">Run</button><button data-control="interact" aria-label="Interact">Use</button>${l.jump ? '<button data-control="jump" aria-label="Jump">Jump</button>' : ""}${l.decoys ? '<button data-control="decoy" aria-label="Decoy">Echo</button>' : ""}</div></div>
   <div class="toast" aria-live="polite"></div>`;
      this.tick(v);
      return;
    }
    const stars = Object.values(save.stars).reduce((a, b) => a + b, 0);
    let contents = "";
    const main = `<div class="menu-actions">${btn("continue", `Continue adventure ${icon("arrow")}`, "primary")}${btn("worlds", "Worlds")}${btn("modes", "Game modes")}${btn("shop", "Glim skins")}${btn("achievements", "Achievements")}${btn("settings", "Settings")}${btn("credits", "Credits & privacy", "plain")}</div>`;
    if (screen === "home")
      contents = `<section class="panel hero"><span class="eyebrow">${icon("eye")} THE GUARDIAN CHAMBERS</span>${logo(true)}<p class="lead">One Wrong Move. It's Awake.</p><p class="balance">${icon("gem")} ${save.coins} shards <span>★ ${stars} stars</span></p>${main}</section>`;
    if (screen === "pause")
      contents = wrap(
        "Chamber paused",
        "TAKE A BREATH",
        `<p class="lead">${l.name} · ${themes[l.world][0]}</p><div class="menu-actions">${btn("resume", "Resume", "primary")}${btn("restart", "Restart chamber")}${btn("settings", "Settings")}${btn("worlds", "Worlds")}${btn("home", "Main menu")}</div>`,
        "resume",
      );
    if (screen === "worlds")
      contents = wrap(
        "Choose a world",
        "STORY ADVENTURE",
        `<div class="cards">${themes.map((theme, i) => `<button class="world-card" style="--world:${worldColor(i)}" data-action="world:${i}"${unlocked(save) < i * 10 + 1 ? " disabled" : ""}><span class="world-index">${pad(i + 1)}</span><span><b>${theme[0]}</b><small>${theme[1]}</small></span>${icon(unlocked(save) < i * 10 + 1 ? "lock" : "arrow")}</button>`).join("")}</div>`,
      );
    if (screen === "levels")
      contents = wrap(
        themes[v.world][0],
        `WORLD ${pad(v.world + 1)}`,
        `<div class="levels">${campaign
          .slice(v.world * 10, v.world * 10 + 10)
          .map(
            (level) =>
              `<button data-action="level:${level.n}" ${unlocked(save) < level.n ? "disabled" : ""}><span>${pad(((level.n - 1) % 10) + 1)}</span><b>${level.name}</b><small>${unlocked(save) < level.n ? "Locked" : save.stars[level.n] ? "★".repeat(save.stars[level.n]) : "Available"}</small></button>`,
          )
          .join("")}</div>`,
        "worlds",
      );
    if (screen === "modes")
      contents = wrap(
        "Game modes",
        "CHOOSE A CHALLENGE",
        `<div class="cards">${Object.entries(modeInfo)
          .map(
            ([id, m]) =>
              `<button class="world-card" data-action="mode:${id}" ${unlocked(save) < m.unlock ? "disabled" : ""}>${icon(m.icon)}<span><b>${m.title}</b><small>${m.description}</small>${unlocked(save) < m.unlock ? `<small>Clear Chamber ${m.unlock - 1} to unlock</small>` : id === "endless" ? `<small>Best ${save.endless.points} pts · ${save.endless.time}s · ${save.endless.distance}m</small>` : id === "rush" ? `<small>Checkpoint ${save.rush}</small>` : ""}</span>${icon(unlocked(save) < m.unlock ? "lock" : "arrow")}</button>`,
          )
          .join("")}</div>`,
      );
    if (screen === "daily") {
      const seed = dailySeed();
      contents = wrap(
        "Daily Chamber",
        "DAILY PUZZLE",
        `<p class="lead">UTC ${String(seed).replace(/^(....)(..)(..)$/, "$1-$2-$3")}</p><p>${themes[seed % 10][0]} · Personal best ${save.daily[seed] ?? 0} points</p><div class="menu-actions">${btn("daily-play", "Enter chamber", "primary")}</div>`,
        "modes",
      );
    }
    if (screen === "settings") {
      const s = save.settings;
      const check = (k: string, label: string, val: boolean) =>
        `<label>${label}<input type="checkbox" data-setting="${k}" ${val ? "checked" : ""}></label>`;
      const slider = (k: string, label: string, val: number) =>
        `<label>${label}<input type="range" min="0" max="100" value="${val}" data-setting="${k}"></label>`;
      contents = wrap(
        "Settings",
        "MAKE IT YOURS",
        `<div class="settings">${check("mute", "Mute all audio", s.mute)}${slider("music", "Music", s.music)}${slider("effects", "Effects", s.effects)}<label>Graphics quality<select data-setting="quality">${["auto", "low", "medium", "high"].map((x) => `<option ${x === s.quality ? "selected" : ""} value="${x}">${x[0].toUpperCase() + x.slice(1)}</option>`).join("")}</select></label>${check("reduced", "Reduced motion", s.reduced)}${check("shake", "Camera shake", s.shake)}${check("left", "Right-side touch joystick", s.left)}</div>`,
        "return",
      );
    }
    if (screen === "shop") {
      const preview = skins[v.previewSkin];
      contents = wrap(
        "Glim skins",
        `${save.coins} SHARDS`,
        `<div class="skin-preview" aria-live="polite" style="--world:#${preview.color.toString(16).padStart(6, "0")}"><i class="skin-orb"></i><strong>${preview.name}</strong></div>
        <div class="cards">${skins.map((skin, i) => `<div class="skin-card world-card" style="--world:#${skin.color.toString(16).padStart(6, "0")}"><i class="skin-orb"></i><div><b>${skin.name}</b><div class="skin-actions"><button class="btn plain" data-action="preview:${i}" aria-label="Preview ${skin.name}">Preview</button><button class="btn" data-action="skin:${i}" aria-label="${i === save.skin ? skin.name + " Equipped" : (save.owned.includes(i) ? "Equip " : "Buy ") + skin.name}" ${i === save.skin || (!save.owned.includes(i) && save.coins < skin.cost) ? "disabled" : ""}>${i === save.skin ? "Equipped" : save.owned.includes(i) ? "Equip" : skin.cost + " shards"}</button></div></div></div>`).join("")}</div>`,
      );
    }
    if (screen === "achievements")
      contents = wrap(
        "Achievements",
        "THE CHAMBER RECORD",
        `<div class="cards">${medalDetails.map(([medal, description]) => `<div class="world-card">${icon(save.medals.includes(medal) ? "spark" : "lock")}<span><b>${medal}</b><small>${description}</small></span></div>`).join("")}</div>`,
      );
    if (screen === "credits")
      contents = wrap(
        "Credits & privacy",
        "DON’T WAKE THE GIANT",
        `<p class="lead">An original procedural fantasy adventure featuring Glim.</p><p>Art, characters and audio are generated by the game. The web build uses Three.js and Web Audio.</p><p>The game saves progress and preferences in browser storage. CrazyGames builds may sync saves through the CrazyGames SDK. The game has no external account, chat or global leaderboard.</p>`,
      );
    if (screen === "win" || screen === "fail" || screen === "final") {
      const r = v.result;
      const won = screen !== "fail";
      const endless = l.mode === "endless";
      const title =
        screen === "final"
          ? "The King is at rest"
          : won
            ? endless
              ? "Portal secured"
              : "Chamber cleared"
            : endless
              ? "Endless results"
              : "The chamber wins";
      const row = r
        ? `<div class="result-stats"><span><b>${r.coins}</b> shards earned</span><span><b>${r.quiet}%</b> quiet time</span><span><b>${endless ? v.total.points : r.points}</b> points</span></div>`
        : "";
      const next =
        won &&
        (l.mode === "endless" ||
          l.mode === "rush" ||
          (l.mode === "story" && l.n < 100));
      contents = wrap(
        title,
        screen === "final"
          ? "CAMPAIGN COMPLETE"
          : modeInfo[l.mode].title.toUpperCase(),
        `<p class="lead">${screen === "final" ? "Glim escaped all ten worlds and carried the ancient light home." : won ? l.name : sim.reason}</p>
   ${won && r ? `<div class="result-stars" aria-label="${r.stars} stars">${"★".repeat(r.stars)}<span>${"★".repeat(3 - r.stars)}</span></div><p class="star-rule">Escape · 65% quiet time · Peak under 55% and under 90s</p>` : ""}${row}
   ${endless ? `<p>Run ${Math.floor(v.total.time)}s · ${Math.floor(v.total.distance)}m · Best ${save.endless.points} points</p>` : ""}
   ${sim.awards.size ? `<p class="award-list">${[...sim.awards].join(" · ")}</p>` : ""}
   ${won ? "" : "<p>Walk to lower your noise. Look for the lit alcoves when a guardian searches.</p>"}
   <div class="menu-actions">${next ? btn("next", l.mode === "rush" ? "Next checkpoint" : "Next chamber", "primary") : ""}${btn("restart", won ? "Replay" : "Retry", won ? "" : "primary")}${won && v.reward ? btn("reward", "Watch ad for 15 bonus shards", "", v.ad) : ""}${btn(l.mode === "story" ? "worlds" : "modes", l.mode === "story" ? "World selection" : "Game modes")}${v.ad ? '<p role="status">Waiting for advertisement…</p>' : ""}</div>`,
      );
    }
    if (screen === "error")
      contents = `<section class="panel"><span class="eyebrow">GRAPHICS UNAVAILABLE</span><h2>WebGL 2 required</h2><p>Enable hardware acceleration in your browser or open the game in a WebGL 2 compatible browser.</p>${btn("reload", "Reload", "primary")}</section>`;
    this.root.innerHTML = `<div class="veil">${contents}</div>`;
    this.root
      .querySelector<HTMLElement>("button.primary,button:not([disabled])")
      ?.focus();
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
      this.root.querySelector(".noise")?.classList.toggle("hot", n >= 55);
    }
    const g =
      s.guardians.find((g) => g.state === "Chasing") ??
      s.guardians.find((g) => g.state !== "Sleeping") ??
      s.guardians[0];
    this.set("noise", n + "%");
    this.set("guardian", "Guardian " + g.state.toLowerCase());
    this.set("count", `${s.collected} / ${l.treasures.length}`);
    this.set(
      "objective",
      s.portal
        ? "Exit portal open. Get to safety."
        : "Collect the golden crystals.",
    );
    this.set(
      "zone",
      g.state === "Sleeping" ? "GUARDIAN AT REST" : g.state.toUpperCase(),
    );
    this.set("decoys", `${s.decoys} echo stones`);
    if (this.last.get("crystals") !== String(s.collected)) {
      this.last.set("crystals", String(s.collected));
      this.root
        .querySelectorAll("[data-crystal]")
        .forEach((e, i) => e.classList.toggle("filled", i < s.collected));
    }
    let title = "Keep it quiet",
      hint = v.touch
        ? "Release Run to move quietly."
        : "Walk to keep noise low. Hold C to sneak.";
    if (l.n === 1 && l.mode === "story" && !s.collected) {
      title = "Move toward the first crystal";
      hint = v.touch
        ? "Drag the joystick to guide Glim."
        : "Use WASD or arrow keys to move Glim.";
    } else if (s.portal) {
      title = "The portal is open";
      hint = "Follow the glowing arch to escape.";
    } else if (s.hidden) {
      title = "Hidden from the guardian";
      hint = "Move to leave the alcove.";
    } else if (l.hides.some((p) => distance(p, s.player) < 0.68)) {
      title = "A safe alcove";
      hint = v.touch ? "Tap Use to hide." : "Press E to hide or leave.";
    } else if (s.boxes.some((p) => distance(p, s.player) < 1.32)) {
      title = "Move the stone crate";
      hint = v.touch
        ? "Tap Use to push it. It makes noise."
        : "Press E to push. Moving stone makes noise.";
    } else if (g.state === "Chasing" || g.state === "Awake") {
      title = "The giant is awake";
      hint = "Break its line of sight or hide in an alcove.";
    } else if (
      g.state === "Investigating" ||
      g.state === "Suspicious" ||
      g.state === "Restless"
    ) {
      title = "It heard something";
      hint = "Go quiet while it checks the last sound.";
    } else if (l.n === 1 && s.collected === 1 && !s.broken.size) {
      title = "Watch your step";
      hint = "The pale glass ahead makes noise when you cross it.";
    } else if (l.decoys && s.decoys === l.decoys && s.time < 11) {
      title = "Draw the guardian away";
      hint = v.touch
        ? "Tap Echo to sound the distant stone."
        : "Press Q to sound the distant echo stone.";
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
