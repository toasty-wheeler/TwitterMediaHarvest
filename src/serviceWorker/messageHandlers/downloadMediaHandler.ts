/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { TransactionIdProvider } from '#domain/useCases/fetchTweetSolution'
import { TweetInfo } from '#domain/valueObjects/tweetInfo'
import DownloadStage from '#enums/DownloadStage'
import {
  DOWNLOAD_TASK_TIMEOUT_MS,
  TRANSACTION_ID_TIMEOUT_MS,
} from '#libs/watchdog/limits'
import { isTimeoutError, withTimeout } from '#libs/watchdog/timeout'
import { DownloadTweetMediaMessage, sendTabMessage } from '#libs/webExtMessage'
import { RestartReason } from '#libs/webExtMessage/messages/harvestHealth'
import { RequestTransactionIdMessage } from '#libs/webExtMessage/messages/requestTransactionId'
import type { HealthLogLevel, RecoveryDownload } from '#schema'
import { toErrorResult, toSuccessResult } from '#utils/result'
import {
  DownloadTweetMedia,
  type InfraProvider,
} from '../../applicationUseCases/downloadTweetMedia'
import type { DownloadTaskTracker } from '../health/downloadTaskTracker'
import { type MessageContextHandler, makeErrorResponse } from '../messageRouter'
import { Runtime, Tabs } from 'webextension-polyfill'

const isSenderTab = (
  sender: Runtime.MessageSender
): sender is Runtime.MessageSender & { tab: Tabs.Tab } =>
  sender.tab !== undefined

const xUrlPattern = /^https:\/\/(www\.)?x\.com\//

const isXTab = (url: string | undefined): boolean =>
  typeof url === 'string' && xUrlPattern.test(url)

const isTabTransactionIdProvider = (
  tab: Tabs.Tab
): tab is Tabs.Tab & { id: number; url: string } =>
  typeof tab.id === 'number' && isXTab(tab.url)

export type HealthDeps = {
  tracker: DownloadTaskTracker
  log: (level: HealthLogLevel, message: string, tweetId?: string) => unknown
  restart: (
    reason: RestartReason,
    recovery: RecoveryDownload[]
  ) => Promise<boolean>
  taskTimeoutMs?: number
  txIdTimeoutMs?: number
}

/**
 * Ask the tab for an X transaction id. The id is optional, so a page that
 * doesn't answer in time just means the request goes out without one —
 * it must never hold the download hostage.
 */
const tabTransactionIdProvider =
  (
    tabId: number,
    onRequesting: (requesting: boolean) => void,
    onTimeout: () => void,
    timeoutMs: number
  ): TransactionIdProvider =>
  async (path, method) => {
    onRequesting(true)
    try {
      const response = await withTimeout(
        sendTabMessage(tabId)(
          new RequestTransactionIdMessage({ path, method })
        ),
        timeoutMs,
        'Transaction id request'
      )
      return response.status === 'ok'
        ? toSuccessResult(response.payload.transactionId)
        : toErrorResult(new Error('Failed to request transaction id'))
    } catch (error) {
      if (isTimeoutError(error)) onTimeout()
      return toErrorResult(
        error instanceof Error ? error : new Error(String(error))
      )
    } finally {
      onRequesting(false)
    }
  }

export type DownloadRunner = (command: {
  tweetInfo: TweetInfo
  tab?: Tabs.Tab
}) => Promise<{ isOk: boolean; reason?: string }>

/**
 * Run a tweet download under the watchdog: every stage is tracked, the whole
 * task has a deadline, and repeated hangs restart the extension.
 */
export const makeDownloadRunner = (
  infraProvider: InfraProvider,
  health: HealthDeps
): DownloadRunner => {
  const downloadTweetMedia = new DownloadTweetMedia(infraProvider)
  const taskTimeoutMs = health.taskTimeoutMs ?? DOWNLOAD_TASK_TIMEOUT_MS
  const txIdTimeoutMs = health.txIdTimeoutMs ?? TRANSACTION_ID_TIMEOUT_MS

  return async ({ tweetInfo, tab }) => {
    const { tweetId, screenName } = tweetInfo.mapBy(props => props)
    const taskId = health.tracker.start({ tweetId, screenName, tabId: tab?.id })

    const xTransactionIdProvider =
      tab && isTabTransactionIdProvider(tab)
        ? tabTransactionIdProvider(
            tab.id,
            requesting =>
              health.tracker.setStage(
                taskId,
                requesting
                  ? DownloadStage.RequestingTransactionId
                  : DownloadStage.FetchingTweet
              ),
            () =>
              health.log(
                'warn',
                `The X page did not answer the transaction id request within ${txIdTimeoutMs / 1000}s; continuing without it.`,
                tweetId
              ),
            txIdTimeoutMs
          )
        : undefined

    try {
      const isOk = await withTimeout(
        downloadTweetMedia.process({
          tweetInfo,
          xTransactionIdProvider,
          reportStage: stage => health.tracker.setStage(taskId, stage),
        }),
        taskTimeoutMs,
        'Download'
      )
      health.tracker.finish(
        taskId,
        isOk ? DownloadStage.Done : DownloadStage.Failed
      )
      if (!isOk)
        await health.log('warn', 'The download did not complete.', tweetId)
      return isOk
        ? { isOk }
        : { isOk, reason: 'Failed to complete download task.' }
    } catch (error) {
      if (isTimeoutError(error)) {
        const diagnosis = health.tracker.timeout(taskId)
        await health.log('error', diagnosis, tweetId)

        if (health.tracker.shouldSelfRestart()) {
          const restarting = await health.restart(RestartReason.StuckDownload, [
            { tweetId, screenName },
          ])
          if (restarting) {
            health.tracker.resetTimeouts()
            return {
              isOk: false,
              reason: `${diagnosis} Media Harvest is restarting itself and will retry this download.`,
            }
          }
        }
        return { isOk: false, reason: diagnosis }
      }

      health.tracker.finish(taskId, DownloadStage.Failed)
      const message = error instanceof Error ? error.message : String(error)
      await health.log('error', `Unexpected error: ${message}`, tweetId)
      return { isOk: false, reason: `Unexpected error: ${message}` }
    }
  }
}

const downloadMessageHandler =
  (runDownload: DownloadRunner): MessageContextHandler =>
  async ctx => {
    const { value: message, error } = DownloadTweetMediaMessage.validate(
      ctx.message
    )
    if (error) return ctx.response(makeErrorResponse(error.message))

    const { isOk, reason } = await runDownload({
      tweetInfo: new TweetInfo(message.payload),
      tab: isSenderTab(ctx.sender) ? ctx.sender.tab : undefined,
    })

    return ctx.response(
      isOk
        ? message.makeResponse(true)
        : message.makeResponse(
            false,
            reason ?? 'Failed to complete download task.'
          )
    )
  }

export default downloadMessageHandler
