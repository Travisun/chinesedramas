/* ============================================================
   Hexo custom generators — yearly recommended-list pages
   Routes:
     /                               → homepage (year-list index)
     /best-chinese-dramas-<year>/    → annual list (semantic SEO URL)
     /<year>/                        → legacy duplicate, canonical → slug URL
     /sitemap.xml
     /404.html
   ============================================================ */
const { SITE, dramas, YEARS } = require("./site-data");

hexo.extend.generator.register("cdhl-pages", function () {
  const routes = [];

  /* Homepage — index of annual lists */
  routes.push({
    path: "index.html",
    layout: ["index", "layout"],
    data: { cfg: SITE, years: YEARS, dramas }
  });

  /* One list page per year — semantic slug URL (canonical) + legacy /year/ copy */
  YEARS.forEach(function (y) {
    const all = dramas
      .filter((d) => d.year === y.year)
      .sort((a, b) => (a.rank || 99) - (b.rank || 99));
    const pageData = {
      cfg: SITE,
      yearInfo: y,
      ranked: all.filter((d) => d.rank),
      extra: all.filter((d) => !d.rank),
      count: all.length
    };
    routes.push({ path: y.slug + "/index.html", layout: ["year", "layout"], data: pageData });
    routes.push({ path: y.year + "/index.html", layout: ["year", "layout"], data: Object.assign({ legacyYear: true }, pageData) });
  });

  /* Sitemap — semantic URLs only */
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const urls = [""].concat(YEARS.map((y) => y.slug + "/"));
  const lastmod = new Date().toISOString().slice(0, 10);
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls
      .map(
        (u) =>
          "  <url>\n    <loc>" + esc(SITE.url + "/" + u) + "</loc>\n    <lastmod>" + lastmod + "</lastmod>\n    <changefreq>" +
          (u === "" ? "daily" : "weekly") + "</changefreq>\n    <priority>" + (u === "" ? "1.0" : "0.9") + "</priority>\n  </url>"
      )
      .join("\n") +
    "\n</urlset>";
  routes.push({ path: "sitemap.xml", data: xml });

  /* 404 */
  routes.push({
    path: "404.html",
    layout: ["notfound", "layout"],
    data: { cfg: SITE, is404: true }
  });

  return routes;
});
