import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(".pw-browsers");
export default defineConfig({
  testDir: "tests/browser",
  timeout: 180_000,
  workers: 1,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:4180",
    viewport: { width: 907, height: 510 },
  },
  webServer: {
    command: "node scripts/serve.mjs",
    url: "http://127.0.0.1:4180/nested/game/",
    reuseExistingServer: true,
  },
  projects: [
    {
      name: "Chromium",
      use: {
        browserName: "chromium",
        channel: "chrome",
        launchOptions: {
          args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
        },
      },
    },
    {
      name: "Firefox",
      use: {
        browserName: "firefox",
        launchOptions: {
          firefoxUserPrefs: {
            "webgl.force-enabled": true,
            "webgl.disabled": false,
          },
        },
      },
    },
    { name: "WebKit", use: { browserName: "webkit" } },
  ],
});
