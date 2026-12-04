import { expect, test } from "@playwright/test";
test("extracted ZIPs load and handle SDK availability", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Package smoke test runs on Chromium.",
  );
  const errors: string[] = [];
  const events: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().startsWith("http://127.0.0.1") && r.status() >= 400)
      errors.push(r.status() + " " + r.url());
  });
  await page.exposeFunction("recordSDKEvent", (event: string) =>
    events.push(event),
  );
  await page.route("https://sdk.crazygames.com/**", async (route) => {
    if (route.request().frame().url().includes("/full/")) {
      await route.fulfill({
        contentType: "text/javascript",
        body: `window.CrazyGames={SDK:{
     environment:'local',init:async()=>window.recordSDKEvent('init'),
     data:{getItem:()=>null,setItem:()=>{}},
     game:{
      loadingStart:()=>window.recordSDKEvent('loading-start'),loadingStop:()=>window.recordSDKEvent('loading-stop'),
      gameplayStart:()=>window.recordSDKEvent('start'),gameplayStop:()=>window.recordSDKEvent('stop'),
      settings:{muteAudio:true},addSettingsChangeListener:()=>{}
     },ad:{hasAdblock:async()=>false,requestAd:(_,c)=>c.adError()}
   }};`,
      });
    } else await route.abort();
  });
  for (const mode of ["standalone", "basic", "full"]) {
    await page.goto("/packages/" + mode + "/");
    await expect(page.locator("#interface")).toHaveAttribute(
      "data-screen",
      "play",
      { timeout: 30000 },
    );
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator("#interface kbd")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Controls", exact: true }),
    ).toBeVisible();
    if (mode === "full") {
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
        Reflect.deleteProperty(document, "hidden");
        document.dispatchEvent(new Event("visibilitychange"));
      });
    }
    await page.getByRole("button", { name: "Pause game" }).click();
    await expect(
      page.getByRole("heading", { name: "Chamber paused" }),
    ).toBeVisible();
  }
  expect(events).toEqual([
    "init",
    "loading-start",
    "loading-stop",
    "start",
    "stop",
  ]);
  expect(errors).toEqual([]);
});

// The SDK document API is mocked here. This test exercises the actual extracted
// Basic release, including browser navigation and storage boundaries.
test("Basic warns before refresh and retries only within the same SDK session", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "Chromium",
    "Beforeunload behavior is verified on Chrome.",
  );
  await page.addInitScript(() => {
    localStorage.setItem(
      "dwg-save",
      JSON.stringify({ version: 1, updated: 4000, coins: 900 }),
    );
  });
  await page.route("https://sdk.crazygames.com/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `
      window.releaseMock = { interrupted: true, writes: 0, ads: 0, adblock: 0 };
      window.CrazyGames={SDK:{
        environment:'local',init:async()=>{},
        data:{
          getItem:() => sessionStorage.getItem('mock-scope-' + (window.releaseMock.scope || 'guest')),
          setItem:(_, value) => {
            window.releaseMock.writes++;
            if (window.releaseMock.interrupted) throw Error('offline');
            sessionStorage.setItem('mock-scope-' + (window.releaseMock.scope || 'guest'), value);
          }
        },
        user:{addAuthListener:(fn)=>{window.releaseMock.changeAccount=()=>{window.releaseMock.scope='other';fn();};}},
        game:{ loadingStart(){}, loadingStop(){}, gameplayStart(){},gameplayStop(){},
          settings:{muteAudio:false}, addSettingsChangeListener(){} },
        ad:{ hasAdblock: async()=>{window.releaseMock.adblock++;return false;}, requestAd:()=>{window.releaseMock.ads++;} }
      }};`,
    }),
  );
  await page.goto("/packages/basic/?metrics&diagnostic&visual-review");
  const game = page.locator("#interface");
  await expect(game).toHaveAttribute("data-screen", "play", { timeout: 30000 });
  await expect(page.locator("#device-diagnostics")).toHaveCount(0);
  expect(
    await page.evaluate(() => typeof Reflect.get(window, "gameMetrics")),
  ).toBe("undefined");

  async function settings() {
    await page.getByRole("button", { name: "Pause game" }).click();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
  }
  const mute = page.getByRole("checkbox", { name: "Mute all audio" });
  await settings();
  await mute.check();
  const banner = page.locator("#save-status");
  await expect(
    banner.getByText("Progress is unsent.", { exact: false }),
  ).toBeVisible();

  const dialog = page.waitForEvent("dialog");
  await page.evaluate(() => {
    setTimeout(() => location.reload(), 0);
  });
  const refresh = await dialog;
  expect(refresh.type()).toBe("beforeunload");
  await refresh.dismiss();
  await expect(game).toHaveAttribute("data-screen", "settings");
  const cdp = await page.context().newCDPSession(page);
  const closure = page.waitForEvent("dialog", { timeout: 8000 });
  const closing = cdp.send("Page.close");
  const quit = await closure;
  expect(quit.type()).toBe("beforeunload");
  await quit.dismiss();
  await closing;
  expect(page.isClosed()).toBe(false);

  await page.evaluate(() => {
    Reflect.get(window, "releaseMock").interrupted = false;
  });
  await banner.getByRole("button", { name: "Retry save" }).click();
  await expect(banner).toHaveCount(0);
  expect(
    await page.evaluate(
      () => JSON.parse(sessionStorage.getItem("mock-scope-guest")!).coins,
    ),
  ).toBe(0);
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("dwg-save")!).coins,
    ),
  ).toBe(900);

  await page.reload();
  await expect(game).toHaveAttribute("data-screen", "home", { timeout: 30000 });
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(game).toHaveAttribute("data-screen", "play", { timeout: 30000 });
  await settings();
  await expect(mute).toBeChecked();
  const previousWrites: number = await page.evaluate(() => {
    const mock = Reflect.get(window, "releaseMock");
    const writes = mock.writes;
    mock.changeAccount();
    return writes;
  });
  await mute.uncheck();
  expect(
    await page.evaluate(() => sessionStorage.getItem("mock-scope-other")),
  ).toBeNull();
  expect(
    await page.evaluate(() => {
      const mock = Reflect.get(window, "releaseMock");
      return [mock.ads, mock.adblock, mock.writes];
    }),
  ).toEqual([0, 0, previousWrites]);
});
