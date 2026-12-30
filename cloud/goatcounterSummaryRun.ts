// Prints the GoatCounter summary of the last 7 days, see goatcounterSummary.ts:
//
//   pnpm goatcounter:summary
import { type Hit, summarise } from './goatcounterSummary'

const SITE = 'https://expatcinema.goatcounter.com'

// GoatCounter's edge cache sometimes answers a valid request with its HTML
// error page: a 404 seen from the weekly audit's sandbox on 2026-12-08 and
// 12-15, and from teatree on 2026-12-30, where the same request worked a
// minute later. So ask again a few times before giving up.
const ATTEMPTS = 4

const get = async (path: string, token: string): Promise<any> => {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`${SITE}/api/v0${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (response.ok) {
      // the API allows 4 requests per second
      await new Promise((resolve) => setTimeout(resolve, 300))
      return response.json()
    }

    // An HTML error page says little in its first 200 characters, so also
    // show who answered it
    const body = (await response.text()).replace(/\s+/g, ' ')
    const title = body.match(/<title>(.*?)<\/title>/i)?.[1]
    const headers = ['content-type', 'server', 'via']
      .map((name) => `${name}: ${response.headers.get(name) ?? '-'}`)
      .join(', ')
    const message = `${SITE}/api/v0${path}: ${response.status} (${headers}) ${title ?? body.slice(0, 200)}`

    // a 401 or 403 means a wrong token, which asking again won't fix
    const retryable = response.status === 404 || response.status >= 500
    if (!retryable || attempt === ATTEMPTS) throw new Error(message)
    console.error(`${message}, trying again (${attempt}/${ATTEMPTS - 1})`)
    await new Promise((resolve) => setTimeout(resolve, 1000 * attempt))
  }
}

const run = async () => {
  const token = process.env.GOATCOUNTER_API_TOKEN
  if (!token) throw new Error('GOATCOUNTER_API_TOKEN is not set')

  // 7 whole days ending at the start of the current hour
  const end = new Date()
  end.setUTCMinutes(0, 0, 0)
  const start = new Date(end.getTime() - 7 * 24 * 3600 * 1000)
  const range = `start=${start.toISOString()}&end=${end.toISOString()}`

  const totals = await get(`/stats/total?${range}`, token)

  const hits: Hit[] = []
  const seen: number[] = []
  for (;;) {
    const exclude = seen.length ? `&exclude_paths=${seen.join(',')}` : ''
    const page = await get(`/stats/hits?${range}&limit=100${exclude}`, token)
    for (const hit of page.hits) {
      hits.push({ path: hit.path, count: hit.count, event: hit.event })
      seen.push(hit.path_id)
    }
    if (!page.more || page.hits.length === 0) break
  }

  console.log(summarise(hits, totals.total))
}

run().catch((error) => {
  console.error(error)
  process.exit(1)
})
