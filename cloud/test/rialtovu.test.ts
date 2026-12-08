import { extractTitle } from '../scrapers/rialtovu'

describe('rialtovu', () => {
  describe('extractTitle', () => {
    test('drops the "Special" series prefix', () => {
      // e.g. https://griffioen.vu.nl/film/special-youri/12-12-2026-16-15
      const html = '<li class="breadcrum-item current">Special: Youri</li>'
      expect(extractTitle(html)).toBe('Youri')
    })

    test('drops the "Expat Meetup" series prefix', () => {
      const html =
        '<li class="breadcrum-item current">Expat Meetup: Coward</li>'
      expect(extractTitle(html)).toBe('Coward')
    })

    test('keeps a colon that is part of the real title', () => {
      const html = '<li class="breadcrum-item current">Kill Bill: Vol. 1</li>'
      expect(extractTitle(html)).toBe('Kill Bill: Vol. 1')
    })
  })
})
