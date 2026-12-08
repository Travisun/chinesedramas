/* Fetch poster covers from TMDB (https://www.themoviedb.org/) — v3 API.
   Usage: node tools/fetch-covers-tmdb.js <API_KEY>
   Only fetches dramas without a cover. Search: native title (CN) first,
   then English title, year-filtered first. Best match = name + year score.
   Output: img/covers/<slug>.{jpg|png} + manifest (tools/covers-manifest.json). */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "themes", "cdhl", "source", "img", "covers");
const MANIFEST = path.join(__dirname, "covers-manifest.json");
const { dramas } = require(path.join(ROOT, "scripts", "site-data.js"));

const KEY = process.argv[2] || "";
if (!KEY) { console.error("Usage: node tools/fetch-covers-tmdb.js <API_KEY>"); process.exit(1); }
const IMG = "https://image.tmdb.org/t/p/w780";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");

async function search(q, year) {
  // api.tmdb.org is TMDB's alternate API host (api.themoviedb.org is
  // unreachable from CN networks; image CDN works everywhere)
  const url = "https://api.tmdb.org/3/search/tv?api_key=" + KEY +
    "&language=en-US&query=" + encodeURIComponent(q) +
    (year ? "&first_air_date_year=" + year : "");
  const res = await fetch(url);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const j = await res.json();
  return j.results || [];
}

function pick(results, d) {
  const shows = results.filter((s) => s.poster_path);
  if (!shows.length) return null;
  const yearOf = (s) => parseInt((s.first_air_date || "").slice(0, 4), 10) || 0;
  const score = (s) => {
    let sc = 0;
    if (norm(s.original_name) === norm(d.nativeTitle)) sc += 8;
    if (norm(s.name) === norm(d.nativeTitle)) sc += 6;
    if (norm(s.name) === norm(d.title)) sc += 6;
    const y = yearOf(s);
    if (y && d.year) {
      const dy = Math.abs(y - d.year);
      if (dy <= 1) sc += 4; else if (dy <= 2) sc += 2; else sc -= 3;
    }
    return sc;
  };
  const ranked = shows.map((s) => [score(s), s]).sort((a, b) => b[0] - a[0]);
  if (ranked[0][0] < 4) return null;
  return ranked[0][1];
}

async function download(url, base) {
  const res = await fetch(url);
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 8000) return null;
  let ext = ".jpg";
  if (buf[0] === 0x89 && buf[1] === 0x50) ext = ".png";
  else if (buf[0] !== 0xff) return null;
  fs.writeFileSync(base + ext, buf);
  return base + ext;
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {};
  const queue = dramas.filter((d) => {
    const m = manifest[d.slug];
    if (m && m.ok === true) return false;
    return !(fs.existsSync(path.join(OUT_DIR, d.slug + ".jpg")) || fs.existsSync(path.join(OUT_DIR, d.slug + ".png")));
  });
  console.log("Total:", dramas.length, "| to fetch:", queue.length);

  let ok = 0, fail = 0, n = 0;
  const save = () => fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));

  for (const d of queue) {
    const base = path.join(OUT_DIR, d.slug);
    let chosen = null, src = null;
    try {
      for (const [q, y] of [[d.nativeTitle, d.year], [d.title, d.year], [d.nativeTitle, null], [d.title, null]]) {
        if (!q) continue;
        const p = pick(await search(q, y), d);
        if (p) { chosen = p; src = IMG + p.poster_path; break; }
        await sleep(300);
      }
      if (chosen) {
        const file = await download(src, base);
        if (file) {
          manifest[d.slug] = { ok: true, src: src, name: chosen.name, year: (chosen.first_air_date || "").slice(0, 4) || null, file: path.basename(file), source: "tmdb" };
          ok++;
        } else { manifest[d.slug] = { ok: false, err: "download failed: " + src }; fail++; }
      } else {
        if (!manifest[d.slug] || manifest[d.slug].ok !== true) manifest[d.slug] = { ok: false, err: "no match" };
        fail++;
      }
    } catch (e) {
      manifest[d.slug] = { ok: false, err: String(e.message || e) };
      fail++;
    }
    if (++n % 25 === 0) { save(); console.log(`  ${n}/${queue.length} ok=${ok} fail=${fail}`); }
    await sleep(400);
  }
  save();
  console.log(`DONE: fetched=${ok} no-match=${fail}`);
})();
