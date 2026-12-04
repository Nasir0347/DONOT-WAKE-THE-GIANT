import { expect, test, type Page } from "@playwright/test";
const game = "#interface";
type Metrics = {
  n: number;
  x: number;
  z: number;
  elapsed: number;
  screen: string;
  noise: number;
  geometries: number;
  textures: number;
  frames: number;
  calls: number;
  triangles: number;
  fps: number;
  p95: number;
  firstPaint: number;
  longTasks: number;
};
const metrics = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { gameMetrics: () => Metrics }).gameMetrics(),
  );
const errors = (page: Page) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().startsWith("http://127.0.0.1") && r.status() >= 400)
      errors.push(r.status() + " " + r.url());
  });
  return errors;
};
async function playable(page: Page) {
  await expect(page.locator(game)).toHaveAttribute(
    "data-screen",
    /play|error/,
    { timeout: 25000 },
  );
  test.skip(
    (await page.locator(game).getAttribute("data-screen")) === "error",
    "This engine could not create a WebGL 2 context on the test host.",
  );
}
test("renders nested production assets and reports engine support", async ({
  page,
}, info) => {
  const log = errors(page);
  await page.goto("/nested/game/?metrics");
  await expect(page.locator(game)).toHaveAttribute(
    "data-screen",
    /play|error/,
    { timeout: 25000 },
  );
  const screen = await page.locator(game).getAttribute("data-screen");
  await info.attach("engine-result", {
    body: JSON.stringify({ browser: info.project.name, screen }),
    contentType: "application/json",
  });
  if (screen === "error")
    await expect(
      page.getByRole("heading", { name: "WebGL 2 required" }),
    ).toBeVisible();
  else {
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.getByRole("progressbar")).toBeVisible();
  }
  expect(log).toEqual([]);
});
test("clears First Light through the live portal and saves the award", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Full opening route runs on Chromium.",
  );
  await page.goto("/nested/game/?metrics");
  await playable(page);
  await expect(page.getByText("Stats", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Banked shards", { exact: true })).toBeVisible();
  const route = [
    ["z", 0, "ArrowUp", -1],
    ["x", -3, "ArrowLeft", -1],
    ["z", -2, "ArrowUp", -1],
    ["x", 4, "ArrowRight", 1],
    ["z", -3.38, "ArrowUp", -1],
    ["z", -4.04, "ArrowUp", -1],
  ] as const;
  await page.keyboard.down("c");
  try {
    for (const [axis, coordinate, key, sign] of route) {
      await page.evaluate(
        ([axis, coordinate, key, sign]) => {
          const state = (window as unknown as { gameMetrics: () => Metrics })
            .gameMetrics;
          return new Promise<void>((resolve, reject) => {
            const dispatch = (event: string) =>
              window.dispatchEvent(
                new KeyboardEvent(event, { code: key, bubbles: true }),
              );
            const start = performance.now();
            const tick = () => {
              const current = state();
              if (
                current.screen === "win" ||
                sign * (current[axis] - coordinate) >= -0.08
              ) {
                dispatch("keyup");
                resolve();
              } else if (
                current.screen !== "play" ||
                performance.now() - start > 45000
              ) {
                dispatch("keyup");
                reject(Error("Route stalled: " + JSON.stringify(current)));
              } else requestAnimationFrame(tick);
            };
            dispatch("keydown");
            requestAnimationFrame(tick);
          });
        },
        [axis, coordinate, key, sign] as const,
      );
      if (coordinate === -3.38)
        await expect(page.locator(game)).toHaveAttribute("data-screen", "play");
    }
  } finally {
    await page.keyboard.up("c");
  }
  await expect(
    page.getByRole("heading", { name: "Level Completed!" }),
  ).toBeVisible();
  await expect(page.locator(".award-list")).toContainText("First Escape");
  const details = page.getByText("Attempt details", { exact: true });
  await details.click();
  await expect(page.locator(".result-details")).toContainText("Contacts");
  await details.click();
  const resultActions = page.locator(".result-actions");
  const next = resultActions.getByRole("button", { name: "Next level" });
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 667, height: 360 },
  ]) {
    await page.setViewportSize(viewport);
    for (const name of ["Next level", "Replay", "Menu"]) {
      const button = resultActions.getByRole("button", { name, exact: true });
      await expect(button).toBeInViewport({ ratio: 0.95 });
      expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
  }
  await next.click();
  await expect(page.locator(game)).toHaveAttribute("data-screen", "play");
  await expect(page.getByText("Level 2", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator(game)).toHaveAttribute("data-screen", "home");
});
test("keyboard movement, collection, pause, restart and bounded render resources", async ({
  page,
}, info) => {
  const log = errors(page);
  await page.goto("/nested/game/?metrics");
  await playable(page);
  await expect(page.getByText("Move toward the first crystal")).toBeVisible();
  await page.keyboard.down("ArrowUp");
  await expect(page.locator("[data-value=count]")).toHaveText("1 / 3", {
    timeout: 15000,
  });
  await page.keyboard.up("ArrowUp");
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Chamber paused" }),
  ).toBeVisible();
  const pause = await metrics(page);
  await page.waitForTimeout(250);
  expect((await metrics(page)).elapsed).toBe(pause.elapsed);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(page.locator(game)).toHaveAttribute("data-screen", "play");
  await page.keyboard.press("p");
  await page.getByRole("button", { name: "Main menu", exact: true }).click();
  await expect(page.locator(".continue-destination")).toContainText(
    "First Light",
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator("[data-value=count]")).toHaveText("1 / 3");
  expect((await metrics(page)).elapsed).toBeGreaterThanOrEqual(pause.elapsed);
  const baseline = await metrics(page);
  for (let n = 0; n < 5; n++) {
    await page.keyboard.press("r");
    await expect(page.locator("[data-value=count]")).toHaveText("0 / 3");
  }
  const after = await metrics(page);
  expect(after.geometries).toBeLessThanOrEqual(baseline.geometries + 1);
  expect(after.textures).toBeLessThanOrEqual(baseline.textures + 1);
  await info.attach("render-metrics", {
    body: JSON.stringify({ baseline, after }),
    contentType: "application/json",
  });
  expect(log).toEqual([]);
});
test("supports all requested viewports and responsive iframe sizing", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Responsive matrix runs on Chromium.",
  );
  const log = errors(page);
  await page.goto("/iframe");
  const frame = page.frameLocator("iframe");
  await expect(frame.locator(game)).toHaveAttribute("data-screen", "play", {
    timeout: 30000,
  });
  for (const [width, height] of [
    [1920, 1080],
    [1536, 864],
    [1366, 768],
    [1280, 720],
    [1216, 684],
    [1077, 606],
    [907, 510],
    [821, 462],
    [800, 450],
    [1080, 607],
    [320, 568],
    [360, 640],
    [360, 800],
    [375, 667],
    [390, 844],
    [393, 852],
    [412, 915],
    [430, 932],
    [568, 320],
    [667, 375],
    [844, 390],
    [915, 412],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1180, 820],
  ]) {
    await test.step(`iframe ${width} × ${height}`, async () => {
      await page.setViewportSize({ width, height });
      await expect
        .poll(
          () =>
            frame.locator("body").evaluate((element) => {
              const inViewport = (selector: string) => {
                const bounds = element
                  .querySelector(selector)
                  ?.getBoundingClientRect();
                return Boolean(
                  bounds &&
                  bounds.width > 0 &&
                  bounds.height > 0 &&
                  bounds.left >= -1 &&
                  bounds.top >= -1 &&
                  bounds.right <= innerWidth + 1 &&
                  bounds.bottom <= innerHeight + 1,
                );
              };
              const canvas = element
                .querySelector("canvas")
                ?.getBoundingClientRect();
              return {
                pause: inViewport(".pause-button"),
                noise: inViewport(".meter"),
                canvas: canvas ? Math.round(canvas.width) : 0,
                overflow: element.scrollWidth > innerWidth,
              };
            }),
          { timeout: 15000 },
        )
        .toEqual({ pause: true, noise: true, canvas: width, overflow: false });
    });
  }
  expect(log).toEqual([]);
});
test("first-run guide, menu sizing, and Settings navigation remain usable", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "Chromium", "Layout checks run on Chromium.");
  await page.goto("/nested/game/?metrics");
  await playable(page);
  await expect(
    page.getByRole("complementary", { name: "Quick controls" }),
  ).toBeVisible();
  await expect(page.locator(".opening-controls kbd")).toHaveCount(3);
  await page.keyboard.press("h");
  await expect(
    page.getByRole("heading", { name: "How to play" }),
  ).toBeVisible();
  await expect(page.locator(".movement-diagrams kbd")).toHaveCount(8);
  await expect(
    page.getByText(/optional golden crystals worth 6 shards each/),
  ).toBeVisible();
  const before = await metrics(page);
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(400);
  await page.keyboard.up("ArrowUp");
  expect((await metrics(page)).z).toBe(before.z);
  await page.keyboard.press("h");
  await expect(page.locator(game)).toHaveAttribute("data-screen", "play");
  await page.getByRole("button", { name: "Controls", exact: true }).click();
  await page.getByRole("button", { name: "Close controls" }).click();
  await page.getByRole("button", { name: "Pause game" }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.setViewportSize({ width: 320, height: 568 });
  const back = page.getByRole("button", { name: "Back", exact: true });
  const last = page.getByRole("checkbox", { name: "Camera shake" });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  await expect(back).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "How to play", exact: true }).click();
  await page.getByRole("button", { name: "Close controls" }).click();
  await expect(page.locator(game)).toHaveAttribute("data-screen", "settings");
  await back.click();
  await expect(page.locator(game)).toHaveAttribute("data-screen", "pause");
  await page.getByRole("button", { name: "Main menu" }).click();
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    expect(
      await page
        .locator(".hero")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
  await page.getByRole("button", { name: "Missions", exact: true }).click();
  for (const tab of await page.locator(".world-tabs button").all())
    await expect(tab).toBeInViewport({ ratio: 1 });
});
test("touch joystick moves Glim and cancel releases the input", async ({
  browser,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Touch emulation runs on Chromium.",
  );
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("/nested/game/?metrics");
  await playable(page);
  const joystick = page.locator(".joystick");
  await expect(joystick).toBeVisible();
  const bounds = (await joystick.boundingBox())!;
  const client = await context.newCDPSession(page);
  const x = Math.floor(bounds.x + bounds.width / 2),
    y = Math.floor(bounds.y + bounds.height / 2);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y, id: 1 }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x, y: y - Math.round(bounds.width * 0.34), id: 1 }],
  });
  await expect(page.locator("[data-value=count]")).toHaveText("1 / 3", {
    timeout: 15000,
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  const before = await metrics(page);
  await page.waitForTimeout(550);
  expect(Math.abs((await metrics(page)).z - before.z)).toBeLessThan(0.65);
  await context.close();
});
test("restores progression and settings, and enters all four modes", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Progression navigation runs on Chromium.",
  );
  await page.addInitScript(() => {
    if (!localStorage.getItem("dwg-save"))
      localStorage.setItem(
        "dwg-save",
        JSON.stringify({
          version: 1,
          intro: true,
          coins: 150,
          stars: { 1: 3, 2: 3, 3: 3, 4: 3 },
        }),
      );
  });
  await page.goto("/nested/game/?metrics");
  await expect(page.locator(game)).toHaveAttribute("data-screen", "home", {
    timeout: 30000,
  });
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.locator("[data-setting=mute]").check();
  await page.locator("[data-setting=quality]").selectOption("low");
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Glim skins" }).click();
  await page.getByRole("button", { name: "Preview Original Gold" }).click();
  await expect(page.locator(".skin-preview")).toHaveText("Original Gold");
  await page.getByRole("button", { name: "Buy Original Gold" }).click();
  await expect(
    page.getByRole("button", { name: "Original Gold Equipped" }),
  ).toBeDisabled();
  await page.reload();
  await expect(page.locator(game)).toHaveAttribute("data-screen", "home");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.locator("[data-setting=mute]")).toBeChecked();
  await expect(page.locator("[data-setting=quality]")).toHaveValue("low");
  await page.getByRole("button", { name: "Back" }).click();
  for (const name of [
    "Story Adventure",
    "Endless Escape",
    "Daily Chamber",
    "Giant Rush",
  ]) {
    await page.getByRole("button", { name: "Game modes" }).click();
    await page.getByRole("button", { name: new RegExp(name) }).click();
    if (name === "Daily Chamber")
      await page.getByRole("button", { name: "Enter chamber" }).click();
    await expect(page.locator(game)).toHaveAttribute("data-screen", "play");
    await page.getByRole("button", { name: "Pause game" }).click();
    await page.getByRole("button", { name: "Main menu" }).click();
  }
});

