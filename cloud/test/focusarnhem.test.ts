import {
  ENGLISH_SUBS_TITLE_PREFIX,
  hasEnglishSubtitlesTag,
} from '../scrapers/focusarnhem'

describe('focusarnhem', () => {
  describe('ENGLISH_SUBS_TITLE_PREFIX', () => {
    test.each([
      ['English subtitles: Violette', 'Violette'],
      ['English subs: Palestine 36', 'Palestine 36'],
      ['Expat Cinema: Fjord', 'Fjord'],
    ])('strips the prefix of %s', (title, expected) => {
      expect(ENGLISH_SUBS_TITLE_PREFIX.test(title)).toBe(true)
      expect(title.replace(ENGLISH_SUBS_TITLE_PREFIX, '')).toBe(expected)
    })

    test('does not match a plain title', () => {
      expect(ENGLISH_SUBS_TITLE_PREFIX.test('Violette')).toBe(false)
    })
  })

  describe('hasEnglishSubtitlesTag', () => {
    test('recognises the eng subs tag', () => {
      expect(hasEnglishSubtitlesTag({ tags: [{ name: 'eng subs' }] })).toBe(
        true,
      )
    })

    test('is false without a matching tag', () => {
      expect(hasEnglishSubtitlesTag({ tags: [{ name: 'Q&A' }] })).toBe(false)
      expect(hasEnglishSubtitlesTag({ tags: null })).toBe(false)
    })
  })
})
