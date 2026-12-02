import got from 'got'
import { DateTime } from 'luxon'

import { logger as parentLogger } from '../powertools'
import { Screening } from '../types'
import { extractYearFromTitle } from './utils/extractYearFromTitle'
import { guessYear } from './utils/guessYear'
import { makeScreeningsUniqueAndSorted } from './utils/makeScreeningsUniqueAndSorted'
import { removeYearSuffix } from './utils/removeYearSuffix'
import { extractScreeningsFromPages } from './utils/extractScreeningsFromPages'
import { shortMonthToNumberDutch } from './utils/monthToNumber'
import { cleanDirector } from './utils/cleanDirector'
import { titleCase } from './utils/titleCase'
import { createXray } from '../xRay'

const logger = parentLogger.createChild({
  persistentLogAttributes: {
    scraper: 'filmtheaterhilversum',
  },
})

const xray = createXray({ logger })

const PROGRAMME_URL =
  'https://filmtheaterhilversum.nl/wp-content/plugins/raadhuis-filmtheater/controllers/filter.php?day=full'

type ProgrammeMovie = {
  title: string
  url: string
  screenings: {
    date: string
    times: string[]
  }[]
}

type DetailPageResult = {
  metadata: {
    label: string
    value: string
  }[]
}

const cleanTitle = (title: string) =>
  titleCase(
    removeYearSuffix(title).replace(
      /\s+\|\s+(?:movies that matter on tour|rainbow night|royal opera(?:\s+\d{2}\/\d{2})?|mamoru hosoda retrospectief|klassieker|ontbijt\s*&\s*film|senver|met .*|laatste kans|voorpremi[eè]re|english subtitles)|europadag$/i,
      '',
    ),
  )

const extractTime = (time: string) => {
  // The room name can follow the time without a space, e.g. "19:00Boutiquezaal"
  const matchedTime = time.match(/(?<!\d)\d{1,2}:\d{2}(?!\d)/)?.[0]

  if (!matchedTime) {
    throw new Error(
      `Could not parse Filmtheater Hilversum screening time: ${time}`,
    )
  }

  return matchedTime
}

const parseScreeningDate = (dateLabel: string, time: string) => {
  const trimmedDate = dateLabel.trim()
  const trimmedTime = time.trim()

  let day: number
  let month: number
  let year: number

  if (trimmedDate === 'Vandaag') {
    ;({ day, month, year } = DateTime.now())
  } else if (trimmedDate === 'Morgen') {
    ;({ day, month, year } = DateTime.now().plus({ days: 1 }))
  } else {
    const [, dayString, monthString] = trimmedDate.split(/\s+/)
    day = Number(dayString)
    month = shortMonthToNumberDutch(monthString)
    year = guessYear({ day, month, year: DateTime.now().year })
  }

  const [hourString, minuteString] = extractTime(trimmedTime).split(':')
  const parsed = DateTime.fromObject(
    {
      year,
      month,
      day,
      hour: Number(hourString),
      minute: Number(minuteString),
    },
    {
      zone: 'Europe/Amsterdam',
    },
  )

  if (!parsed.isValid) {
    throw new Error(
      `Could not parse Filmtheater Hilversum screening date: ${dateLabel} ${time}`,
    )
  }

  return parsed.toJSDate()
}

const hasEnglishSubtitles = ({ metadata }: DetailPageResult) => {
  const metadataMap = Object.fromEntries(
    metadata.map(({ label, value }) => [label, value]),
  )

  const subtitles = metadataMap['Ondertiteling']?.toLowerCase() ?? ''

  return subtitles.includes('engels') || subtitles.includes('english')
}

const parseDirector = ({ metadata }: DetailPageResult) =>
  cleanDirector(metadata.find(({ label }) => label === 'Regie')?.value)

const parseReleaseYear = ({ metadata }: DetailPageResult) => {
  const metadataMap = Object.fromEntries(
    metadata.map(({ label, value }) => [label, value]),
  )

  const year = Number(metadataMap['Jaar'])

  return Number.isInteger(year) ? year : undefined
}

const extractFromMoviePage = async ({
  title,
  url,
  screenings,
}: ProgrammeMovie): Promise<Screening[]> => {
  const detailPage: DetailPageResult = await xray(url, {
    metadata: xray('.movie-info-row', [
      {
        label: 'div:first-child | normalizeWhitespace | trim',
        value: 'div:last-child | normalizeWhitespace | trim',
      },
    ]),
  })

  logger.debug('movie page', { title, url, detailPage })

  if (!hasEnglishSubtitles(detailPage)) {
    return []
  }

  return screenings.flatMap(({ date, times }) =>
    (times ?? []).map((time) => ({
      title: cleanTitle(title),
      year: parseReleaseYear(detailPage) ?? extractYearFromTitle(title),
      director: parseDirector(detailPage),
      url,
      cinema: 'Filmtheater Hilversum',
      date: parseScreeningDate(date, time),
    })),
  )
}

const PAUSE_BETWEEN_PAGES_MS = 1_000

const extractFromMainPage = async (): Promise<Screening[]> => {
  const html = await got(PROGRAMME_URL, {
    timeout: { request: 30_000 },
    retry: { limit: 2, maxRetryAfter: 10_000 },
  }).text()

  const movies: ProgrammeMovie[] = await xray(html, '.moviecard', [
    {
      title: 'a.movie-title h2 | normalizeWhitespace | trim',
      url: 'a.movie-title@href',
      screenings: xray('.row > .large-4 .movie-times .movie-time', [
        {
          date: 'p.movie-screenday | normalizeWhitespace | trim',
          times: ['a.movie-timeblock | normalizeWhitespace | trim'],
        },
      ]),
    },
  ])

  logger.debug('main page', { movies })

  const screenings = await extractScreeningsFromPages(
    movies.filter(({ title, url }) => title && url),
    // One page at a time, with a pause after each: the site answers 503 to
    // every request for about a minute once it gets some 60 in 20 seconds
    // (seen on 2026-12-02, a retry after a few seconds does not get past it),
    // and none of 75 pages at one per second
    async (movie) => {
      try {
        return await extractFromMoviePage(movie)
      } finally {
        await new Promise((resolve) =>
          setTimeout(resolve, PAUSE_BETWEEN_PAGES_MS),
        )
      }
    },
    { logger, url: ({ url }) => url, concurrency: 1 },
  )

  return makeScreeningsUniqueAndSorted(screenings)
}

export default extractFromMainPage
