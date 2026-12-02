/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import {
  DOWNLOAD_REPLY_TIMEOUT_MS,
  HEALTH_CHECK_TIMEOUT_MS,
} from '#libs/watchdog/limits'
import {
  MessagingFailure,
  classifyMessagingFailure,
  isTransientFailure,
} from '#libs/watchdog/messagingFailure'
import { sleep, withTimeout } from '#libs/watchdog/timeout'
import type { HealthCheckResponsePayload } from '#libs/webExtMessage/messages/harvestHealth'

export const enum DownloadProblem {
  /** The extension went away; this tab's script is orphaned. */
  Orphaned = 'orphaned',
  /** The background worker can't be reached or stopped answering. */
  WorkerUnresponsive = 'worker-unresponsive',
  /** The worker answered and reported a failure (with its diagnosis). */
  WorkerReported = 'worker-reported',
  Unknown = 'unknown',
}

export type DownloadOutcome =
  | { ok: true; attempts: number }
  | {
      ok: false
      problem: DownloadProblem
      diagnosis: string
      attempts: number
    }

type WorkerResponse = { status: 'ok' } | { status: 'error'; reason: string }

export type ResilientDownloadDeps = {
  send: () => Promise<WorkerResponse>
  healthCheck: () => Promise<HealthCheckResponsePayload | undefined>
  wait?: (ms: number) => Promise<void>
  replyTimeoutMs?: number
  /** Retries for "worker asleep / went away" failures. */
  transientRetries?: number
}

const describeError = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

/**
 * Send a download request and, when it fails, work out why and recover
 * what can be recovered: wake a sleeping worker and retry, notice an
 * orphaned script, or ask the worker where the download got stuck.
 */
export const requestDownloadResiliently = async (
  tweetId: string,
  {
    send,
    healthCheck,
    wait = sleep,
    replyTimeoutMs = DOWNLOAD_REPLY_TIMEOUT_MS,
    transientRetries = 2,
  }: ResilientDownloadDeps
): Promise<DownloadOutcome> => {
  let attempts = 0

  for (;;) {
    attempts++
    try {
      const response = await withTimeout(
        send(),
        replyTimeoutMs,
        'Download reply'
      )
      return response.status === 'ok'
        ? { ok: true, attempts }
        : {
            ok: false,
            problem: DownloadProblem.WorkerReported,
            diagnosis: response.reason,
            attempts,
          }
    } catch (error) {
      const failure = classifyMessagingFailure(error)

      if (failure === MessagingFailure.ContextInvalidated)
        return {
          ok: false,
          problem: DownloadProblem.Orphaned,
          diagnosis:
            'Media Harvest was reloaded or updated, so this tab lost its connection to it.',
          attempts,
        }

      if (isTransientFailure(failure) && attempts <= transientRetries) {
        // The worker was asleep or got recycled; give it a moment to start.
        await wait(700 * attempts)
        continue
      }

      if (isTransientFailure(failure))
        return {
          ok: false,
          problem: DownloadProblem.WorkerUnresponsive,
          diagnosis: `Could not reach Media Harvest's background worker after ${attempts} attempts (${describeError(error)}).`,
          attempts,
        }

      if (failure === MessagingFailure.Timeout) {
        const health = await withTimeout(
          healthCheck(),
          HEALTH_CHECK_TIMEOUT_MS,
          'Health check'
        ).catch(() => undefined)

        if (!health)
          return {
            ok: false,
            problem: DownloadProblem.WorkerUnresponsive,
            diagnosis: `No answer after ${Math.round(replyTimeoutMs / 1000)}s and the background worker does not respond to a health check either.`,
            attempts,
          }

        const task = health.tasks.find(t => t.tweetId === tweetId)
        return {
          ok: false,
          problem: DownloadProblem.WorkerUnresponsive,
          diagnosis: task
            ? task.diagnosis
            : 'The background worker is running but lost track of this download (it was probably restarted mid-download).',
          attempts,
        }
      }

      return {
        ok: false,
        problem: DownloadProblem.Unknown,
        diagnosis: describeError(error),
        attempts,
      }
    }
  }
}
