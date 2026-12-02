import DownloadStage from '#enums/DownloadStage'
import { DownloadTaskTracker } from './downloadTaskTracker'

const makeClock = (start = 1_000_000) => {
  let t = start
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms
    },
  }
}

const info = { tweetId: '123', screenName: 'someone', tabId: 7 }

describe('DownloadTaskTracker', () => {
  it('tracks a started task as queued', () => {
    const tracker = new DownloadTaskTracker(makeClock().now)
    const id = tracker.start(info)

    expect(tracker.get(id)).toMatchObject({
      tweetId: '123',
      stage: DownloadStage.Queued,
    })
    expect(tracker.active()).toHaveLength(1)
  })

  it('forgets a task once it finishes', () => {
    const tracker = new DownloadTaskTracker(makeClock().now)
    const id = tracker.start(info)
    tracker.finish(id, DownloadStage.Done)

    expect(tracker.active()).toHaveLength(0)
  })

  it('describes where a task hung and for how long', () => {
    const clock = makeClock()
    const tracker = new DownloadTaskTracker(clock.now)
    const id = tracker.start(info)
    tracker.setStage(id, DownloadStage.FetchingTweet)
    clock.advance(42_000)

    expect(tracker.timeout(id)).toBe(
      'Stuck fetching tweet data from X for 42s (tweet 123).'
    )
    expect(tracker.active()).toHaveLength(0)
  })

  it.each([
    { name: 'no timeouts', timeouts: 0, gapMs: 0, expected: false },
    { name: 'one timeout', timeouts: 1, gapMs: 0, expected: false },
    { name: 'two close timeouts', timeouts: 2, gapMs: 60_000, expected: true },
    {
      name: 'two timeouts far apart',
      timeouts: 2,
      gapMs: 11 * 60_000,
      expected: false,
    },
  ])(
    'shouldSelfRestart with $name is $expected',
    ({ timeouts, gapMs, expected }) => {
      const clock = makeClock()
      const tracker = new DownloadTaskTracker(clock.now)
      for (let i = 0; i < timeouts; i++) {
        if (i > 0) clock.advance(gapMs)
        tracker.timeout(tracker.start(info))
      }

      expect(tracker.shouldSelfRestart()).toBe(expected)
    }
  )

  it('ignores stage changes after a task finished', () => {
    const tracker = new DownloadTaskTracker(makeClock().now)
    const id = tracker.start(info)
    tracker.finish(id, DownloadStage.Failed)
    tracker.setStage(id, DownloadStage.FetchingTweet)

    expect(tracker.get(id)).toBeUndefined()
  })
})
