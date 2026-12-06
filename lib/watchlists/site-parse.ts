// Anwesh's site (blegarchives.anweshbasu.chatgpt.site/movies-tv) lists the
// films he and Diya want to watch under "Want to Watch", in
// <section id="movie-watchlist">. Each film is an <article> with a poster
// (/posters/watchlist-spotlight_2015.jpg) and an <h4> title, sometimes with
// "(2015)" on the end. Films they've seen are under "All Time Favorites", in
// <section id="favorites">: an <h3> title and a <p class="poster-card-year">.
// Pure parsing, so it's tested against a saved page.

export interface SiteFilm {
  title: string
  year: number | null
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " "
}

function decode(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (match, code: string) => {
      if (code[0] === "#") {
        const n =
          code[1].toLowerCase() === "x"
            ? parseInt(code.slice(2), 16)
            : parseInt(code.slice(1), 10)
        return Number.isFinite(n) ? String.fromCodePoint(n) : match
      }
      return ENTITIES[code.toLowerCase()] ?? match
    }
  )
}

// A shelf runs from its <section id="..."> to the next top-level section
// heading (<h2>) or the end of the page
function shelfHtml(html: string, id: string): string {
  const start = html.search(new RegExp(`<section[^>]*id="${id}"`))
  if (start === -1) return ""
  const rest = html.slice(start)
  const heading = rest.indexOf("</h2>")
  const next = heading === -1 ? -1 : rest.indexOf("<h2", heading)
  return next === -1 ? rest : rest.slice(0, next)
}

function parseShelf(html: string, id: string): SiteFilm[] {
  const films: SiteFilm[] = []
  const seen = new Set<string>()
  for (const [, article] of shelfHtml(html, id).matchAll(
    /<article\b[^>]*>([\s\S]*?)<\/article>/g
  )) {
    const heading = /<h[34][^>]*>([\s\S]*?)<\/h[34]>/.exec(article)
    if (!heading) continue
    let title = decode(heading[1].replace(/<[^>]+>/g, "")).trim()
    let year: number | null = null
    const inTitle = /\s*\((\d{4})\)$/.exec(title)
    const inYearLine = /class="poster-card-year"[^>]*>\s*(\d{4})/.exec(article)
    if (inTitle) {
      year = Number(inTitle[1])
      title = title.slice(0, inTitle.index).trim()
    } else if (inYearLine) {
      year = Number(inYearLine[1])
    } else {
      const src = /<img[^>]*src="([^"]+)"/.exec(article)?.[1] ?? ""
      const inFile = /_(\d{4})\.[a-z]+$/i.exec(src)
      if (inFile) year = Number(inFile[1])
    }
    const key = `${title.toLowerCase()}|${year ?? ""}`
    if (!title || seen.has(key)) continue
    seen.add(key)
    films.push({ title, year })
  }
  return films
}

export function parseWantToWatch(html: string): SiteFilm[] {
  return parseShelf(html, "movie-watchlist")
}

// "All Time Favorites": the films Anwesh has seen and loved
export function parseFavorites(html: string): SiteFilm[] {
  return parseShelf(html, "favorites")
}

export interface SearchResult {
  id?: number | null
  title?: string | null
  release_date?: string | null
  vote_count?: number | null
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(the|a|an) /, "")

const yearOf = (date: string | null | undefined) => {
  const y = Number((date ?? "").slice(0, 4))
  return Number.isInteger(y) && y > 0 ? y : null
}

// The TMDb search result that is this film, or null when none is a confident
// match. The exact title wins; a year must agree within one (release dates
// differ by country). Without an exact title, only the top result can match,
// and only when the year agrees.
export function pickSearchMatch(
  results: SearchResult[],
  title: string,
  year: number | null
): number | null {
  const want = normalize(title)
  const yearOk = (r: SearchResult) => {
    if (year === null) return true
    const y = yearOf(r.release_date)
    return y !== null && Math.abs(y - year) <= 1
  }
  const valid = results.filter(
    (r): r is SearchResult & { id: number } => typeof r.id === "number"
  )
  const exact = valid.filter(
    r => normalize(r.title ?? "") === want && yearOk(r)
  )
  // Without a year, remakes and shorts share the title: the best-known wins.
  // With one, TMDb's own order (popularity) is kept.
  if (year === null) {
    exact.sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0))
  }
  if (exact[0]) return exact[0].id
  const top = valid[0]
  return top && year !== null && yearOk(top) ? top.id : null
}
