/* ============================================================
   Chinese Dramas Hot List — build-time data layer.
   Reads plain JSON from data/ (site.json, year-infos.json,
   years/<year>.json). Source of truth for generators + templates.
   Semantic year URLs: /best-chinese-dramas-<year>/
   ============================================================ */
const fs = require("fs");
const path = require("path");

const DATA = path.join(__dirname, "..", "data");
const COVER_DIR = path.join(__dirname, "..", "themes", "cdhl", "source", "img", "covers");
const HAS_COVER_DIR = fs.existsSync(COVER_DIR);

const SITE = JSON.parse(fs.readFileSync(path.join(DATA, "site.json"), "utf8"));
const YEAR_INFOS = JSON.parse(fs.readFileSync(path.join(DATA, "year-infos.json"), "utf8"));

/* Semantic URL slug per year: /best-chinese-dramas-2026/ */
const yearSlug = (y) => "best-chinese-dramas-" + y;
SITE.yearPaths = {};
YEAR_INFOS.forEach(function (y) { SITE.yearPaths[y.year] = yearSlug(y.year); });

/* Load drama entries from per-year JSON */
const dramas = [];
YEAR_INFOS.forEach(function (y) {
  const list = JSON.parse(fs.readFileSync(path.join(DATA, "years", y.year + ".json"), "utf8"));
  dramas.push.apply(dramas, list);
});

/* Fillers + local poster covers (downloaded by tools/fetch-covers*.js) */
const PALETTES = [
  ["#176b4c", "#0f4a35"], ["#7a1f2b", "#4a0f16"], ["#2b4a7a", "#0f1f4a"],
  ["#7a5a1f", "#4a320f"], ["#4a2b7a", "#1f0f4a"], ["#1f7a5a", "#0f4a35"],
  ["#7a3a1f", "#4a1a0f"], ["#3a5a7a", "#12253a"], ["#5a7a1f", "#2f4a0f"],
  ["#6b1f5a", "#3a0f33"]
];
/* Poster covers: source files under themes/cdhl/source/img/covers act as the
   coverage manifest; the public URL points at the R2 CDN (data/site.json
   assetBase) when set, otherwise local /img/covers paths. */
const ASSET_BASE = SITE.assetBase || "";

dramas.forEach(function (d, i) {
  if (!d.color) d.color = PALETTES[(i * 3 + d.year) % PALETTES.length];
  if (HAS_COVER_DIR) {
    let coverPath = null;
    if (fs.existsSync(path.join(COVER_DIR, d.slug + ".jpg"))) {
      coverPath = "/covers/" + d.slug + ".jpg";
    } else if (fs.existsSync(path.join(COVER_DIR, d.slug + ".png"))) {
      coverPath = "/covers/" + d.slug + ".png";
    }
    if (coverPath) d.cover = ASSET_BASE ? ASSET_BASE + coverPath : "/img" + coverPath;
  }
  if (!d.country) d.country = "China";
  if (!d.status) d.status = "Completed";
  if (d.dateKnown === undefined) d.dateKnown = true;
  if (!d.international) d.international = [{ platform: "WeTV / iQIYI Intl" }];
  if (!d.tmdbId) d.tmdbId = null;
});

/* Fully ranked charts: extras are appended after the manually ranked entries */
const YEARS = YEAR_INFOS.map(function (y) {
  const list = dramas.filter(function (d) { return d.year === y.year; });
  let next = Math.max.apply(null, [0].concat(list.map(function (d) { return d.rank || 0; })));
  list.forEach(function (d) { if (!d.rank) d.rank = ++next; });
  return Object.assign({}, y, { count: list.length, slug: yearSlug(y.year) });
});

module.exports = { SITE, dramas, YEARS, yearSlug };
