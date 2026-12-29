import { getManualTitleOverride } from '../metadata/manualTitleOverrides'

describe('Shall We Dance?', () => {
  // the 30th anniversary screenings are of the 1996 film, not the 2004 remake
  test.each([
    ['Shall We Dance?', 1996],
    ['Shall We Dance?', 2026],
    ['Shall We Dance?', undefined],
    ['Shall We Dance? (30th Anniversary)', undefined],
    ['Shall We Dance? (30th Anniversary)', 1996],
    ['Shall We Dance? - 30th Anniversary', undefined],
  ])('%s (%s) is the 1996 film', (title, year) => {
    expect(getManualTitleOverride(title, year)?.tmdbId).toBe(11239)
  })

  test('does not apply to another title', () => {
    expect(getManualTitleOverride('Shall We Dance Again?')).toBeUndefined()
  })
})

describe('The Wig', () => {
  test("is Emiliano Rocha Minter's La peluca, not the 2005 film", () => {
    expect(
      getManualTitleOverride('the Wig (+ the Flesh Dress Short)')?.tmdbId,
    ).toBe(1207380)
  })
})

describe('Tampopo', () => {
  test('is the 1985 film, whatever year a screening gives', () => {
    expect(getManualTitleOverride('Tampopo (Incl. Ramen)')?.tmdbId).toBe(11830)
    expect(getManualTitleOverride('Tampopo (Incl. Ramen)', 1988)?.tmdbId).toBe(
      11830,
    )
  })
})

describe("Andiamo a Bere L'ultima", () => {
  test("is Francesco Sossai's Le città di pianura (The Last One for the Road)", () => {
    expect(
      getManualTitleOverride("Andiamo a Bere L'ultima", 2025)?.tmdbId,
    ).toBe(1462322)
  })
})

describe('Suzaki Paradise Red Light', () => {
  test("is Yuzo Kawashima's Suzaki Paradise: Red Light District", () => {
    expect(
      getManualTitleOverride('Suzaki Paradise Red Light', 1956)?.tmdbId,
    ).toBe(125222)
  })
})

describe('Temple of the Wild Geese', () => {
  test("is Yuzo Kawashima's The Temple of Wild Geese", () => {
    expect(
      getManualTitleOverride('Temple of the Wild Geese', 1962)?.tmdbId,
    ).toBe(333361)
  })
})

describe('The Sun in the Last Days of the Shogunate', () => {
  test('is the 1957 Yuzo Kawashima film, not the 2017 film of the same English title', () => {
    expect(
      getManualTitleOverride('The Sun in the Last Days of the Shogunate', 1957)
        ?.tmdbId,
    ).toBe(125217)
  })
})

describe('No Way Down', () => {
  // Lab111 scrapes this as "Imagine Film Festival: No Way Down"; the shared-label
  // retry strips the festival prefix and looks up "No Way Down" again, so one
  // override entry covers both De Filmhallen and Lab111.
  test('is Kraken', () => {
    expect(getManualTitleOverride('No Way Down', 2026)?.tmdbId).toBe(1571766)
    expect(getManualTitleOverride('No Way Down')?.tmdbId).toBe(1571766)
  })
})

describe('Cinema Aperitivo: Cold War', () => {
  test("is Paweł Pawlikowski's Cold War (Zimna wojna)", () => {
    expect(
      getManualTitleOverride(
        'Cold War (Incl. Drink and Antipasti Platter)',
        2018,
      )?.tmdbId,
    ).toBe(440298)
  })
})

describe('Interstella 5555', () => {
  test('is the 2003 Daft Punk / Leiji Matsumoto film', () => {
    expect(
      getManualTitleOverride(
        "Daft Punk & Leiji Matsumoto's Interstella 5555: the 5tory of the 5ecret 5tar 5ystem",
        2003,
      )?.tmdbId,
    ).toBe(11049)
  })
})

describe('The Time Masters', () => {
  test("is René Laloux's Les Maîtres du temps (1982)", () => {
    expect(
      getManualTitleOverride('The Time Masters Incl. Introduction', 1982)
        ?.tmdbId,
    ).toBe(22501)
  })
})

