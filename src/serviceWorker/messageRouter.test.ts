import { WebExtAction } from '#libs/webExtMessage'
import { getMessageRouter } from './messageRouter'

describe('unit test for message router', () => {
  const router = getMessageRouter()

  afterEach(() => jest.resetAllMocks())

  it('can route valid message', async () => {
    const mockHandler = jest.fn()

    router.route(WebExtAction.DownloadMedia, mockHandler)

    await router.handle({
      message: { action: WebExtAction.DownloadMedia },
      sender: {},
      response: jest.fn(),
    })

    await router.handle({
      message: { action: WebExtAction.DownloadMedia, payload: { a: 10 } },
      sender: {},
      response: jest.fn(),
    })

    expect(mockHandler).toHaveBeenCalledTimes(2)
  })

  it('answers with an error when the handler throws', async () => {
    const mockResponse = jest.fn()
    router.route(
      WebExtAction.DownloadMedia,
      jest.fn().mockRejectedValue(new Error('boom'))
    )

    await router.handle({
      message: { action: WebExtAction.DownloadMedia },
      sender: {},
      response: mockResponse,
    })

    expect(mockResponse).toHaveBeenCalledWith({
      status: 'error',
      reason: expect.stringContaining('boom'),
    })
  })

  it('can reject invalid message', async () => {
    const mockHandler = jest.fn()
    const mockResponse = jest.fn()

    router.route(WebExtAction.DownloadMedia, mockHandler)

    await router.handle({
      message: { kappa: 'keepo' },
      sender: {},
      response: mockResponse,
    })

    expect(mockHandler).not.toHaveBeenCalled()
    expect(mockResponse).toHaveBeenCalled()
  })

  it('can response valid message if there is no handler', async () => {
    const mockHandler = jest.fn()
    const mockResponse = jest.fn()

    router.route(WebExtAction.DownloadMedia, mockHandler)

    await router.handle({
      message: { action: WebExtAction.CheckDownloadHistory },
      sender: {},
      response: mockResponse,
    })

    expect(mockHandler).not.toHaveBeenCalled()
    expect(mockResponse).toHaveBeenCalled()
  })
})
