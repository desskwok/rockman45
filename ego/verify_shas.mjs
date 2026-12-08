// verify_shas.mjs — C3-02 安全網前置 gate：三方即時 sha 比對
//   sha(build/index.html) vs sha(index.html) vs sha(server root 響應)
// 全部一致 → exit 0；任何不一致／讀唔到 → exit 1 並印三個 sha。
// 唔郁任何 check 斷言；純新增驗證檔。
// 用法：node ego/verify_shas.mjs [--root-url URL] [--build PATH] [--index PATH]
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "prototype");

function arg(name, dflt) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
}

const ROOT_URL = arg("--root-url", process.env.BUILD_SERVER_URL || "http://localhost:8000/");
const BUILD = path.resolve(arg("--build", path.join(ROOT, "build", "index.html")));
const INDEX = path.resolve(arg("--index", path.join(ROOT, "index.html")));

const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const fileSha = (p) => {
  try { return sha(fs.readFileSync(p)); } catch (e) { return null; }
};

const shaBuild = fileSha(BUILD);
const shaIndex = fileSha(INDEX);
let shaServer = null;
let serverNote = "";
try {
  const r = await fetch(ROOT_URL, { headers: { "cache-control": "no-cache" } });
  const body = Buffer.from(await r.arrayBuffer());
  shaServer = sha(body);
  serverNote = `http=${r.status} bytes=${body.length}`;
} catch (e) {
  serverNote = `unavailable(${e.message})`;
}

console.log(JSON.stringify({
  build: { path: BUILD, sha: shaBuild },
  index: { path: INDEX, sha: shaIndex },
  server: { url: ROOT_URL, note: serverNote, sha: shaServer },
}, null, 2));

const all = [shaBuild, shaIndex, shaServer];
const ok = all.every((s) => s) && new Set(all).size === 1;
console.log(ok ? "VERIFY_SHAS=OK" : "VERIFY_SHAS=MISMATCH");
process.exit(ok ? 0 : 1);
