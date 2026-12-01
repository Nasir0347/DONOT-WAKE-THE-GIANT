import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";
process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve(".pw-browsers");
const port = Number(process.env.GIANT_TEST_PORT ?? 4180);
export default defineConfig({
  testDir: "tests/browser",
  timeout: 180_000,
  workers: 1,
  retries: 0,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 907, height: 510 },
  },
  webServer: {
    command: "node scripts/serve.mjs",
    url: `http://127.0.0.1:${port}/nested/game/`,
    reuseExistingServer: true,
  },
  projects: [
    {
      name: "Chromium",
      use: {
        browserName: "chromium",
        channel: process.env.GIANT_CHROMIUM_CHANNEL ?? "chrome",
        launchOptions: {
          args:
            process.env.GIANT_HARDWARE === "1"
              ? ["--enable-unsafe-swiftshader"]
              : ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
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
