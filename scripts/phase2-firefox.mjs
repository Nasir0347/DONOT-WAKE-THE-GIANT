import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const exe =
  process.env.GIANT_FIREFOX ?? "C:/Program Files/Mozilla Firefox/firefox.exe";
const profile = mkdtempSync(join(tmpdir(), "giant-firefox-"));
const child = spawn(
  exe,
  [
    "-no-remote",
    "-headless",
    "-profile",
    profile,
    "--remote-debugging-port",
    "9217",
    "about:blank",
  ],
  { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] },
);
let ws;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const messages = new Map();
let id = 0;
child.stderr.on("data", (chunk) => process.stderr.write(chunk));
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const key = ++id;
    const timer = setTimeout(() => reject(Error(method + " timed out")), 75000);
    messages.set(key, (message) => {
      clearTimeout(timer);
      if (message.type === "error") reject(Error(JSON.stringify(message)));
      else resolve(message.result);
    });
    ws.send(JSON.stringify({ id: key, method, params }));
  });
}
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    ws = new WebSocket("ws://127.0.0.1:9217/session");
    const ready = await new Promise((resolve) => {
      ws.addEventListener("open", () => resolve(true), { once: true });
      ws.addEventListener("error", () => resolve(false), { once: true });
    });
    if (ready) break;
    await wait(250);
  }
  if (ws.readyState !== WebSocket.OPEN) throw Error("BiDi socket unavailable");
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    messages.get(message.id)?.(message);
    messages.delete(message.id);
  });
  console.log(
    JSON.stringify(
      await send("session.new", { capabilities: { alwaysMatch: {} } }),
    ),
  );
  const { contexts } = await send("browsingContext.getTree");
  const context =
    contexts[0]?.context ??
    (await send("browsingContext.create", { type: "tab" })).context;
  const evaluate = async (expression) => {
    const r = await send("script.evaluate", {
      expression,
      target: { context },
      awaitPromise: false,
    });
    if (r.type !== "success") throw Error(JSON.stringify(r));
    return r.result.value;
  };
  console.log(
    "Blank page WebGL2:",
    await evaluate('!!document.createElement("canvas").getContext("webgl2")'),
  );
  await send("browsingContext.setViewport", {
    context,
    viewport: { width: 640, height: 400 },
  });
  await send("browsingContext.navigate", {
    context,
    url: "http://127.0.0.1:4193/nested/game/?metrics",
    wait: "none",
  });
  for (let attempt = 0; attempt < 180; attempt++) {
    if (
      (await evaluate(
        'document.querySelector("#interface")?.dataset.screen',
      )) === "play"
    )
      break;
    await wait(200);
  }
  const state = await evaluate(
    'document.querySelector("#interface")?.dataset.screen',
  );
  console.log("Game screen:", state);
  if (state !== "play")
    throw Error(
      (await evaluate('document.querySelector("#interface").innerText')) +
        " " +
        state,
    );
  const before = await evaluate("window.gameMetrics().z");
  await evaluate(
    'window.dispatchEvent(new KeyboardEvent("keydown", {key:"ArrowUp", code:"ArrowUp"}))',
  );
  let after = before;
  for (let attempt = 0; attempt < 25 && after >= before; attempt++) {
    await wait(250);
    after = await evaluate("window.gameMetrics().z");
  }
  await evaluate(
    'window.dispatchEvent(new KeyboardEvent("keyup", {key:"ArrowUp", code:"ArrowUp"}))',
  );
  console.log("Dispatched ArrowUp gameplay Z", before, after);
  if (!(after < before)) throw Error("Firefox did not move Glim");
  await send("session.end");
} finally {
  ws?.close();
  child.kill();
}
