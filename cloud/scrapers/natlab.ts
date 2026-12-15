import { DateTime } from 'luxon'
import Xray from 'x-ray'

import { logger as parentLogger } from '../powertools'
import { Screening } from '../types'
import { guessYear } from './utils/guessYear'
import { shortMonthToNumberDutch } from './utils/monthToNumber'
import { extractScreeningsFromPages } from './utils/extractScreeningsFromPages'
import { splitTime } from './utils/splitTime'
import { cleanDirector } from './utils/cleanDirector'
import { titleCase } from './utils/titleCase'
import xRayPuppeteer from '../xRayPuppeteer'
import { normalizeWhitespace, trim } from './utils/xrayFilters'

const logger = parentLogger.createChild({
  persistentLogAttributes: {
    scraper: 'natlab',
  },
})

// natlab.nl is behind Bunny Shield, which answers a plain request (got, curl,
// also from a home connection) and headless Chromium with its default
// 'HeadlessChrome' user agent with a 403 "Establishing a secure connection..."
// JS challenge (from 2026-12-07; before that a CDN gate that sent / -> /csq/ ->
// / in a loop until it got its token cookie back). Chromium with a regular
// Chrome user agent gets through, as it does for chasse.nl.
const xray = Xray({ filters: { trim, normalizeWhitespace } })
  .driver(
    xRayPuppeteer({
      logger,
      hideHeadlessUserAgent: true,
      // The page can still be the challenge when it has loaded (it was for 24
      // of 36 pages on 2026-12-15); wait until the real page replaces it
      interactWithPage: async (page) => {
        await page.waitForFunction(
          "!document.title.startsWith('Establishing a secure connection')",
          { timeout: 30_000 },
        )
      },
      waitForOptions: { timeout: 60_000, waitUntil: 'networkidle2' },
    }),
  )
  .concurrency(1)

type XRayFromMainPage = {
  url: string
  title: string
}

type NatlabMoviePage = {
  title: string
  screenings: {
    date: string
    times: string[]
  }[]
  metadata: {
    key: string[]
    value: string[]
  }
  genres: string[]
}

export const cleanTitle = (title: string) =>
  titleCase(
    title
      .replace(/ \| Expat Cinema$/i, '')
      .replace(/^K-Wave \| /i, '') // 'K-Wave | Train to Busan'
      .replace(/ \| K-Wave$/i, '')
      .replace(/ \(English Subs\)$/i, '')
      .replace(/ \[Eng? Subs\]$/i, ''), // 'Burning [Eng Subs]', 'De Wereld in Eindhoven [En Subs]'
  )

// The details list the year of the film, e.g. <dt>Jaar</dt><dd>2016</dd>
// A film without a "Jaar" has no year.
export const parseYear = (metadata: Record<string, string | undefined>) => {
  const year = /^\s*(\d{4})\s*$/.exec(metadata.Jaar ?? '')?.[1]

  return year &&
    Number(year) >= 1888 &&
    Number(year) <= new Date().getFullYear() + 2
    ? Number(year)
    : undefined
}

// A film is tagged English either via the "Ondertiteling" detail, the
// ENGELSE ONDERTITELING genre, or a "[Eng Subs]" / "[En Subs]" marker in the title (e.g.
// 'Naza [ENG SUBS]')
export const hasEnglishSubtitles = (movie: {
  title: string
  genres: string[]
  metadata: Record<string, string | undefined>
}) =>
  movie.metadata.Ondertiteling?.includes('Engels') ||
  movie.genres.includes('ENGELSE ONDERTITELING') ||
  /\[Eng? Subs\]/i.test(movie.title)

const extractFromMoviePage = async ({
  url,
  title,
}: XRayFromMainPage): Promise<Screening[]> => {
  const scrapeResult = (await xray(url, {
    title: 'h1 | normalizeWhitespace | trim',
    screenings: xray('.subshow', [
      {
        date: '.date | normalizeWhitespace | trim',
        times: ['.movie-time-start | normalizeWhitespace | trim'],
      },
    ]),
    metadata: xray('.metaWrapper .infoList', {
      key: ['dt | normalizeWhitespace | trim'],
      value: ['dd | normalizeWhitespace | trim'],
    }),
    genres: ['.meta .genres li | normalizeWhitespace | trim'],
  })) as NatlabMoviePage

  logger.debug('movie page', { scrapeResult })

  // A page that Bunny Shield blocked has no title, and would otherwise count
  // as a film without English subtitles
  if (!scrapeResult.title) {
    logger.warn('movie page without a title, maybe blocked', { url })
    return []
  }

  // example
  // {"title":"The Zone of Interest | Expat Cinema","screenings":[{"date":"zo 14 apr","times":["14:30"]}]}}
  const metadata = Object.fromEntries(
    scrapeResult.metadata.key.map((key: string, index: number) => [
      key,
      scrapeResult.metadata.value[index],
    ]),
  )
  logger.debug('metadata', { metadata })

  if (
    !hasEnglishSubtitles({
      title: scrapeResult.title,
      genres: scrapeResult.genres,
      metadata,
    })
  ) {
    logger.debug('no English subtitles', { url, title })
    return []
  }

  const filmYear = parseYear(metadata)
  const director = cleanDirector(metadata.Regie)

  logger.debug('screenings', { screenings: scrapeResult.screenings })

  const screenings: Screening[] = scrapeResult.screenings.flatMap(
    (screening: NatlabMoviePage['screenings'][number]) => {
      return screening.times.map((time: string) => {
        const [_dayOfWeek, dayString, monthString] = screening.date.split(/\s+/)
        const day = Number(dayString)

        const month = shortMonthToNumberDutch(monthString)
        const [hour, minute] = splitTime(time)

        const year = guessYear({
          day,
          month,
          hour,
          minute,
        })

        const date = DateTime.fromObject({
          year,
          day,
          month,
          hour,
          minute,
        }).toJSDate()

        return {
          title: cleanTitle(scrapeResult.title),
          year: filmYear,
          director,
          url,
          cinema: 'Natlab',
          date,
        }
      })
    },
  )

  logger.debug('screenings', { screenings })
  return screenings
}

const extractFromMainPage = async () => {
  const url =
    'https://www.natlab.nl/nl/programma/film?start=&end=&genres%5B%5D=119' // genre 119 = FILM

  const scrapeResult: XRayFromMainPage[] = await xray(
    url,
    '.listWrapper ul li',
    [
      {
        url: 'a.desc@href',
        title: 'a h2.title',
      },
    ],
  )

  logger.debug('main page', { scrapeResult })

  const screenings = await extractScreeningsFromPages(
    scrapeResult,
    extractFromMoviePage,
    { logger, url: ({ url }) => url },
  )

  logger.debug('screenings', { screenings })

  return screenings
}

export default extractFromMainPage
