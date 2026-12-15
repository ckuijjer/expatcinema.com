import { cleanTitle, hasEnglishSubtitles, parseYear } from '../scrapers/natlab'

// The details of https://www.natlab.nl/nl/programma/train-to-busan-k-wave-d8dv, as on 2026-10-07:
// <dt>Regie</dt><dd>Yeon Sang-ho</dd> <dt>Speelduur</dt><dd>118 min</dd>
// <dt>Jaar</dt><dd>2016</dd> <dt>Land</dt><dd>Zuid-Korea</dd> <dt>Ondertiteling</dt><dd>Engels</dd>
const TRAIN_TO_BUSAN = {
  Regie: 'Yeon Sang-ho',
  Speelduur: '118 min',
  Jaar: '2016',
  Land: 'Zuid-Korea',
  Ondertiteling: 'Engels',
}

// https://www.natlab.nl/nl/programma/children-who-chase-lost-voices-6r42 has "Jaar" 2011
const CHILDREN = { Regie: 'Makoto Shinkai', Speelduur: '116 min', Jaar: '2011' }

describe('parseYear', () => {
  test('reads the "Jaar"', () => {
    expect(parseYear(TRAIN_TO_BUSAN)).toBe(2016)
    expect(parseYear(CHILDREN)).toBe(2011)
  })

  test('has no year without "Jaar"', () => {
    expect(
      parseYear({ Regie: 'Yeon Sang-ho', Speelduur: '118 min' }),
    ).toBeUndefined()
  })

  test('has no year for an empty list', () => {
    expect(parseYear({})).toBeUndefined()
  })

  test.each([
    ['empty', ''],
    ['a range', '2016-2018'],
    ['text', 'onbekend'],
    ['too old', '1700'],
    ['too far in the future', '2100'],
  ])('has no year for %s', (_name, Jaar) => {
    expect(parseYear({ Jaar })).toBeUndefined()
  })

  test('ignores a year in other details', () => {
    expect(parseYear({ Speelduur: '2016' })).toBeUndefined()
  })
})

describe('hasEnglishSubtitles', () => {
  test('from the "Ondertiteling" detail', () => {
    expect(
      hasEnglishSubtitles({
        title: 'Train to Busan',
        genres: ['FILM'],
        metadata: { Ondertiteling: 'Engels' },
      }),
    ).toBe(true)
  })

  test('from the ENGELSE ONDERTITELING genre', () => {
    expect(
      hasEnglishSubtitles({
        title: 'Some Film',
        genres: ['FILM', 'ENGELSE ONDERTITELING'],
        metadata: {},
      }),
    ).toBe(true)
  })

  // https://www.natlab.nl/nl/programma/naza-eng-subs-5jcy (2026-10-20): "Naza
  // [ENG SUBS]" with "Ondertiteling" still "Nederlands" on the page itself
  test('from a "[En Subs]" marker in the title', () => {
    expect(
      hasEnglishSubtitles({
        title: 'De Wereld in Eindhoven [En Subs]',
        genres: ['FILM'],
        metadata: { Ondertiteling: 'Nederlands' },
      }),
    ).toBe(true)
  })

  test('not from the "NO DUTCH REQUIRED" genre alone', () => {
    expect(
      hasEnglishSubtitles({
        title: 'Club Kid',
        genres: ['FILM', 'NO DUTCH REQUIRED'],
        metadata: { Ondertiteling: 'Nederlands' },
      }),
    ).toBe(false)
  })

  test('from a "[Eng Subs]" marker in the title, any case', () => {
    expect(
      hasEnglishSubtitles({
        title: 'Naza [ENG SUBS]',
        genres: ['FILM'],
        metadata: { Ondertiteling: 'Nederlands' },
      }),
    ).toBe(true)
  })

  test('false without any English signal', () => {
    expect(
      hasEnglishSubtitles({
        title: 'Toutes Directions',
        genres: ['FILM'],
        metadata: { Ondertiteling: 'Nederlands' },
      }),
    ).toBeFalsy()
  })
})

describe('cleanTitle', () => {
  test.each([
    ['K-Wave | Train to Busan', 'Train to Busan'],
    ['Train to Busan | K-Wave', 'Train to Busan'],
    [
      'Children Who Chase Lost Voices | Expat Cinema',
      'Children Who Chase Lost Voices',
    ],
    ['Burning (English Subs)', 'Burning'],
    ['Burning [Eng Subs]', 'Burning'],
    ['De Wereld in Eindhoven [En Subs]', 'De Wereld in Eindhoven'],
    ['Burning', 'Burning'],
  ])('turns %s into %s', (title, expected) => {
    expect(cleanTitle(title)).toBe(expected)
  })
})