test("selects a real mission and keeps locked worlds previewable", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Mission navigation runs on Chromium.",
  );
  await page.addInitScript(() =>
    localStorage.setItem(
      "dwg-save",
      JSON.stringify({
        version: 1,
        intro: true,
        stars: { 1: 3, 2: 2, 3: 3 },
      }),
    ),
  );
  await page.goto("/nested/game/?metrics");
  await page.getByRole("button", { name: "Missions", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Adventure" })).toBeVisible();
  await expect(page.locator(".mission-tile")).toHaveCount(10);
  await expect(page.locator(".world-preview")).toContainText("3/10 cleared");
  await expect(page.locator(".world-preview")).toContainText("8/30 stars");
  await page.getByRole("button", { name: "World 2", exact: true }).click();
  await expect(page.locator(".world-preview")).toContainText("Crystal Caverns");
  await expect(page.locator(".world-preview")).toContainText(
    "Clear Level 10 to unlock",
  );
  await expect(page.locator(".mission-tile:disabled")).toHaveCount(10);
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await expect
    .poll(
      () =>
        page.locator(".world-preview canvas").evaluate((element) => {
          const canvas = element as HTMLCanvasElement;
          return canvas.getContext("2d")?.getImageData(10, 10, 1, 1).data[3];
        }),
      { timeout: 25000 },
    )
    .toBe(255);
  await page.getByRole("button", { name: "World 1", exact: true }).click();
  await page.getByRole("button", { name: /^Level 2,/ }).click();
  await expect(page.locator(".adventure-footer p")).toContainText("Level 2");
  await expect(page.getByRole("button", { name: /^Level 2,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator(game)).toHaveAttribute("data-screen", "play");
  expect((await metrics(page)).n).toBe(2);
});

test("scales and separates touch controls on phones and tablets", async ({
  browser,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Touch layout matrix runs on Chromium.",
  );
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  try {
    await page.addInitScript(() =>
      localStorage.setItem(
        "dwg-save",
        JSON.stringify({
          version: 1,
          intro: true,
          stars: Object.fromEntries(
            Array.from({ length: 13 }, (_, i) => [i + 1, 1]),
          ),
          settings: { left: true },
        }),
      ),
    );
    await page.goto("/nested/game/?metrics");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await playable(page);
    await expect(page.locator("[data-control=decoy]")).toBeVisible();
    const measurements = [];
    const overlaps = (
      a: { x: number; y: number; width: number; height: number },
      b: { x: number; y: number; width: number; height: number },
    ) =>
      a.x < b.x + b.width &&
      b.x < a.x + a.width &&
      a.y < b.y + b.height &&
      b.y < a.y + a.height;
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [480, 320],
      [568, 320],
      [844, 390],
      [768, 1024],
      [1180, 820],
    ]) {
      await page.setViewportSize({ width, height });
      const stick = page.locator(".joystick");
      const compact = width > height && height <= 540;
      const expected = compact
        ? Math.min(100, Math.max(72, 0.21 * height))
        : Math.min(158, Math.max(96, 0.27 * Math.min(width, height)));
      await expect
        .poll(async () => Math.round((await stick.boundingBox())!.width))
        .toBe(Math.round(expected));
      const stickBox = (await stick.boundingBox())!;
      const hint = (await page.locator(".hint").boundingBox())!;
      const controls = await page
        .locator(".touch-actions button:visible")
        .all();
      expect(controls.length).toBeGreaterThanOrEqual(3);
      expect(stickBox.x).toBeGreaterThan(width / 2);
      expect(overlaps(hint, stickBox)).toBe(false);
      for (const button of controls) {
        const box = (await button.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(compact ? 44 : 56);
        expect(overlaps(stickBox, box)).toBe(false);
        expect(overlaps(hint, box)).toBe(false);
        await expect(button).toBeInViewport();
      }
      await expect(stick).toBeInViewport();
      measurements.push({
        width,
        height,
        joystick: stickBox.width,
        touchActions: controls.length,
      });
    }
    await info.attach("touch-layout", {
      body: JSON.stringify(measurements),
      contentType: "application/json",
    });
  } finally {
    await context.close();
  }
});

test("persists the mobile sliders and starts the floating pad under the thumb", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "Chromium", "Chromium touch input emulation");
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    const page = await context.newPage();
    await page.goto("/nested/game/?metrics");
    await playable(page);
    await page.getByRole("button", { name: "Pause game" }).click();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByRole("slider", { name: "Joystick size" }).press("End");
    await page
      .getByRole("slider", { name: "Joystick sensitivity" })
      .press("End");
    await page.getByRole("checkbox", { name: "Floating joystick" }).check();
    await page.reload();
    await expect(page.locator(game)).toHaveAttribute("data-screen", "home");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await playable(page);
    await expect(page.locator(game)).toHaveAttribute("data-floating", "true");
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("dwg-save")!).settings,
      ),
    ).toMatchObject({
      stickSize: 120,
      stickSensitivity: 150,
      floatingStick: true,
    });
    const stick = page.locator(".joystick");
    const base = await stick.evaluate((el) =>
      el.getBoundingClientRect().toJSON(),
    );
    expect(base.width).toBeGreaterThan(120);
    const client = await context.newCDPSession(page);
    const { x, y } = await page.evaluate(() => ({
      x: Math.round(innerWidth * 0.72),
      y: Math.round(innerHeight * 0.42),
    }));
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 1 }],
    });
    await expect
      .poll(async () => {
        const b = (await stick.boundingBox())!;
        return Math.round(b.y + b.height / 2);
      })
      .toBe(y);
    expect((await metrics(page)).z).toBe(4);
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - 43, id: 1 }],
    });
    await expect(page.locator("[data-value=count]")).toHaveText("1 / 3", {
      timeout: 17000,
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchCancel",
      touchPoints: [],
    });
    await expect(stick).toBeVisible();
    await expect(stick).not.toHaveAttribute("data-active", "true");
    const parked = (await stick.boundingBox())!;
    expect(parked.x).toBeCloseTo(base.x);
    expect(parked.y).toBeCloseTo(base.y);
  } finally {
    await context.close();
  }
});

