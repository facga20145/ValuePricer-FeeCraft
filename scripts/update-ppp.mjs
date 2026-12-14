// Regenera public/ppp-fallback.json con el nivel de precios (PPP / tipo de
// cambio de mercado, EE. UU. = 1) de cada país, desde la API del Banco Mundial.
// Uso: pnpm update:ppp
import { writeFile } from 'node:fs/promises'

const API = 'https://api.worldbank.org/v2'
const MAX_AGE_YEARS = 5

async function getJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`)
  return res.json()
}

// Solo países reales: los agregados (regiones, grupos de ingreso) tienen region "NA".
const [, countries] = await getJson(`${API}/country?format=json&per_page=400`)
const realCountries = new Set(countries.filter((c) => c.region.id !== 'NA').map((c) => c.iso2Code))

const [, rows] = await getJson(
  `${API}/country/all/indicator/PA.NUS.PPP;PA.NUS.FCRF?format=json&source=2&mrv=${MAX_AGE_YEARS}&per_page=5000`,
)

/** iso2 → año → { ppp, fx } */
const byCountry = new Map()
for (const r of rows) {
  if (r.value == null || !realCountries.has(r.country.id)) continue
  const years = byCountry.get(r.country.id) ?? new Map()
  const entry = years.get(r.date) ?? {}
  entry[r.indicator.id === 'PA.NUS.PPP' ? 'ppp' : 'fx'] = r.value
  years.set(r.date, entry)
  byCountry.set(r.country.id, years)
}

const latestYear = Math.max(...[...byCountry.values()].flatMap((y) => [...y.keys()].map(Number)))
const levels = {}
for (const [iso2, years] of [...byCountry].sort(([a], [b]) => a.localeCompare(b))) {
  // El año más reciente con los dos datos: mezclar años distorsiona el ratio.
  const year = [...years.keys()].sort().reverse().find((y) => years.get(y).ppp && years.get(y).fx)
  if (!year || Number(year) < latestYear - MAX_AGE_YEARS) continue
  const { ppp, fx } = years.get(year)
  const level = Math.round((ppp / fx) * 1000) / 1000
  if (level > 0.05 && level < 5) levels[iso2] = { level, year: Number(year) }
}
levels.US = { level: 1, year: levels.US?.year ?? latestYear }

const out = {
  source: 'Banco Mundial (PA.NUS.PPP / PA.NUS.FCRF)',
  generatedAt: new Date().toISOString().slice(0, 10),
  levels,
}
await writeFile(new URL('../public/ppp-fallback.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log(`${Object.keys(levels).length} países, datos hasta ${latestYear}`)
