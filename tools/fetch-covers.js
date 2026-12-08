/* Fetch poster covers from TVmaze's open API (https://www.tvmaze.com/api).
   Free, keyless, fair-use (20 req / 10 s) — we pace at ~0.6 s per request.
   For each drama: search by Chinese native title first, then English title.
   Best match = name match + premiered year within ±2. No match → the
   gradient placeholder stays. Output: img/covers/<slug>.{jpg|png} + manifest.
   Re-runs skip dramas already covered. Lives in tools/ (NOT scripts/ —
   Hexo loads every file under scripts/ as a plugin and would execute it). */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "themes", "cdhl", "source", "img", "covers");
const MANIFEST = path.join(__dirname, "covers-manifest.json");
const { dramas } = require(path.join(ROOT, "scripts", "site-data.js"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");

async function search(q) {
  const res = await fetch("https://api.tvmaze.com/search/shows?q=" + encodeURIComponent(q));
  if (res.status === 429) throw new Error("429");
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

function pick(results, d) {
  const shows = (results || []).map((r) => r.show).filter((s) => s && s.image);
  if (!shows.length) return null;
  const score = (s) => {
    let sc = 0;
    if (norm(s.name) === norm(d.nativeTitle)) sc += 8;
    if (norm(s.name) === norm(d.title)) sc += 6;
    const y = parseInt((s.premiered || "").slice(0, 4), 10) || 0;
    if (y && d.year) {
      const dy = Math.abs(y - d.year);
      if (dy <= 1) sc += 4; else if (dy <= 2) sc += 2; else sc -= 3;
    }
    return sc;
  };
  const ranked = shows.map((s) => [score(s), s]).sort((a, b) => b[0] - a[0]);
  if (ranked[0][0] < 4) return null; // too weak a match — keep placeholder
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
  const file = base + ext;
  fs.writeFileSync(file, buf);
  return file;
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : {};
  const queue = dramas.filter((d) => {
    const m = manifest[d.slug];
    return !m || m.ok === false;
  });
  console.log("Total:", dramas.length, "| to fetch:", queue.length, "| already ok:", dramas.length - queue.length);

  let ok = 0, fail = 0, n = 0;
  const save = () => fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));

  for (const d of queue) {
    const base = path.join(OUT_DIR, d.slug);
    let chosen = null, usedQuery = null;
    try {
      for (const q of [d.nativeTitle, d.title]) {
        if (!q) continue;
        const results = await search(q);
        const p = pick(results, d);
        if (p) { chosen = p; usedQuery = q; break; }
        await sleep(600);
      }
      if (chosen && chosen.image) {
        const url = (chosen.image.original || chosen.image.medium);
        const file = await download(url, base);
        if (file) {
          manifest[d.slug] = { ok: true, src: url, name: chosen.name, premiered: chosen.premiered || null, file: path.basename(file), query: usedQuery };
          ok++;
        } else { manifest[d.slug] = { ok: false, err: "download failed" }; fail++; }
      } else {
        manifest[d.slug] = { ok: false, err: "no match" };
        fail++;
      }
    } catch (e) {
      manifest[d.slug] = { ok: false, err: String(e.message || e) };
      fail++;
      if (String(e.message) === "429") await sleep(10000);
    }
    if (++n % 25 === 0) { save(); console.log(`  ${n}/${queue.length} ok=${ok} fail=${fail}`); }
    await sleep(600);
  }
  save();
  console.log(`DONE: fetched=${ok} no-match=${fail}`);
})();