describe('The Promised Land', () => {
  test("is Andrzej Wajda's Ziemia obiecana (1975)", () => {
    expect(getManualTitleOverride('The Promised Land')?.tmdbId).toBe(511)
  })
})

describe('La Cosa En La Niebla', () => {
  test("is Chedey Reyes' The Thing in the Fog (2025), not the other TMDB entry for the same title", () => {
    expect(
      getManualTitleOverride(
        'La Cosa En La Niebla Aka the Thing in the Fog',
        2025,
      )?.tmdbId,
    ).toBe(1426755)
  })
})

describe('The Clearing', () => {
  test("is Sabine Groenewegen's 2026 documentary, not a different, more popular film of the same title", () => {
    expect(getManualTitleOverride('The Clearing', 2027)?.tmdbId).toBe(1708579)
  })
})

describe('The Eight Diagram Pole Fighter - Rumble in Hong Kong', () => {
  test("is Lau Kar-leung's 1984 film, whatever year Rialto's page gives", () => {
    expect(
      getManualTitleOverride(
        'The Eight Diagram Pole Fighter - Rumble in Hong Kong',
        2026,
      )?.tmdbId,
    ).toBe(32520)
    expect(
      getManualTitleOverride(
        'The Eight Diagram Pole Fighter - Rumble in Hong Kong',
      )?.tmdbId,
    ).toBe(32520)
  })
})

describe('King Boxer - Rumble in Hong Kong', () => {
  test("is Cheng Chang-ho's 1972 film, listed on TMDB as Five Fingers of Death", () => {
    expect(
      getManualTitleOverride('King Boxer - Rumble in Hong Kong', 1972)?.tmdbId,
    ).toBe(21964)
  })
})

describe('The White Snake Enchantress', () => {
  test("is Taiji Yabushita's 1958 film, listed on TMDB as Panda and the Magic Serpent", () => {
    expect(
      getManualTitleOverride('The White Snake Enchantress', 1958)?.tmdbId,
    ).toBe(64777)
  })
})

describe("I'm Still Here", () => {
  // Rialto VU's "Fiction & Science: " prefix is stripped by extractEvent.ts
  // before this title reaches the resolver
  test("is Walter Salles' Ainda Estou Aqui, not one of the other 30+ TMDB films called 'I'm Still Here'", () => {
    expect(getManualTitleOverride("I'm Still Here")?.tmdbId).toBe(1000837)
  })
})

describe('cult club presents: Army of Darkness', () => {
  test("is Sam Raimi's Army of Darkness (1992)", () => {
    expect(
      getManualTitleOverride('cult club presents: Army of Darkness')?.tmdbId,
    ).toBe(766)
  })
})

describe('Cinema Dérive - the Suspended Step of the Stork', () => {
  test("is Theo Angelopoulos' To meteoro vima tou pelargou (1991)", () => {
    expect(
      getManualTitleOverride(
        'Cinema Dérive - the Suspended Step of the Stork',
        1991,
      )?.tmdbId,
    ).toBe(47432)
  })
})

describe('Lgbtq+ Preview: La Bola Negra', () => {
  test("is Javier Ambrossi and Javier Calvo's La bola negra (2026)", () => {
    expect(
      getManualTitleOverride('Lgbtq+ Preview: La Bola Negra')?.tmdbId,
    ).toBe(1422041)
  })
})

describe('Mtm on Tour: 80 Angry Journalists', () => {
  test('is the 2026 documentary 80 dühös újságíró', () => {
    expect(
      getManualTitleOverride('Mtm on Tour: 80 Angry Journalists')?.tmdbId,
    ).toBe(1621588)
  })
})

describe('Knit Cinema: Portrait De La Jeune Fille En Feu', () => {
  test("is Céline Sciamma's Portrait de la jeune fille en feu (2019)", () => {
    expect(
      getManualTitleOverride('Knit Cinema: Portrait De La Jeune Fille En Feu')
        ?.tmdbId,
    ).toBe(531428)
  })
})
