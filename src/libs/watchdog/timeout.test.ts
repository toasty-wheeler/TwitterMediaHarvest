import { TimeoutError, isTimeoutError, withTimeout } from './timeout'

describe('withTimeout', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('resolves with the value when the promise settles in time', async () => {
    const result = withTimeout(Promise.resolve('done'), 1000)
    await expect(result).resolves.toBe('done')
  })

  it('passes through the original rejection', async () => {
    const error = new Error('boom')
    await expect(withTimeout(Promise.reject(error), 1000)).rejects.toBe(error)
  })

  it('rejects with TimeoutError when the promise never settles', async () => {
    const result = withTimeout(new Promise(() => {}), 1000, 'Download')
    jest.advanceTimersByTime(1000)

    await expect(result).rejects.toBeInstanceOf(TimeoutError)
    await expect(result).rejects.toHaveProperty('label', 'Download')
  })

  it.each([
    { name: 'TimeoutError', value: new TimeoutError('x', 1), expected: true },
    { name: 'plain Error', value: new Error('x'), expected: false },
    { name: 'string', value: 'timeout', expected: false },
  ])('isTimeoutError($name) is $expected', ({ value, expected }) => {
    expect(isTimeoutError(value)).toBe(expected)
  })
})