test("floating joystick reaches nine regions and releases the controlling touch", async ({
  browser,
}, info) => {
  test.skip(info.project.name !== "Chromium", "Chromium touch input emulation");
  const results: unknown[] = [];
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [820, 1180],
    [1024, 768],
  ]) {
    const context = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width, height },
    });
    try {
      const page = await context.newPage();
      await page.addInitScript(() =>
        localStorage.setItem(
          "dwg-save",
          JSON.stringify({
            version: 1,
            settings: {
              floatingStick: true,
              stickSize: 120,
              stickSensitivity: 150,
            },
          }),
        ),
      );
      await page.goto("/nested/game/?metrics&visual-review");
      await playable(page);
      await page.waitForFunction(
        () => typeof Reflect.get(window, "giantVisualReview") === "function",
      );
      await page.evaluate(() =>
        (
          window as unknown as { giantVisualReview: (id: string) => void }
        ).giantVisualReview("mission-5"),
      );
      const client = await context.newCDPSession(page);
      const stick = page.locator(".joystick");
      const send = (
        type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
        touchPoints: { x: number; y: number; id: number }[] = [],
      ) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
      await expect(stick).toBeVisible();
      await expect(stick).not.toHaveAttribute("data-active", "true");
      const spots = await page.evaluate(() => {
        const points: { x: number; y: number }[] = [];
        const pointsOnPlayfield: { x: number; y: number }[] = [];
        for (let y = 12; y <= innerHeight - 12; y += 8)
          for (let x = 12; x <= innerWidth - 12; x += 8)
            if (
              [
                [0, 0],
                [16, 0],
                [-16, 0],
                [0, 16],
                [0, -16],
              ].every(([dx, dy]) => {
                const entry = document.elementFromPoint(x + dx, y + dy);
                return !entry || entry.id === "interface";
              })
            )
              pointsOnPlayfield.push({ x, y });
        for (const y of [12, innerHeight / 2, innerHeight - 12])
          for (const x of [12, innerWidth / 2, innerWidth - 12]) {
            const nearest = pointsOnPlayfield
              .filter((point) => !points.includes(point))
              .sort(
                (a, b) =>
                  Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
              )[0];
            points.push(nearest);
          }
        return points;
      });
      const bounds = await page.evaluate(() => {
        const dock = document.querySelector(".touch")!.getBoundingClientRect();
        const hud = document
          .querySelector(".game-hud")!
          .getBoundingClientRect();
        return {
          left: dock.left,
          right: dock.right,
          top: hud.top,
          bottom: dock.bottom,
        };
      });
      for (const [region, spot] of spots.entries()) {
        expect(spot, "open gameplay point in region " + region).toBeDefined();
        await send("touchStart", [{ ...spot, id: 1 }]);
        await expect(
          stick,
          `${width}×${height} region ${region} at ${JSON.stringify(spot)}`,
        ).toBeVisible();
        await expect(stick).toHaveAttribute("data-active", "true");
        const rect = (await stick.boundingBox())!;
        expect(rect.x).toBeGreaterThanOrEqual(-1);
        expect(rect.y).toBeGreaterThanOrEqual(-1);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
        expect(rect.y + rect.height).toBeLessThanOrEqual(height + 1);
        expect(rect.x + rect.width / 2).toBeCloseTo(
          Math.min(
            bounds.right - rect.width / 2,
            Math.max(bounds.left + rect.width / 2, spot.x),
          ),
          0,
        );
        expect(rect.y + rect.height / 2).toBeCloseTo(
          Math.min(
            bounds.bottom - rect.height / 2,
            Math.max(bounds.top + rect.height / 2, spot.y),
          ),
          0,
        );
        await send("touchEnd");
        await expect(stick).toBeVisible();
        await expect(stick).not.toHaveAttribute("data-active", "true");
      }
      const anchor = { ...spots[4], id: 1 };
      await send("touchStart", [anchor]);
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        await send("touchMove", [
          {
            ...anchor,
            x: anchor.x + Math.cos(angle) * 42,
            y: anchor.y + Math.sin(angle) * 42,
          },
        ]);
        await expect
          .poll(async () => {
            const vector = await stick.evaluate((el) => [
              parseFloat(el.style.getPropertyValue("--jx")),
              parseFloat(el.style.getPropertyValue("--jz")),
            ]);
            return (
              (vector[0] * Math.cos(angle) + vector[1] * Math.sin(angle)) /
              Math.hypot(...vector)
            );
          })
          .toBeGreaterThan(0.97);
      }
      const run = (await page
        .getByRole("button", { name: "Hold to sprint" })
        .boundingBox())!;
      const runTouch = {
        x: run.x + run.width / 2,
        y: run.y + run.height / 2,
        id: 2,
      };
      await send("touchMove", [{ ...anchor, y: anchor.y - 38 }]);
      await expect
        .poll(async () =>
          Math.abs(
            await stick.evaluate((el) =>
              parseFloat(el.style.getPropertyValue("--jx")),
            ),
          ),
        )
        .toBeLessThan(0.05);
      await expect
        .poll(async () =>
          Number.parseFloat(
            await stick.evaluate((el) => el.style.getPropertyValue("--jz")),
          ),
        )
        .toBeLessThan(-1);
      const vector = await stick.evaluate((el) =>
        el.style.getPropertyValue("--jz"),
      );
      await send("touchStart", [{ ...anchor, y: anchor.y - 38 }, runTouch]);
      await send("touchMove", [
        { ...anchor, y: anchor.y - 38 },
        { ...runTouch, x: runTouch.x + 12 },
      ]);
      await expect(stick).toBeVisible();
      expect(
        await stick.evaluate((el) => el.style.getPropertyValue("--jz")),
      ).toBe(vector);
      await send("touchCancel");
      await expect(stick).toBeVisible();
      await expect(stick).not.toHaveAttribute("data-active", "true");
      for (const control of ["sprint", "jump", "decoy"]) {
        const rect = (await page
          .locator('[data-control="' + control + '"]')
          .boundingBox())!;
        await send("touchStart", [
          { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id: 2 },
        ]);
        await expect(stick).toBeVisible();
        await expect(stick).not.toHaveAttribute("data-active", "true");
        await send("touchEnd");
      }
      const hud = (await page.getByLabel("Banked shards").boundingBox())!;
      await send("touchStart", [
        { x: hud.x + hud.width / 2, y: hud.y + hud.height / 2, id: 2 },
      ]);
      await expect(stick).toBeVisible();
      await expect(stick).not.toHaveAttribute("data-active", "true");
      await send("touchEnd");
      await send("touchStart", [anchor]);
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await expect(stick).toBeVisible();
      await expect(stick).not.toHaveAttribute("data-active", "true");
      await send("touchEnd");
      await send("touchStart", [anchor]);
      await page.setViewportSize({ width: height, height: width });
      await expect(stick).toBeVisible();
      await expect(stick).not.toHaveAttribute("data-active", "true");
      await send("touchEnd");
      await page.getByRole("button", { name: "Pause game" }).tap();
      await expect(page.locator("#interface")).toHaveAttribute(
        "data-screen",
        "pause",
      );
      await expect(stick).toHaveCount(0);
      results.push({
        width,
        height,
        regions: spots,
        directions: 8,
        multiTouch: true,
        rotation: true,
      });
    } finally {
      await context.close();
    }
  }
  await info.attach("floating-joystick-regions", {
    body: JSON.stringify(results),
    contentType: "application/json",
  });
});

