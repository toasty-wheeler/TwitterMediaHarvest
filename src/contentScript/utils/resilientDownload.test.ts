import { TimeoutError } from '#libs/watchdog/timeout'
import {
  DownloadProblem,
  requestDownloadResiliently,
} from './resilientDownload'

const ok = { status: 'ok' } as const
const noWait = () => Promise.resolve()

const health = (tasks: { tweetId: string; diagnosis: string }[] = []) => ({
  version: '1',
  workerStartedAt: 0,
  log: [],
  tasks: tasks.map(t => ({
    ...t,
    stage: 'fetching-tweet',
    startedAt: 0,
    stageChangedAt: 0,
  })),
})

describe('requestDownloadResiliently', () => {
  it('succeeds on the first answer', async () => {
    const outcome = await requestDownloadResiliently('1', {
      send: jest.fn().mockResolvedValue(ok),
      healthCheck: jest.fn(),
      wait: noWait,
    })

    expect(outcome).toEqual({ ok: true, attempts: 1 })
  })

  it('retries after the worker was asleep', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce(
        new Error(
          'Could not establish connection. Receiving end does not exist.'
        )
      )
      .mockResolvedValue(ok)

    const outcome = await requestDownloadResiliently('1', {
      send,
      healthCheck: jest.fn(),
      wait: noWait,
    })

    expect(outcome).toEqual({ ok: true, attempts: 2 })
  })

  it('gives up on transient failures after the retry budget', async () => {
    const send = jest
      .fn()
      .mockRejectedValue(
        new Error('The message port closed before a response was received.')
      )

    const outcome = await requestDownloadResiliently('1', {
      send,
      healthCheck: jest.fn(),
      wait: noWait,
      transientRetries: 2,
    })

    expect(send).toHaveBeenCalledTimes(3)
    expect(outcome).toMatchObject({
      ok: false,
      problem: DownloadProblem.WorkerUnresponsive,
    })
  })

  it.each([
    {
      name: 'orphaned script',
      error: new Error('Extension context invalidated.'),
      problem: DownloadProblem.Orphaned,
    },
    {
      name: 'unknown error',
      error: new Error('boom'),
      problem: DownloadProblem.Unknown,
    },
  ])('reports $name without retrying', async ({ error, problem }) => {
    const send = jest.fn().mockRejectedValue(error)
    const outcome = await requestDownloadResiliently('1', {
      send,
      healthCheck: jest.fn(),
      wait: noWait,
    })

    expect(send).toHaveBeenCalledTimes(1)
    expect(outcome).toMatchObject({ ok: false, problem })
  })

  it('passes the worker diagnosis through', async () => {
    const outcome = await requestDownloadResiliently('1', {
      send: jest
        .fn()
        .mockResolvedValue({ status: 'error', reason: 'Stuck somewhere.' }),
      healthCheck: jest.fn(),
      wait: noWait,
    })

    expect(outcome).toMatchObject({
      ok: false,
      problem: DownloadProblem.WorkerReported,
      diagnosis: 'Stuck somewhere.',
    })
  })

  it.each([
    {
      name: 'worker dead',
      healthResult: undefined,
      expected: /does not respond to a health check/,
    },
    {
      name: 'worker knows the task',
      healthResult: health([{ tweetId: '1', diagnosis: 'Stuck fetching.' }]),
      expected: /^Stuck fetching\.$/,
    },
    {
      name: 'worker forgot the task',
      healthResult: health(),
      expected: /lost track of this download/,
    },
  ])('on timeout diagnoses: $name', async ({ healthResult, expected }) => {
    const outcome = await requestDownloadResiliently('1', {
      send: jest.fn().mockRejectedValue(new TimeoutError('Download reply', 1)),
      healthCheck: jest.fn().mockResolvedValue(healthResult),
      wait: noWait,
    })

    expect(outcome).toMatchObject({
      ok: false,
      problem: DownloadProblem.WorkerUnresponsive,
    })
    expect(outcome.ok === false && outcome.diagnosis).toMatch(expected)
  })
})
