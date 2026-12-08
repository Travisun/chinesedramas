/* Upload all local poster covers to the R2 bucket via wrangler.
   Usage: node tools/upload-covers-r2.js [bucketPrefix]
   Requires wrangler auth (wrangler r2 buckets must be accessible).
   Concurrency 8, skips files already confirmed uploaded via manifest
   note file tools/r2-uploaded.json. */
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const ROOT = path.join(__dirname, "..");
const COVERS = path.join(ROOT, "themes", "cdhl", "source", "img", "covers");
const STATE = path.join(__dirname, "r2-uploaded.json");
const PREFIX = process.argv[2] || "covers";

const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : {};
const files = fs.readdirSync(COVERS).filter((f) => /\.(jpg|png)$/i.test(f));
const todo = files.filter((f) => !state[f]);
console.log("files:", files.length, "| already uploaded:", files.length - todo.length, "| to upload:", todo.length);

let done = 0, ok = 0, fail = 0, active = 0, queue = todo.slice();
const save = () => fs.writeFileSync(STATE, JSON.stringify(state, null, 1));

function next() {
  if (!queue.length && !active) { save(); console.log(`DONE ok=${ok} fail=${fail}`); process.exit(fail ? 1 : 0); }
  while (active < 8 && queue.length) {
    const f = queue.shift();
    active++;
    const key = `${PREFIX}/${f}`;
    execFile("wrangler", ["r2", "object", "put", `chinesedramas/${key}`, "--file", path.join(COVERS, f), "--remote"], { timeout: 120000 }, (err, stdout) => {
      active--; done++;
      if (!err && /Upload complete/i.test(String(stdout))) { state[f] = true; ok++; }
      else { fail++; console.log(`FAIL ${f}: ${String(err && err.message || "").slice(0, 80)} ${String(stdout).slice(-80)}`); }
      if (done % 50 === 0) { save(); console.log(`  ${done}/${todo.length} ok=${ok} fail=${fail}`); }
      next();
    });
  }
}
next();