test("Daily tracks attempts across refresh and protects the reward at UTC rollover", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Daily uses the visual QA fixture to settle a chamber.",
  );
  const day = "2026-12-10";
  const seed = "20261210";
  await page.clock.setFixedTime(new Date(day + "T23:59:56.000Z"));
  await page.addInitScript(() => {
    if (!localStorage.getItem("dwg-save"))
      localStorage.setItem(
        "dwg-save",
        JSON.stringify({
          version: 1,
          intro: true,
          coins: 230,
          stars: Object.fromEntries(
            Array.from({ length: 20 }, (_, i) => [i + 1, 2]),
          ),
          settings: { quality: "low", reduced: true },
        }),
      );
  });
  await page.goto("/nested/game/?visual-review&metrics");
  const open = async () => {
    await page.getByRole("button", { name: "Game modes", exact: true }).click();
    await page.locator('[data-action="mode:daily"]').click();
    await expect(
      page.getByRole("heading", { name: "Daily Chamber" }),
    ).toBeVisible();
  };
  const control = page.locator('[data-action="daily-play"]');
  const stat = (name: string) =>
    page.locator('[data-daily-stat="' + name + '"]');
  const save = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("dwg-save") || "{}"));
  const fixture = (name: string) =>
    page.evaluate(
      (name) =>
        (Reflect.get(window, "giantVisualReview") as (fixture: string) => void)(
          name,
        ),
      name,
    );
  await open();
  await expect(page.locator("[data-daily-seed]")).toHaveText("00:00:04");
  await page.clock.setFixedTime(new Date(day + "T23:59:57.000Z"));
  await expect(page.locator("[data-daily-seed]")).toHaveText("00:00:03");
  await control.click();
  await expect(page.locator("#interface")).toHaveAttribute(
    "data-screen",
    "play",
  );
  await expect
    .poll(async () => (await save()).dailyStats[seed].attempts)
    .toBe(1);
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(900);
  await page.keyboard.up("ArrowUp");
  await page.getByRole("button", { name: "Pause game" }).click();
  const initial = (await save()).dailyStats[seed];
  expect(initial.seconds).toBeGreaterThan(0);
  await page.reload();
  await open();
  await expect(stat("attempts")).toHaveText("1");
  await expect(control).toHaveText("Resume challenge");
  await control.click();
  await expect(page.locator("#interface")).toHaveAttribute(
    "data-screen",
    "play",
  );
  await fixture("daily-fail");
  await expect(page.locator("#interface")).toHaveAttribute(
    "data-screen",
    "fail",
  );
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await open();
  await expect(stat("failed")).toHaveText("1");
  await expect(stat("reward")).toHaveText("Available");
  expect((await save()).coins).toBe(230);
  await control.click();
  await fixture("daily-clear");
  await expect(page.locator("#interface")).toHaveAttribute(
    "data-screen",
    "win",
  );
  const cleared = await save();
  expect(cleared.coins).toBeGreaterThan(230);
  expect(cleared.dailyStats[seed].completed).toBe(1);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await open();
  await expect(control).toHaveText("Replay Daily Challenge");
  await expect(stat("best")).toHaveText(cleared.daily[seed] + " pts");
  await expect(stat("reward")).toHaveText("Claimed");
  await control.click();
  await fixture("daily-clear");
  await expect(page.locator("#interface")).toHaveAttribute(
    "data-screen",
    "win",
  );
  await page.reload();
  await open();
  const replayed = await save();
  expect(replayed.coins).toBe(cleared.coins);
  await expect(stat("attempts")).toHaveText("3");
  await expect(stat("completed")).toHaveText("2");
  await expect(stat("failed")).toHaveText("1");
  expect(replayed.dailyStats[seed].seconds).toBeGreaterThan(initial.seconds);
  await page.clock.setFixedTime(new Date("2026-12-11T00:00:01.000Z"));
  await expect(page.locator("[data-daily-seed]")).toHaveAttribute(
    "data-daily-seed",
    "20261211",
  );
  await expect(page.locator("[data-daily-seed]")).toHaveText("23:59:59");
  await expect(stat("attempts")).toHaveText("0");
  await expect(stat("reward")).toHaveText("Available");
  await expect(control).toHaveText("Enter chamber");
  await page.setViewportSize({ width: 640, height: 280 });
  await expect(control).toBeInViewport();
  await page.screenshot({ path: info.outputPath("daily-landscape.png") });
  await page.setViewportSize({ width: 320, height: 568 });
  await expect(control).toBeInViewport();
  await page.screenshot({ path: info.outputPath("daily-portrait.png") });
  await control.click();
  await expect(page.locator("#interface")).toHaveAttribute(
    "data-screen",
    "play",
  );
  const nextDay = await save();
  expect(nextDay.sessions.daily.seed).toBe(20261211);
  expect(nextDay.dailyStats[20261211].attempts).toBe(1);
  expect(nextDay.dailyStats[seed].attempts).toBe(3);
  expect(nextDay.coins).toBe(cleared.coins);
  expect((await save()).dailyStats[seed]).toEqual(replayed.dailyStats[seed]);
});

