#!/usr/bin/env node
// Verify covers on CDN, retry-upload any missing ones.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const CDN = "https://imgs-drama.geotrus.com/covers";
const SRC = path.join(__dirname, "..", "themes", "cdhl", "source", "img", "covers");

const files = fs.readdirSync(SRC).filter(f => /\.(jpg|png)$/i.test(f));
console.log("local files:", files.length);

function head(url) {
  try {
    const out = execFileSync("curl", ["-s", "-o", "/dev/null", "-w", "%{http_code}", "-m", "15", url], { encoding: "utf8" });
    return out.trim();
  } catch (e) { return "ERR"; }
}

async function main() {
  const missing = [];
  const CONC = 16;
  let idx = 0, done = 0;
  async function worker() {
    while (idx < files.length) {
      const f = files[idx++];
      const code = head(`${CDN}/${f}`);
      done++;
      if (done % 100 === 0) console.log(`checked ${done}/${files.length}`);
      if (code !== "200") missing.push(f);
    }
  }
  await Promise.all(Array.from({ length: CONC }, worker));
  console.log(`verify done: missing=${missing.length}`);

  if (missing.length === 0) { console.log("ALL PRESENT"); return; }

  let ok = 0, fail = [];
  for (const f of missing) {
    try {
      const out = execFileSync("wrangler", ["r2", "object", "put", `chinesedramas/covers/${f}`, "--file", path.join(SRC, f), "--remote"], { encoding: "utf8", timeout: 120000 });
      if (/Upload complete|Creating object/.test(out)) ok++; else fail.push(f);
    } catch (e) {
      // wrangler sometimes throws despite success; verify via CDN
      const code = head(`${CDN}/${f}`);
      if (code === "200") ok++; else fail.push(f);
    }
    console.log(`retry ${ok + fail.length}/${missing.length}`);
  }
  console.log(`retry done: ok=${ok} fail=${fail.length}`);
  if (fail.length) { console.log("STILL MISSING:", fail.join(", ")); process.exitCode = 1; }
}
main();
