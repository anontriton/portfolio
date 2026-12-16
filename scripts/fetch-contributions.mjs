// Fetches the last year of GitHub contributions at build time and writes
// src/generated/contributions.json — the graph's first paint. The page then
// refreshes itself from /api/contributions, which shares the parser imported
// here (Node runs the .ts file directly). On failure this writes an empty
// file — a flaky network never breaks a build.

import { mkdir, writeFile } from 'node:fs/promises'
import { USER, fetchDays } from '../api/contributions.ts'

const OUT = new URL('../src/generated/contributions.json', import.meta.url)

let data = { user: USER, days: [] }
try {
  data.days = await fetchDays()
  console.log(`contributions: ${data.days.length} days, ${data.days.reduce((s, d) => s + d.count, 0)} total`)
} catch (err) {
  console.warn(`contributions: skipped (${err.message})`)
}
await mkdir(new URL('.', OUT), { recursive: true })
await writeFile(OUT, JSON.stringify(data))
