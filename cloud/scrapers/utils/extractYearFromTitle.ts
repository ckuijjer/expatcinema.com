export const extractYearFromTitle = (title?: string) => {
  if (!title) {
    return undefined
  }

  // e.g. "Buddha's Lost Children (2026 Editie)" is a 2006 film re-released
  // in 2026; an edition label makes the parenthetical year a re-release
  // year, not the film's release year.
  const yearMatches = Array.from(
    title.matchAll(/\((?:[^)]*?\b)?((?:19|20)\d{2})(?:\b[^)]*)?\)/g),
  ).filter((match) => !/\b(?:editie|edition)\b/i.test(match[0]))

  const matchedYear = yearMatches.at(-1)?.[1]

  return matchedYear ? Number(matchedYear) : undefined
}
