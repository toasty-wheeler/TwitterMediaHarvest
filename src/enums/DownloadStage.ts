/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** Where a tweet download is in its pipeline; used to explain hangs. */
const enum DownloadStage {
  Queued = 'queued',
  CacheLookup = 'cache-lookup',
  RequestingTransactionId = 'requesting-transaction-id',
  FetchingTweet = 'fetching-tweet',
  DispatchingDownloads = 'dispatching-downloads',
  Done = 'done',
  Failed = 'failed',
  TimedOut = 'timed-out',
}

export default DownloadStage

export const downloadStageDescription: Record<DownloadStage, string> = {
  [DownloadStage.Queued]: 'waiting to start',
  [DownloadStage.CacheLookup]: 'looking up the cached tweet',
  [DownloadStage.RequestingTransactionId]:
    'asking the X page for a transaction id',
  [DownloadStage.FetchingTweet]: 'fetching tweet data from X',
  [DownloadStage.DispatchingDownloads]: 'handing files to the downloader',
  [DownloadStage.Done]: 'finished',
  [DownloadStage.Failed]: 'failed',
  [DownloadStage.TimedOut]: 'timed out',
}