test("tiny iframe holds the attempt and restores it when the game fits", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Uses the Chromium gameplay fixture",
  );
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/iframe");
  const frame = page.frameLocator("iframe");
  await expect(frame.locator("#interface")).toHaveAttribute(
    "data-screen",
    "play",
  );
  const play = () =>
    page.frames().find((f) => f.url().includes("/nested/game/"))!;
  const before = await play().evaluate(() =>
    Reflect.get(window, "gameMetrics")(),
  );
  await page.setViewportSize({ width: 235, height: 88 });
  const notice = frame.locator("#viewport-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toBeInViewport();
  const frozen = await play().evaluate(() =>
    Reflect.get(window, "gameMetrics")(),
  );
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(350);
  await page.keyboard.up("ArrowUp");
  const still = await play().evaluate(() =>
    Reflect.get(window, "gameMetrics")(),
  );
  expect(still.elapsed).toBe(frozen.elapsed);
  expect(still.z).toBe(frozen.z);
  await page.setViewportSize({ width: 640, height: 280 });
  await expect(notice).toBeHidden();
  await expect(
    frame.getByRole("button", { name: "Pause game" }),
  ).toBeInViewport();
  const restored = await play().evaluate(() =>
    Reflect.get(window, "gameMetrics")(),
  );
  expect(restored.n).toBe(before.n);
  expect(restored.z).toBe(before.z);
  expect(restored.collected).toBe(before.collected);
  expect(restored.cameraAspect).toBeCloseTo(640 / 280);
});

