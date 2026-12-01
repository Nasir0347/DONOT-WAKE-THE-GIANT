import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unzipSync } from "fflate";

const zip = unzipSync(readFileSync(process.argv[2]));
const probe = `
const record = (detail) => navigator.sendBeacon("./qa-result", detail);
window.CrazyGames = {SDK:{
  environment:"local", init: async()=>{},
  data:{
    getItem:(key)=>sessionStorage.getItem(key) || JSON.stringify({version:1,settings:{quality:"low",reduced:true}}),
    setItem:(key,value)=>sessionStorage.setItem(key,value)
  },
  game:{loadingStart(){},loadingStop(){},gameplayStart(){},gameplayStop(){}}
}};
const frame = () => new Promise(resolve=>requestAnimationFrame(resolve));
const state = () => document.querySelector("#interface")?.dataset.screen;
const key = (type,code) => window.dispatchEvent(new KeyboardEvent(type,{code,key:code==="KeyP"?"p":code}));
const press = (code) => {key("keydown",code);key("keyup",code);};
const wait = async (wanted) => {
  const start=performance.now();
  while(!wanted()) {
    if(performance.now()-start>20000) throw Error("Waiting for game state: "+state());
    await frame();
  }
};
const move = async (code,seconds) => {
  key("keydown",code);
  try {
    let last=await frame(), elapsed=0;
    while(elapsed<seconds && state()==="play") {
      const time=await frame();
      elapsed+=Math.min(.25,(time-last)/1000);
      last=time;
    }
  } finally { key("keyup",code); }
};
(async()=>{
  if(sessionStorage.getItem("v11Reload")){
    const start=performance.now();
    while(state()!=="home" && performance.now()-start<45000)
      await new Promise(resolve=>setTimeout(resolve,100));
    if(state()!=="home") throw Error("Unexpected post-reload screen "+state());
    const raw=JSON.parse(sessionStorage.getItem("dwg-save"));
    if(!raw.stars[1]) throw Error("Level 1 record missing after reload");
    record("PASS save and reload");
    record("PASS COMPLETE");
    return;
  }
  await wait(()=>state()==="play");
  record("PASS first playable screen");
  press("KeyP");
  await wait(()=>state()==="pause");
  press("KeyP");
  await wait(()=>state()==="play");
  record("PASS pause and resume");
  key("keydown","KeyC");
  await move("ArrowUp",2.66);
  const count=document.querySelector("[data-value=count]")?.textContent;
  if(!count || parseInt(count,10)<1) throw Error("No pickup after ArrowUp: "+count);
  record("PASS keyboard movement and crystal collection "+count);
  await move("ArrowLeft",2.00);
  await move("ArrowUp",1.35);
  await move("ArrowRight",4.66);
  await move("ArrowUp",0.94);
  key("keyup","KeyC");
  if(state()!=="win") throw Error("Route ended in "+state()+" "+document.querySelector("[data-value=count]")?.textContent);
  const saved=JSON.parse(sessionStorage.getItem("dwg-save"));
  if(!saved.stars[1]) throw Error("Level 1 data not written");
  record("PASS Level 1 completion and SDK mock save write");
  sessionStorage.setItem("v11Reload","true");
  location.reload();
})().catch(error=>record("FAIL "+error.message));`;

let resolveResult;
const result = new Promise((resolve) => (resolveResult = resolve));
const server = createServer((req, res) => {
  const path =
    new URL(req.url, "http://127.0.0.1").pathname.slice(1) || "index.html";
  if (path === "qa-result") {
    let payload = "";
    req.setEncoding("utf8");
    req.on("data", (part) => (payload += part));
    req.on("end", () => {
      console.log(new Date().toISOString(), payload);
      res.writeHead(204).end();
      if (payload === "PASS COMPLETE" || payload.startsWith("FAIL"))
        resolveResult(payload);
    });
    return;
  }
  if (path === "qa.js")
    return res.writeHead(200, { "Content-Type": "text/javascript" }).end(probe);
  const body = zip[path];
  if (!body) return res.writeHead(404).end();
  const type = path.endsWith(".js")
    ? "text/javascript"
    : path.endsWith(".css")
      ? "text/css"
      : "text/html";
  res.writeHead(200, { "Content-Type": type });
  res.end(
    path === "index.html"
      ? Buffer.from(body)
          .toString()
          .replace("<head>", "<head><script src='./qa.js'></script>")
      : body,
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const profile = mkdtempSync(join(tmpdir(), "giant-v11-firefox-"));
const firefox = spawn(
  process.env.GIANT_FIREFOX ?? "C:/Program Files/Mozilla Firefox/firefox.exe",
  [
    "-no-remote",
    "-headless",
    "-profile",
    profile,
    "http://127.0.0.1:" + server.address().port,
  ],
  {
    windowsHide: true,
    env: {
      ...process.env,
      MOZ_HEADLESS_WIDTH: "640",
      MOZ_HEADLESS_HEIGHT: "400",
    },
    stdio: ["ignore", "ignore", "inherit"],
  },
);
firefox.once("error", (error) => resolveResult("FAIL " + error.message));
const timer = setTimeout(
  () => resolveResult("FAIL No terminal event before Firefox watchdog"),
  165000,
);
try {
  const status = await result;
  console.log(status);
  if (status !== "PASS COMPLETE") process.exitCode = 1;
} finally {
  clearTimeout(timer);
  firefox.kill();
  server.closeAllConnections();
  server.close();
}
