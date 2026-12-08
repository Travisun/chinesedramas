/* One-time conversion: scripts/data/*.js builders → plain JSON under data/.
   JSON files must NOT live under scripts/ (Hexo loads everything there as plugins).
   Output:
     data/site.json        — site config
     data/year-infos.json  — per-year editorial metadata
     data/years/<year>.json — one array of drama entries per year
   Run: node tools/convert-data.js   (uses the legacy JS data as source) */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const { SITE, dramas } = require(path.join(ROOT, "scripts", "site-data.js"));
const yearInfos = require(path.join(ROOT, "scripts", "data", "year-infos.js"));

const OUT = path.join(ROOT, "data");
fs.mkdirSync(path.join(OUT, "years"), { recursive: true });

fs.writeFileSync(path.join(OUT, "site.json"), JSON.stringify(SITE, null, 2));
fs.writeFileSync(path.join(OUT, "year-infos.json"), JSON.stringify(yearInfos, null, 2));

const byYear = {};
dramas.forEach((d) => {
  const e = Object.assign({}, d);
  delete e.cover; // runtime-computed, not part of source data
  (byYear[d.year] = byYear[d.year] || []).push(e);
});

Object.keys(byYear).forEach((y) => {
  fs.writeFileSync(path.join(OUT, "years", y + ".json"), JSON.stringify(byYear[y], null, 2));
  console.log(y + ".json —", byYear[y].length, "entries");
});
console.log("Wrote site.json, year-infos.json, years/*.json");
