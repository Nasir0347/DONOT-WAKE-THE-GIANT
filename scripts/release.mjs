import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import { unzipSync, zipSync } from "fflate";
const target = "release";
mkdirSync(target, { recursive: true });
const entries = [];
const digest = (data) => createHash("sha256").update(data).digest("hex");
function files(root, sub = "") {
  return readdirSync(join(root, sub), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = join(root, sub, entry.name);
      return entry.isDirectory() ? files(root, join(sub, entry.name)) : [path];
    },
  );
}
function archive(name, sources, extract) {
  const bytes = zipSync(sources, { level: 9 });
  const decoded = unzipSync(bytes);
  for (const [path, input] of Object.entries(sources)) {
    if (!decoded[path] || digest(decoded[path]) !== digest(input))
      throw new Error("ZIP mismatch: " + path);
    if (extract) {
      const output = join(extract, path);
      mkdirSync(join(output, ".."), { recursive: true });
      writeFileSync(output, decoded[path]);
    }
  }
  const path = join(target, name);
  writeFileSync(path, bytes);
  entries.push({
    file: name,
    bytes: bytes.byteLength,
    sha256: digest(bytes),
    contents: Object.entries(sources).map(([path, data]) => ({
      path,
      bytes: data.byteLength,
    })),
  });
}
for (const channel of ["basic", "full", "standalone"]) {
  const stage = join("dist", channel);
  execFileSync(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "build",
      "--mode",
      channel,
      "--outDir",
      stage,
      "--emptyOutDir",
    ],
    { stdio: "inherit" },
  );
  const sources = Object.fromEntries(
    files(stage).map((p) => [
      relative(stage, p).replaceAll("\\", "/"),
      readFileSync(p),
    ]),
  );
  const html = sources["index.html"]?.toString();
  if (!html || !html.includes("./assets/") || html.includes("/src/"))
    throw new Error("Missing relative entry point for " + channel);
  if (
    Object.keys(sources).some(
      (p) =>
        p.endsWith(".map") ||
        !/^(index\.html|THREE-LICENSE\.txt|assets\/[\w.-]+)$/.test(p),
    )
  )
    throw new Error("Unexpected runtime file");
  const name =
    channel === "standalone"
      ? "dont-wake-the-giant-standalone.zip"
      : "dont-wake-the-giant-crazygames-" + channel + ".zip";
  archive(name, sources, join(target, "extracted", channel));
}
const marketing = files("marketing").filter(
  (p) => !p.includes("check-") && !p.includes(".capture"),
);
if (!marketing.some((p) => p.endsWith("cover-landscape.png")))
  throw new Error("Generate covers with npm run capture before releasing.");
const assets = Object.fromEntries(
  marketing.map((p) => [p.replaceAll("\\", "/"), readFileSync(p)]),
);
for (const p of ["CRAZYGAMES_SUBMISSION.md", "LICENSES.md", "PRIVACY.md"])
  if (existsSync(p)) assets[p] = readFileSync(p);
archive("submission-assets.zip", assets);
writeFileSync(
  join(target, "manifest.json"),
  JSON.stringify({ version: 1, packages: entries }, null, 2) + "\n",
);
writeFileSync(
  join(target, "SHA256SUMS"),
  entries.map((e) => e.sha256 + "  " + e.file).join("\n") + "\n",
);
