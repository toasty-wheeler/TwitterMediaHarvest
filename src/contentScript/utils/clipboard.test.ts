/**
 * @jest-environment jsdom
 */
import { copyText, copyTextNow } from './clipboard'

const link = 'https://fxtwitter.com/someone/status/1'

/** jsdom has neither `execCommand` nor `ClipboardEvent`. */
const mockExecCommand = (setData: jest.Mock) => {
  document.execCommand = jest.fn(() => {
    const event = new Event('copy', { bubbles: true, cancelable: true })
    Object.assign(event, { clipboardData: { setData } })
    document.body.dispatchEvent(event)
    return true
  })
}

const mockWriteText = (writeText: jest.Mock) =>
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })

describe('clipboard', () => {
  afterEach(() => jest.useRealTimers())

  it('copies synchronously and keeps the page from replacing it', () => {
    const setData = jest.fn()
    const pageHandler = jest.fn()
    mockExecCommand(setData)
    document.addEventListener('copy', pageHandler)

    expect(copyTextNow(link)).toBe(true)
    expect(setData).toHaveBeenCalledWith('text/plain', link)
    expect(pageHandler).not.toHaveBeenCalled()
    document.removeEventListener('copy', pageHandler)
  })

  it('stops listening after the copy', () => {
    const setData = jest.fn()
    mockExecCommand(setData)
    copyTextNow(link)
    setData.mockClear()

    document.execCommand('copy')
    expect(setData).not.toHaveBeenCalled()
  })

  it('does not touch the async API when the copy already worked', async () => {
    const writeText = jest.fn()
    mockExecCommand(jest.fn())
    mockWriteText(writeText)

    await expect(copyText(link)).resolves.toBe(true)
    expect(writeText).not.toHaveBeenCalled()
  })

  it('falls back to the async API', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    document.execCommand = jest.fn(() => false)
    mockWriteText(writeText)

    await expect(copyText(link)).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledWith(link)
  })

  it('gives up on an async API that never answers', async () => {
    jest.useFakeTimers()
    document.execCommand = jest.fn(() => false)
    mockWriteText(jest.fn(() => new Promise(() => {})))

    const result = copyText(link)
    await jest.advanceTimersByTimeAsync(2500)
    await expect(result).resolves.toBe(false)
  })
})
