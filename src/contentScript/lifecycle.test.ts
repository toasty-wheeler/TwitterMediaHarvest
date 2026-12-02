/**
 * @jest-environment jsdom
 */
import { guardOrphanedRejections, onRetire } from './lifecycle'

/** jsdom has no PromiseRejectionEvent; a plain cancelable event will do. */
const fireRejection = (reason: unknown) => {
  const event = new Event('unhandledrejection', { cancelable: true })
  Object.assign(event, { reason })
  window.dispatchEvent(event)
  return event
}

describe('guardOrphanedRejections', () => {
  const retired = jest.fn()
  let stop: () => void

  beforeAll(() => onRetire(retired))
  beforeEach(() => {
    stop = guardOrphanedRejections()
  })
  afterEach(() => stop())

  it.each([
    {
      name: 'chrome invalidated context',
      reason: new Error('Extension context invalidated.'),
    },
    {
      name: 'runtime removed from orphaned script',
      reason: new TypeError(
        "Cannot read properties of undefined (reading 'sendMessage')"
      ),
    },
  ])('swallows $name and retires the instance', ({ reason }) => {
    const event = fireRejection(reason)

    expect(event.defaultPrevented).toBeTrue()
    expect(retired).toHaveBeenCalled()
  })

  it.each([
    { name: 'unrelated error', reason: new Error('boom') },
    { name: 'non-error value', reason: 42 },
  ])('leaves $name alone', ({ reason }) => {
    const event = fireRejection(reason)

    expect(event.defaultPrevented).toBeFalse()
  })
})
