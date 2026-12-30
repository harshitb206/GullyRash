import fs from "node:fs";
import { build } from "esbuild";
const assets = {};
for (const file of fs.readdirSync("public")) {
  if (!/\.(webp|woff2|svg)$/.test(file)) continue;
  assets["/" + file] = fs.readFileSync(
    "public/" + file,
    file.endsWith(".svg") ? "utf8" : "base64",
  );
}
const entry =
  "import {Poll} from './poll.js'\n" +
  fs
    .readFileSync("public/app.js", "utf8")
    .replace("new WebSocket(", "new Poll(");
if (!entry.includes("new Poll(")) throw Error("Worker transport missing");
const client = await build({
  stdin: {
    contents: entry,
    resolveDir: process.cwd() + "/public",
    sourcefile: "app.js",
  },
  bundle: true,
  format: "esm",
  platform: "browser",
  write: false,
  minify: true,
});
const html = fs
  .readFileSync("public/index.html", "utf8")
  .replace("/app.js", "/shift-2.js")
  .replace("/style.css", "/shift-2.css");
assets["/night-shift"] = assets["/shift"] = assets["/"] = assets["/city"] = assets["/race"] = html;
assets["/shift-2.js"] = client.outputFiles[0].text;
assets["/shift-2.css"] = fs.readFileSync("public/style.css", "utf8");
// Recover older cached landing pages without mixing module generations.
assets["/shift-1.js"] = assets["/relay.js"] = assets["/night.js"] = assets["/app.js"] =
  "location.replace('/night-shift'+location.search)";
assets["/shift-1.css"] = assets["/relay.css"] = assets["/night.css"] = assets["/style.css"] = assets["/shift-2.css"];
fs.mkdirSync("dist/.openai", { recursive: true });
fs.copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
await build({
  entryPoints: ["worker.js"],
  bundle: true,
  format: "esm",
  outfile: "dist/server/index.js",
  define: { ASSETS: JSON.stringify(assets) },
  minify: true,
});
