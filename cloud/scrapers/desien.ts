import { DateTime } from 'luxon'

import { logger as parentLogger } from '../powertools'
import { Screening } from '../types'
import { extractYearFromTitle } from './utils/extractYearFromTitle'
import { makeScreeningsUniqueAndSorted } from './utils/makeScreeningsUniqueAndSorted'
import { removeYearSuffix } from './utils/removeYearSuffix'
import { cleanDirector } from './utils/cleanDirector'
import { extractAnniversaryNote } from './utils/extractNotes'
import { titleCase } from './utils/titleCase'
import { extractScreeningsFromPages } from './utils/extractScreeningsFromPages'
import { createXray } from '../xRay'

const logger = parentLogger.createChild({
  persistentLogAttributes: {
    scraper: 'desien',
  },
})

const xray = createXray({ logger })

type XRayFromMainPage = {
  url: string
  title: string
  date: string
  time: string
  director?: string
}

type XRayFromMoviePage = {
  label: string
  value: string
}

const parseScreeningDate = (date: string, time: string) => {
  const parsed = DateTime.fromFormat(`${date} ${time}`, 'yyyyMMdd HH:mm', {
    zone: 'Europe/Amsterdam',
  })

  if (!parsed.isValid) {
    throw new Error(`Could not parse De Sien screening date: ${date} ${time}`)
  }

  return parsed.toJSDate()
}

const ENGLISH_SUBS_TITLE_SUFFIX = /\s*\|\s*eng(lish)? subs$/i

// De Sien prefixes titles with a series or partner, e.g. "UQCF | Rebel Dykes"
// or "Centraal Museum | News From Home (1977)"; keep only the film title.
export const parseTitle = (title: string) =>
  extractAnniversaryNote(cleanTitle(title))

const cleanTitle = (title: string) =>
  titleCase(
    removeYearSuffix(
      title.replace(ENGLISH_SUBS_TITLE_SUFFIX, '').split(' | ').pop() ?? title,
    ),
  )

// Film page slugs sometimes end in the release year, e.g. /uqcf-rebel-dykes-2021/
const extractYearFromUrl = (url: string) => {
  const year = url.match(/-((?:19|20)\d{2})\/?$/)?.[1]
  return year ? Number(year) : undefined
}

// The "English No Problem" selection is also on films that are shown without
// English subtitles (Die Hard has Dutch ones, Demolition Man none), so only an
// explicit mention counts: the "ondertiteling" field of the film page, e.g.
// 'English' or 'Engels', or an "| Eng subs" title suffix.
export const hasEnglishSubtitles = (title: string, subtitles = '') =>
  /eng/i.test(subtitles) || ENGLISH_SUBS_TITLE_SUFFIX.test(title)

const extractFromMoviePage = async (
  group: XRayFromMainPage[],
): Promise<Screening[]> => {
  const [{ url }] = group

  // e.g. [{ label: 'regie', value: 'John McTiernan' }, { label: 'ondertiteling', value: 'Nederlands' }]
  const info: XRayFromMoviePage[] = await xray(url, '.movie-info li', [
    {
      label: 'small | normalizeWhitespace | trim',
      value: 'big | normalizeWhitespace | trim',
    },
  ])
  const subtitles = info.find(({ label }) => label === 'ondertiteling')?.value

  return group
    .filter(({ title }) => hasEnglishSubtitles(title, subtitles))
    .map(({ title, date, time, director }) => ({
      ...parseTitle(title),
      year: extractYearFromTitle(title) ?? extractYearFromUrl(url),
      director: cleanDirector(director),
      url,
      cinema: 'De Sien',
      date: parseScreeningDate(date, time),
    }))
}

const extractFromMainPage = async (): Promise<Screening[]> => {
  const results: XRayFromMainPage[] = await xray(
    'https://desienfilm.nl/films?filter=englishsubs&datum=alle-tijden',
    'a.item.element',
    [
      {
        url: '@href',
        title: 'h2 | normalizeWhitespace | trim',
        date: '@data-date',
        time: '.cont .date | normalizeWhitespace | trim',
        director: '.info .regie | normalizeWhitespace | trim',
      },
    ],
  )

  logger.debug('main page', { results })

  // The listing doesn't say which screenings have English subtitles, so every
  // film's own page is fetched; the screenings of a film share that page
  const groups = Object.values(
    Object.groupBy(results, ({ url }) => url),
  ) as XRayFromMainPage[][]

  const screenings = await extractScreeningsFromPages(
    groups,
    extractFromMoviePage,
    { logger, url: ([{ url }]) => url },
  )

  return makeScreeningsUniqueAndSorted(screenings)
}

export default extractFromMainPage
