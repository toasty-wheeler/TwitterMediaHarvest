import { TweetInfo } from '#domain/valueObjects/tweetInfo'
import DownloadStage from '#enums/DownloadStage'
import { RestartReason } from '#libs/webExtMessage/messages/harvestHealth'
import { DownloadTweetMedia } from '../../applicationUseCases/downloadTweetMedia'
import type { InfraProvider } from '../../applicationUseCases/downloadTweetMedia'
import { DownloadTaskTracker } from '../health/downloadTaskTracker'
import { makeDownloadRunner } from './downloadMediaHandler'

jest.mock('../../applicationUseCases/downloadTweetMedia')

const tweetInfo = new TweetInfo({ tweetId: '42', screenName: 'someone' })
const neverSettles = () => new Promise<boolean>(() => {})

const setup = (restartResult = true) => {
  const tracker = new DownloadTaskTracker()
  const health = {
    tracker,
    log: jest.fn(),
    restart: jest.fn().mockResolvedValue(restartResult),
    taskTimeoutMs: 20,
  }
  const run = makeDownloadRunner({} as InfraProvider, health)
  const process = jest.mocked(DownloadTweetMedia).mock.instances.at(-1)!
    .process as jest.Mock
  return { run, health, tracker, process }
}

describe('makeDownloadRunner', () => {
  afterEach(() => jest.clearAllMocks())

  it.each([
    { name: 'success', result: true, expected: { isOk: true } },
    {
      name: 'failure',
      result: false,
      expected: { isOk: false, reason: 'Failed to complete download task.' },
    },
  ])('reports $name and forgets the task', async ({ result, expected }) => {
    const { run, process, tracker } = setup()
    process.mockResolvedValue(result)

    await expect(run({ tweetInfo })).resolves.toEqual(expected)
    expect(tracker.active()).toHaveLength(0)
  })

  it('explains where a hung download got stuck', async () => {
    const { run, process, health } = setup()
    process.mockImplementation(({ reportStage }) => {
      reportStage(DownloadStage.FetchingTweet)
      return neverSettles()
    })

    const result = await run({ tweetInfo })

    expect(result.isOk).toBe(false)
    expect(result.reason).toMatch(/^Stuck fetching tweet data from X/)
    expect(health.log).toHaveBeenCalledWith(
      'error',
      expect.stringMatching(/^Stuck/),
      '42'
    )
    expect(health.restart).not.toHaveBeenCalled()
  })

  it('restarts itself after repeated hangs and queues the download', async () => {
    const { run, process, health } = setup()
    process.mockImplementation(neverSettles)

    await run({ tweetInfo })
    const second = await run({ tweetInfo })

    expect(health.restart).toHaveBeenCalledWith(RestartReason.StuckDownload, [
      { tweetId: '42', screenName: 'someone' },
    ])
    expect(second.reason).toMatch(/restarting itself/)
  })

  it('still reports the hang when the restart is on cooldown', async () => {
    const { run, process } = setup(false)
    process.mockImplementation(neverSettles)

    await run({ tweetInfo })
    const second = await run({ tweetInfo })

    expect(second.reason).toMatch(/^Stuck/)
    expect(second.reason).not.toMatch(/restarting/)
  })

  it('turns an unexpected exception into a failure answer', async () => {
    const { run, process, tracker } = setup()
    process.mockRejectedValue(new Error('boom'))

    await expect(run({ tweetInfo })).resolves.toEqual({
      isOk: false,
      reason: 'Unexpected error: boom',
    })
    expect(tracker.active()).toHaveLength(0)
  })
})
