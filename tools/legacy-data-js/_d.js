/* Compact drama builder — one line per drama in year files.
   D(slug, title, enTitle|null, nativeTitle, douban|null, releaseLabel,
     episodes|null, "Genre A / Genre B", "Network A / Network B",
     "Cast A, Cast B", "Synopsis paragraph", "Highlight 1", "Highlight 2"?)
*/
module.exports = function (year) {
  return function D(
    slug, title, enTitle, nativeTitle, douban, releaseLabel,
    episodes, genres, network, cast, synopsis, h1, h2
  ) {
    const d = {
      slug: slug,
      title: title,
      nativeTitle: nativeTitle,
      year: year,
      country: "China",
      releaseLabel: releaseLabel,
      dateKnown: true,
      status: "Completed",
      episodes: episodes || null,
      genres: genres.split(" / "),
      network: network.split(" / "),
      international: [{ platform: "WeTV / iQIYI Intl" }],
      douban: douban || null,
      cast: cast ? cast.split(", ") : null,
      synopsis: [synopsis],
      highlights: h2 ? [h1, h2] : [h1]
    };
    if (enTitle) d.officialEnglish = enTitle;
    return d;
  };
};
