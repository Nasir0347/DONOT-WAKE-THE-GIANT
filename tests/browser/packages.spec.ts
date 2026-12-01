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
    await expect(
      page.getByRole("complementary", { name: "Quick controls" }),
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
