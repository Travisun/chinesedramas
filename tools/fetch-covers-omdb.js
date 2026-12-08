/* Fetch poster covers from OMDb API (https://www.omdbapi.com/) — wraps IMDb data.
   Needs a free API key (1000 req/day on the free tier).
   Usage: node tools/fetch-covers-omdb.js <APIKEY>
   Skips dramas that already have a cover (manifest ok entries or file on disk).
   Queries by English title first, then native title, year-filtered. */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "themes", "cdhl", "source", "img", "covers");
const MANIFEST = path.join(__dirname, "covers-manifest.json");
const { dramas } = require(path.join(ROOT, "scripts", "site-data.js"));

const KEY = process.argv[2] || "";
if (!KEY) { console.error("Usage: node tools/fetch-covers-omdb.js <APIKEY>"); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");

async function omdb(title, year) {
  const url = "https://www.omdbapi.com/?apikey=" + KEY + "&type=series&y=" + year +
              "&t=" + encodeURIComponent(title);
  const res = await fetch(url);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const j = await res.json();
  return j.Response === "True" ? j : null;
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
    const hasFile = fs.existsSync(path.join(OUT_DIR, d.slug + ".jpg")) || fs.existsSync(path.join(OUT_DIR, d.slug + ".png"));
    return !hasFile;
  });
  console.log("Total:", dramas.length, "| to fetch:", queue.length);
  if (queue.length > 950) console.log("WARNING: exceeds OMDb free daily limit (1000) — rerun tomorrow for the rest.");

  let ok = 0, fail = 0, n = 0;
  const save = () => fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));

  for (const d of queue) {
    const base = path.join(OUT_DIR, d.slug);
    let hit = null, poster = null;
    try {
      // 3 attempts max — keeps a full run within OMDb's 1000 req/day free limit
      for (const [q, y] of [[d.title, d.year], [d.nativeTitle, d.year], [d.title, null]]) {
        if (!q) continue;
        const j = await omdb(q, y);
        if (j && j.Poster && j.Poster !== "N/A") { hit = j; poster = j.Poster; break; }
        await sleep(300);
      }
      if (poster) {
        const file = await download(poster, base);
        if (file) {
          manifest[d.slug] = { ok: true, src: poster, name: hit.Title, year: hit.Year || null, file: path.basename(file), source: "omdb" };
          ok++;
        } else { manifest[d.slug] = { ok: false, err: "download failed: " + poster }; fail++; }
      } else {
        // don't overwrite an existing ok entry (e.g. from TVmaze)
        if (!manifest[d.slug] || manifest[d.slug].ok !== true) {
          manifest[d.slug] = { ok: false, err: "no match" };
        }
        fail++;
      }
    } catch (e) {
      manifest[d.slug] = { ok: false, err: String(e.message || e) };
      fail++;
      if (String(e.message).includes("401")) { console.log("KEY REJECTED — stopping."); break; }
    }
    if (++n % 25 === 0) { save(); console.log(`  ${n}/${queue.length} ok=${ok} fail=${fail}`); }
    await sleep(400);
  }
  save();
  console.log(`DONE: fetched=${ok} no-match=${fail}`);
})();
