import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
};
const port = Number(process.env.GIANT_TEST_PORT ?? 4180);
createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://127.0.0.1").pathname;
  if (pathname === "/iframe") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(
      '<!doctype html><title>Nested iframe test</title><style>html,body,iframe{width:100%;height:100%;margin:0;border:0;display:block}</style><iframe title="Game" src="/nested/game/?metrics"></iframe>',
    );
    return;
  }
  const pkg = pathname.match(/^\/packages\/(basic|full|standalone)\//);
  const review = pathname.startsWith("/review/");
  const prefix = pkg ? pkg[0] : review ? "/review/" : "/nested/game/";
  if (!pathname.startsWith(prefix)) {
    res.writeHead(404).end();
    return;
  }
  const root = resolve(
    pkg ? "release/extracted/" + pkg[1] : review ? "dist/visualqa" : "dist",
  );
  try {
    const path = resolve(
      root,
      decodeURIComponent(pathname.slice(prefix.length)) || "index.html",
    );
    if (!path.startsWith(root + sep) || !(await stat(path)).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader(
      "Content-Type",
      types[extname(path)] ?? "application/octet-stream",
    );
    createReadStream(path).pipe(res);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Production verification server on " + port),
);
