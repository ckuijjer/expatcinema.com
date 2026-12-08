import { hasEnglishSubtitles } from '../scrapers/desien'

describe('desien', () => {
  describe('hasEnglishSubtitles', () => {
    test.each(['English', 'Engels'])(
      'counts a film page that says the subtitles are %s',
      (subtitles) => {
        expect(hasEnglishSubtitles('Club Heaven', subtitles)).toBe(true)
      },
    )

    test.each(['Nederlands', 'Geen ondertiteling', 'No subs', 'n.v.t.'])(
      'does not count a film page with %s subtitles, whatever its selection',
      (subtitles) => {
        expect(hasEnglishSubtitles('Die Hard (1988)', subtitles)).toBe(false)
      },
    )

    test('does not count a film page without a subtitles field', () => {
      expect(hasEnglishSubtitles('Carol (2015)', undefined)).toBe(false)
    })

    test('counts an "| Eng subs" title suffix', () => {
      expect(hasEnglishSubtitles('Fjord | Eng Subs', undefined)).toBe(true)
    })
  })
})
