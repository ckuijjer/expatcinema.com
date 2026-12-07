import { DateTime } from 'luxon'

import { logger as parentLogger } from '../powertools'
import { Screening } from '../types'
import { pauseAfter } from './utils/pauseAfter'
import { extractScreeningsFromPages } from './utils/extractScreeningsFromPages'
import { makeScreeningsUniqueAndSorted } from './utils/makeScreeningsUniqueAndSorted'
import { fullMonthToNumberDutch } from './utils/monthToNumber'
import { cleanDirector } from './utils/cleanDirector'
import { titleCase } from './utils/titleCase'
import { createXray } from '../xRay'

const logger = parentLogger.createChild({
  persistentLogAttributes: {
    scraper: 'filmhuislumen',
  },
})

const xray = createXray({
  filters: {
    cleanTitle: (value) =>
      typeof value === 'string'
        ? titleCase(
            value
              .replace(/\s+\(.*\)$/, '') // e.g. (English subtitles), (+English subtitles // Expat Cinema)
              .replace(/\s+\[.*\]$/, '') // e.g. EL SUSPIRO DEL SILENCIO [THE WHISPER OF SILENCE] => EL SUSPIRO DEL SILENCIO
              .replace(/\s+\|\|.*$/, '') // e.g. TAMPOPO || A TASTE OF ASIA || + ENGLISH SUBTITLES => TAMPOPO
              .replace(/\s+–\s+25th anniversary/i, '') // e.g. Legally Blonde – 25th anniversary => Legally Blonde
              .replace(/^.*:/, '') // e.g. Expat Cinema:
              .replace(/ \+ English Subtitles/i, ''), // e.g.  + English Subtitles
          )
        : value,
  },
  logger,
})

type XRayFromMainPage = {
  title: string
  url: string
}

type XRayFromMoviePage = {
  title: string
  language: string
  subtitles: string
  year: string
  directors?: string[]
  screenings: {
    date: string
    times: string[]
  }[]
}

// Parses dates like "Vandaag", "Morgen", "21 maart 2026"
const parseDate = (date: string) => {
  const trimmed = date.trim()
  if (trimmed === 'Vandaag') {
    const { day, month, year } = DateTime.now()
    return { day, month, year }
  } else if (trimmed === 'Morgen') {
    const { day, month, year } = DateTime.now().plus({ days: 1 })
    return { day, month, year }
  } else {
    // e.g. "21 maart 2026"
    const parts = trimmed.split(/\s+/)
    const day = Number(parts[0])
    const month = fullMonthToNumberDutch(parts[1])
    const year = Number(parts[2])
    return { day, month, year }
  }
}

const hasEnglishSubtitles = (movie: XRayFromMoviePage) => {
  const subtitles = movie.subtitles?.toLowerCase() ?? ''
  const title = movie.title?.toLowerCase() ?? ''

  // Film with English subtitles
  if (subtitles.includes('engels')) return true

  // Title-based fallback
  if (
    title.includes('engels ondertiteld') ||
    title.includes('english subtitles')
  )
    return true

  return false
}

const extractFromMoviePage = async ({
  title,
  url,
}: XRayFromMainPage): Promise<Screening[]> => {
  const movie: XRayFromMoviePage = await xray(url, {
    title: 'h1.wp-block-post-title | cleanTitle | trim',
    language: 'p.field-language .value | normalizeWhitespace | trim',
    subtitles: 'p.field-subtitles .value | normalizeWhitespace | trim',
    year: 'p.field-year .value | normalizeWhitespace | trim',
    directors: ['.taxonomy-director a | normalizeWhitespace | trim'],
    screenings: xray('#voorstellingen .wp-block-group:has(> .datum-tekst)', [
      {
        date: '.datum-tekst | normalizeWhitespace | trim',
        times: ['a.voorstelling-tijd time@datetime'],
      },
    ]),
  })

  logger.debug('extractFromMoviePage', { movie })

  if (!hasEnglishSubtitles(movie)) {
    return []
  }

  const screenings: Screening[] = movie.screenings
    .filter(({ date }) => date) // skip rows without a date (e.g. separator divs)
    .flatMap(({ date, times }) => {
      const { day, month, year } = parseDate(date)
      const releaseYear = Number(movie.year) || undefined

      return (times ?? []).map((time) => {
        const [hourStr, minuteStr] = time.split(':')
        const hour = Number(hourStr)
        const minute = Number(minuteStr)

        return {
          title: movie.title,
          year: releaseYear,
          director: cleanDirector((movie.directors ?? []).join(', ')),
          url,
          cinema: 'Filmhuis Lumen',
          date: DateTime.fromObject({
            day,
            month,
            year,
            hour,
            minute,
          }).toJSDate(),
        }
      })
    })

  return screenings
}

const PAUSE_BETWEEN_PAGES_MS = 1_000

const extractFromMainPage = async () => {
  // The english-expat page lists films tagged with reeksen-english / reeksen-expat-cinema
  const englishScrapeResult: XRayFromMainPage[] = await xray(
    'https://filmhuis-lumen.nl/specials/english-expat/',
    'li.wp-block-post',
    [
      {
        title:
          '.wp-block-post-title a | normalizeWhitespace | cleanTitle | trim',
        url: '.wp-block-post-title a@href',
      },
    ],
  )

  const programmaScrapeResult: XRayFromMainPage[] = await xray(
    'https://filmhuis-lumen.nl/programma/',
    'li.wp-block-post',
    [
      {
        title:
          '.wp-block-post-title a | normalizeWhitespace | cleanTitle | trim',
        url: '.wp-block-post-title a@href',
      },
    ],
  )

  // combine results and remove duplicates by URL
  const scrapeResult = [
    ...englishScrapeResult,
    ...programmaScrapeResult,
  ].filter(
    (item, index, self) =>
      item.url && index === self.findIndex((t) => t.url === item.url),
  )

  logger.debug('scrape result', { scrapeResult })

  const screenings: Screening[] = await extractScreeningsFromPages(
    scrapeResult,
    // One page at a time, a second apart: the relay logged 33 503s among 109
    // requests in a few seconds on 2026-12-07, as Filmtheater Hilversum did
    pauseAfter(PAUSE_BETWEEN_PAGES_MS, extractFromMoviePage),
    { logger, url: ({ url }) => url, concurrency: 1 },
  )

  logger.debug('screenings found', { screenings })

  return makeScreeningsUniqueAndSorted(screenings)
}

export default extractFromMainPage