test("shows Daily HUD identity, echo quantity, and live sound actions", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Runs recorded gameplay state on Chromium",
  );
  await page.addInitScript(() => {
    if (localStorage.getItem("dwg-save")) return;
    localStorage.setItem(
      "dwg-save",
      JSON.stringify({
        version: 1,
        intro: true,
        coins: 4886,
        stars: { 1: 3, 2: 3, 3: 3, 4: 3 },
        settings: { quality: "low" },
      }),
    );
  });
  await page.clock.setFixedTime(new Date("2026-12-04T12:00:00Z"));
  await page.goto("/nested/game/?metrics&visual-review");
  await page.getByRole("button", { name: "Game modes", exact: true }).click();
  await page.locator('[data-action="mode:daily"]').click();
  await page.getByRole("button", { name: "Enter chamber" }).click();
  await expect(page.locator(".level-number")).toHaveText("Daily Challenge");
  await expect(page.locator(".level-pill h1")).toHaveText("Clockwork Citadel");
  await expect(page.getByLabel("Required blue crystals")).toContainText(
    "0 / 3",
  );
  await expect(page.getByLabel("Banked shards")).toContainText("4886");
  const echoes = page.locator('[data-value="decoys"]');
  await expect(echoes).toHaveText("2");
  await page.keyboard.press("q");
  await expect(echoes).toHaveText("1");
  const sound = page.getByRole("button", { name: "Toggle sound" });
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("h");
  await expect(
    page.getByRole("heading", { name: "How to play" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Close controls", exact: true })
    .click();
  await page.reload();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(echoes).toHaveText("1");
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Banked shards")).toContainText("4886");
  await page.keyboard.press("q");
  await expect(echoes).toHaveText("0");
  await expect(
    page.getByRole("progressbar", { name: "Chamber noise" }),
  ).toHaveAttribute("aria-valuetext", /%/);
});
