/**
 * @jest-environment jsdom
 */
import { showToast } from './toast'

describe('showToast', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    document.body.innerHTML = ''
  })
  afterEach(() => jest.useRealTimers())

  it.each([
    { level: 'warn' as const, stays: true },
    { level: 'error' as const, stays: true },
    { level: 'info' as const, stays: false },
  ])('$level toast stays until dismissed: $stays', ({ level, stays }) => {
    const toast = showToast({ key: 'k', message: 'm', level, timeoutMs: 1000 })

    jest.advanceTimersByTime(60_000)

    expect(toast.isConnected).toBe(stays)
  })

  it('is dismissed with the × button', () => {
    const toast = showToast({ key: 'k', message: 'm', level: 'warn' })

    toast.querySelector<HTMLButtonElement>('.mh-toast__close')!.click()

    expect(toast.isConnected).toBeFalse()
  })

  it('takes the page accent colour', () => {
    document.body.innerHTML =
      '<div data-testid="tweetText"><a style="color: rgb(249, 24, 128)">#tag</a></div>'

    showToast({ key: 'k', message: 'm', level: 'warn' })

    const root = document.getElementById('mh-toast-root')!
    expect(root.style.getPropertyValue('--mh-accent')).toBe('rgb(249, 24, 128)')
  })
})
