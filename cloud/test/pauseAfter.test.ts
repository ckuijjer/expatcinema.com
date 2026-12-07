import { pauseAfter } from '../scrapers/utils/pauseAfter'

describe('pauseAfter', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  test('returns the result only after the pause', async () => {
    const extract = jest.fn().mockResolvedValue(['a'])
    const done = jest.fn()

    pauseAfter(1000, extract)('page').then(done)
    await jest.advanceTimersByTimeAsync(999)
    expect(extract).toHaveBeenCalledWith('page')
    expect(done).not.toHaveBeenCalled()

    await jest.advanceTimersByTimeAsync(1)
    expect(done).toHaveBeenCalledWith(['a'])
  })

  test('also pauses after a failing page, and rethrows', async () => {
    const extract = jest.fn().mockRejectedValue(new Error('boom'))
    const settled = jest.fn()

    pauseAfter(1000, extract)('page').catch(settled)
    await jest.advanceTimersByTimeAsync(999)
    expect(settled).not.toHaveBeenCalled()

    await jest.advanceTimersByTimeAsync(1)
    expect(settled).toHaveBeenCalledWith(new Error('boom'))
  })
})
