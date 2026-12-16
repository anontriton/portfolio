// GitHub activity endpoint (Vercel Function). Returns the last year of
// contributions so the homepage graph stays current between deploys — the
// copy baked in at build time (scripts/fetch-contributions.mjs) is only the
// first paint. Reads the public calendar GitHub renders on profile pages, so
// no token is needed. Cached at Vercel's edge: GitHub is hit at most about
// once an hour however many people visit.

export type Day = { date: string; level: number; count: number }

export const USER = 'anontriton'

// Also imported by the build script, so there is one parser to fix when
// GitHub changes its markup.
export async function fetchDays(): Promise<Day[]> {
  const res = await fetch(`https://github.com/users/${USER}/contributions`, {
    headers: { 'User-Agent': 'iversonlai.dev' },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()

  // Each day is a <td id=… data-date=… data-level=…>; its count lives in a
  // separate <tool-tip for=id>"N contributions on …"</tool-tip>.
  const counts = new Map<string, number>()
  for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const n = m[2].match(/^(\d+) contribution/)
    counts.set(m[1], n ? Number(n[1]) : 0)
  }

  const days: Day[] = []
  for (const m of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const tag = m[0]
    const date = tag.match(/data-date="([^"]+)"/)![1]
    const level = Number(tag.match(/data-level="(\d)"/)?.[1] ?? 0)
    const id = tag.match(/\bid="([^"]+)"/)?.[1]
    days.push({ date, level, count: (id && counts.get(id)) || 0 })
  }
  if (days.length < 300) throw new Error(`only parsed ${days.length} days`)
  return days.sort((a, b) => a.date.localeCompare(b.date))
}

export async function GET() {
  try {
    const days = await fetchDays()
    return Response.json(
      { user: USER, days },
      // fresh for an hour; after that, serve the old copy while refetching
      { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' } },
    )
  } catch (err) {
    console.error('contributions fetch failed:', err)
    // the page keeps its build-time copy; don't let the edge cache the miss
    return Response.json({ user: USER, days: [] }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
  }
}
