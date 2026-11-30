import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const review =
  process.env.GIANT_QA_URL ??
  "http://127.0.0.1:4187/review/?visual-review&metrics";
const fixture = (page, state) =>
  page.evaluate((value) => window.giantVisualReview(value), state);
const metrics = (page) => page.evaluate(() => window.gameMetrics());
const confirmJump = async (page, input) => {
  await page.evaluate(() => {
    const watch = (window.jumpAudit = { peak: 0 });
    const end = performance.now() + 12000;
    const sample = () => {
      watch.peak = Math.max(watch.peak, window.gameMetrics().height);
      if (!watch.peak && performance.now() < end) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await input();
  await expect
    .poll(() => page.evaluate(() => window.jumpAudit.peak), { timeout: 9500 })
    .toBeGreaterThan(0);
};
const play = (page) =>
  expect(page.locator("#interface")).toHaveAttribute("data-screen", "play", {
    timeout: 30_000,
  });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const errors = [];
try {
  const desktop = await browser.newPage({
    viewport: { width: 907, height: 510 },
  });
  desktop.on("pageerror", (e) => errors.push(e.message));
  await desktop.goto("http://127.0.0.1:4180/iframe", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  const embedded = desktop.frameLocator("iframe");
  await expect(embedded.locator("#interface")).toHaveAttribute(
    "data-screen",
    "play",
    { timeout: 30_000 },
  );
  await embedded
    .locator("#scene canvas")
    .click({ position: { x: 400, y: 250 } });
  await desktop.keyboard.press("h");
  await expect(
    embedded.getByRole("heading", { name: "How to play" }),
  ).toBeVisible();
  await desktop.keyboard.press("h");
  await expect(embedded.locator("#interface")).toHaveAttribute(
    "data-screen",
    "play",
  );
  await desktop.keyboard.press("p");
  await expect(
    embedded.getByRole("heading", { name: "Chamber paused" }),
  ).toBeVisible();
  await desktop.keyboard.press("p");
  await expect(embedded.locator("#interface")).toHaveAttribute(
    "data-screen",
    "play",
  );
  console.log("Desktop iframe: H open/close and P pause/resume");

  await desktop.goto(review, { waitUntil: "domcontentloaded", timeout: 60000 });
  await play(desktop);
  await desktop.waitForFunction(
    () => typeof window.giantVisualReview === "function",
  );
  await expect(desktop.locator(".touch")).toHaveCount(0);
  await expect(desktop.locator("#game")).toBeFocused();
  await desktop.keyboard.press("Space");
  await expect(desktop.locator(".toast")).toContainText(
    "Jump unlocks in Level 3",
  );
  await desktop.keyboard.press("q");
  await expect(desktop.locator(".toast")).toContainText(
    "Echo is available in later chambers",
  );
  for (const [keys, axis, direction] of [
    [["w", "ArrowUp"], "z", -1],
    [["s", "ArrowDown"], "z", 1],
    [["a", "ArrowLeft"], "x", -1],
    [["d", "ArrowRight"], "x", 1],
  ]) {
    for (const key of keys) {
      await desktop.keyboard.press("r");
      const initial = (await metrics(desktop))[axis];
      await desktop.keyboard.down(key);
      try {
        await expect
          .poll(
            async () => ((await metrics(desktop))[axis] - initial) * direction,
            { timeout: 14_000 },
          )
          .toBeGreaterThan(0.3);
      } finally {
        await desktop.keyboard.up(key);
      }
      console.log("Desktop movement: " + key);
    }
  }

  await fixture(desktop, "tutorial");
  const travel = async (modifier) => {
    await desktop.keyboard.down(modifier);
    await desktop.keyboard.down("ArrowUp");
    try {
      const start = await metrics(desktop);
      await expect
        .poll(async () => (await metrics(desktop)).elapsed - start.elapsed, {
          timeout: 14000,
        })
        .toBeGreaterThan(0.45);
      const current = await metrics(desktop);
      return (start.z - current.z) / (current.elapsed - start.elapsed);
    } finally {
      await desktop.keyboard.up("ArrowUp");
      await desktop.keyboard.up(modifier);
    }
  };
  const sneakSpeed = await travel("c");
  await fixture(desktop, "tutorial");
  const sprintSpeed = await travel("Shift");
  assert.ok(
    sprintSpeed > sneakSpeed * 1.5,
    JSON.stringify({ sprintSpeed, sneakSpeed }),
  );
  console.log("Desktop C sneak and Shift sprint verified by movement speed");

  await fixture(desktop, "training");
  await desktop.getByRole("button", { name: "Toggle sound" }).click();
  await expect(desktop.locator("#game")).toBeFocused();
  await confirmJump(desktop, () => desktop.keyboard.press("Space"));
  await desktop.keyboard.press("q");
  await expect.poll(async () => (await metrics(desktop)).decoys).toBe(0);
  await desktop.keyboard.press("r");
  await expect.poll(async () => (await metrics(desktop)).decoys).toBe(1);
  await fixture(desktop, "hide");
  await desktop.keyboard.press("e");
  await expect.poll(async () => (await metrics(desktop)).hidden).toBe(true);
  await desktop.keyboard.press("e");
  await expect.poll(async () => (await metrics(desktop)).hidden).toBe(false);
  await desktop.evaluate(() =>
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "h" })),
  );
  await expect(
    desktop.getByRole("heading", { name: "How to play" }),
  ).toBeVisible();
  await desktop
    .getByRole("button", { name: "Close controls", exact: true })
    .click();
  await desktop.getByRole("button", { name: "Pause game" }).click();
  await desktop.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    desktop.getByRole("slider", { name: "Joystick size" }),
  ).toHaveCount(0);
  console.log(
    "Desktop Space, Q, R, E, key-only fallback and desktop settings verified",
  );

  const checkIcons = async (page, screen) => {
    const missing = await page
      .locator("button:visible")
      .evaluateAll((buttons) =>
        buttons
          .filter((button) => !button.querySelector("svg"))
          .map((button) => button.textContent?.trim()),
      );
    assert.deepEqual(missing, [], "Missing button icons at " + screen);
  };
  for (const screen of [
    "settings",
    "home",
    "worlds",
    "modes",
    "shop",
    "credits",
    "achievements",
    "win",
    "fail",
  ]) {
    if (screen === "win" || screen === "fail") await fixture(desktop, screen);
    else if (screen !== "settings") {
      await fixture(desktop, "home");
      if (screen !== "home")
        await desktop.locator('[data-action="' + screen + '"]').click();
    }
    await expect(desktop.locator("#interface")).toHaveAttribute(
      "data-screen",
      screen,
    );
    await checkIcons(desktop, screen);
  }
  console.log("Button icons checked across menus, settings, wins and failures");
  await desktop.close();

  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [820, 1180],
    [1180, 820],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(review, { waitUntil: "domcontentloaded", timeout: 60000 });
    await play(page);
    await page.waitForFunction(
      () => typeof window.giantVisualReview === "function",
    );
    await expect(page.locator(".controls-toggle")).toHaveCount(0);
    await expect(page.locator(".opening-controls")).toHaveCount(0);
    await fixture(page, "training");
    await expect(
      page.getByRole("button", { name: "Hold to sprint" }),
    ).toBeVisible();
    await confirmJump(page, () =>
      page.getByRole("button", { name: "Jump", exact: true }).tap(),
    );
    await page.getByRole("button", { name: "Decoy", exact: true }).tap();
    await expect.poll(async () => (await metrics(page)).decoys).toBe(0);
    await fixture(page, "hide");
    await page.getByRole("button", { name: "Hide", exact: true }).tap();
    await expect.poll(async () => (await metrics(page)).hidden).toBe(true);
    await page.getByRole("button", { name: "Leave", exact: true }).tap();
    await expect.poll(async () => (await metrics(page)).hidden).toBe(false);
    await fixture(page, "push");
    const crate = (await metrics(page)).firstBox;
    await page.getByRole("button", { name: "Push", exact: true }).tap();
    await expect
      .poll(async () => (await metrics(page)).firstBox, { timeout: 20000 })
      .not.toEqual(crate);

    await fixture(page, "tutorial");
    const stick = await page.locator(".joystick").boundingBox();
    const run = await page
      .getByRole("button", { name: "Hold to sprint" })
      .boundingBox();
    const x = Math.round(stick.x + stick.width / 2),
      y = Math.round(stick.y + stick.height / 2);
    const runPoint = {
      x: Math.round(run.x + run.width / 2),
      y: Math.round(run.y + run.height / 2),
      id: 2,
    };
    const client = await context.newCDPSession(page);
    const dispatch = (type, touchPoints) =>
      client.send("Input.dispatchTouchEvent", { type, touchPoints });
    await dispatch("touchStart", [{ x, y, id: 1 }]);
    await dispatch("touchMove", [
      { x: x - Math.round(stick.width * 0.38), y, id: 1 },
    ]);
    await dispatch("touchStart", [
      { x: x - Math.round(stick.width * 0.38), y, id: 1 },
      runPoint,
    ]);
    await expect
      .poll(async () => (await metrics(page)).noise, { timeout: 13000 })
      .toBeGreaterThan(5);
    await dispatch("touchCancel", []);
    const stopped = (await metrics(page)).x;
    await page.waitForTimeout(500);
    assert.ok(Math.abs((await metrics(page)).x - stopped) < 0.65);
    await play(page);
    await page.getByRole("button", { name: "Pause game" }).tap();
    await page.getByRole("button", { name: "Settings", exact: true }).tap();
    await expect(
      page.getByRole("slider", { name: "Joystick size" }),
    ).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: "Floating joystick" }),
    ).toBeAttached();
    console.log(
      width +
        "×" +
        height +
        " touch: Jump, Echo, Hide, Leave, Push, joystick + Run, cancel and settings",
    );
    await context.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
