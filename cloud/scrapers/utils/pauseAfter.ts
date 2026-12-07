// Wraps a page extractor so that it waits after each page, for a site that
// answers 503 to a burst of requests (see Filmtheater Hilversum, Filmhuis Lumen).
// Use it with a concurrency of 1: the pause is then the time between two pages.
export const pauseAfter =
  <Item, Result>(ms: number, extract: (item: Item) => Promise<Result>) =>
  async (item: Item): Promise<Result> => {
    try {
      return await extract(item)
    } finally {
      await new Promise((resolve) => setTimeout(resolve, ms))
    }
  }
