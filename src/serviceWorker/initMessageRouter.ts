/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { getEventPublisher } from '#infra/eventPublisher'
import { Aria2DownloadMediaFile } from '#infra/useCases/aria2DownloadMediaFile'
import { BrowserDownloadMediaFile } from '#infra/useCases/browserDownloadMediaFile'
import { WebExtAction } from '#libs/webExtMessage'
import {
  downloadHistoryRepo,
  downloadSettingsRepo,
  featureSettingsRepo,
  filenameSettingsRepo,
  nativeFetchTweetSolution,
  tweetResponseCache,
} from '#provider'
import {
  downloadTaskTracker,
  harvestHealthRepo,
  logHealth,
  restartHarvest,
  workerStartedAt,
} from './health'
import captureResponseHandler from './messageHandlers/captureResponse'
import checkDownloadHistoryHandler from './messageHandlers/checkDownloadHistory'
import downloadMessageHandler, {
  makeDownloadRunner,
} from './messageHandlers/downloadMediaHandler'
import {
  healthCheckHandler,
  restartHarvestHandler,
} from './messageHandlers/harvestHealth'
import { type MessageRouter } from './messageRouter'

const eventPublisher = getEventPublisher()

export const runDownload = makeDownloadRunner(
  {
    eventPublisher,
    downloadHistoryRepo,
    downloadSettingsRepo,
    filenameSettingRepo: filenameSettingsRepo,
    featureSettingsRepo,
    downloaderBuilder: {
      aria2: params => new Aria2DownloadMediaFile(params.targetTweet),
      browser: params =>
        new BrowserDownloadMediaFile(params.targetTweet, params.shouldPrompt),
    },
    tweetCacheRepo: tweetResponseCache,
    solutionProvider: () => nativeFetchTweetSolution,
  },
  {
    tracker: downloadTaskTracker,
    log: logHealth,
    restart: restartHarvest,
  }
)

export const initMessageRouter = (router: MessageRouter): MessageRouter =>
  router
    .route(WebExtAction.DownloadMedia, downloadMessageHandler(runDownload))
    .route(
      WebExtAction.CheckDownloadHistory,
      checkDownloadHistoryHandler({ downloadHistoryRepo })
    )
    .route(
      WebExtAction.CaptureResponse,
      captureResponseHandler({ tweetResponseCache })
    )
    .route(
      WebExtAction.HealthCheck,
      healthCheckHandler({
        tracker: downloadTaskTracker,
        healthRepo: harvestHealthRepo,
        workerStartedAt,
      })
    )
    .route(
      WebExtAction.RestartHarvest,
      restartHarvestHandler({ restart: reason => restartHarvest(reason) })
    )
