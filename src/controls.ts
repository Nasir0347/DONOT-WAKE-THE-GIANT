export const movementLabels = {
  primary: ["W", "A", "S", "D"],
  secondary: ["↑", "←", "↓", "→"],
} as const;

const direction = (index: number, arrow: string) => ({
  codes: ["Key" + movementLabels.primary[index], arrow],
  keys: "",
  label: "",
});

const button = (keys: string, label: string, ...codes: string[]) => ({
  codes,
  keys,
  label,
});

export const bindings = {
  up: direction(0, "ArrowUp"),
  left: direction(1, "ArrowLeft"),
  down: direction(2, "ArrowDown"),
  right: direction(3, "ArrowRight"),
  run: button("Shift", "Sprint", "ShiftLeft", "ShiftRight"),
  sneak: button("C", "Sneak", "KeyC"),
  jump: button("Space", "Jump", "Space"),
  interact: button("E", "Hide / push", "KeyE"),
  echo: button("Q", "Echo decoy", "KeyQ"),
  pause: button("P", "Pause / resume", "KeyP"),
  restart: button("R", "Restart", "KeyR"),
  controls: button("H", "Control guide", "KeyH"),
};
export const gameKeys = new Set([
  ...Object.values(bindings).flatMap(({ codes }) => codes),
  "Escape",
]);
export function inputCode(
  event: Pick<KeyboardEvent, "code" | "key" | "location">,
) {
  if (event.code && event.code !== "Unidentified") return event.code;
  if (/^[a-z]$/i.test(event.key)) return "Key" + event.key.toUpperCase();
  if (event.key === " ") return "Space";
  if (event.key === "Shift")
    return event.location === 2 ? "ShiftRight" : "ShiftLeft";
  return event.key;
}

export const matchesKey = (action: keyof typeof bindings, code: string) =>
  bindings[action].codes.includes(code);
