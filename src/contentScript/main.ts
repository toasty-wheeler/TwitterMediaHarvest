/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { Factory } from '#domain/factories/base'
import { FeatureSettingsRepository } from '#infra/repositories/featureSettings'
import { ShareMenuSettingsRepository } from '#infra/repositories/shareMenuSettings'
import { LocalExtensionStorageProxy } from '#infra/storageProxy'
import { sendMessage } from '#libs/webExtMessage'
import {
  CaptureResponseMessage,
  ResponseType,
} from '#libs/webExtMessage/messages/captureResponse'
import { isPingContentScript } from '#libs/webExtMessage/messages/harvestHealth'
import { RequestTransactionIdMessage } from '#libs/webExtMessage/messages/requestTransactionId'
import type { FeatureSettings } from '#schema'
import { isErrorResult } from '#utils/result'
import {
  TweetDeckBetaKeyboardMonitor,
  TwitterKeyboardMonitor,
} from './KeyboardMonitor'
import {
  claimPage,
  guardOrphanedRejections,
  handleOrphaned,
  isActiveInstance,
  isRuntimeAlive,
  onRetire,
  watchForOrphaning,
} from './lifecycle'
import './main.sass'
import TweetDeckBetaObserver from './observers/TweetDeckBetaObserver'
import TwitterMediaObserver from './observers/TwitterMediaObserver'
import XMediaObserver from './observers/XMediaObserver'
import type { IHarvestObserver, ObserverOptions } from './observers/types'
import { enhanceShareMenu } from './shareMenu/shareMenuEnhancer'
import { isBetaTweetDeck, isTwitter, isX } from './utils/checker'
import { runtime } from 'webextension-polyfill'

/**
 * Firefox-specific function to clone objects between privileged and unprivileged contexts
 *
 * @platform Firefox
 * @browser Firefox
 * @see {@link https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Sharing_objects_with_page_scripts#cloneinto | Firefox docs}
 */
declare function cloneInto<T>(
  object: T,
  targetScope: object,
  options?: { cloneFunctions?: boolean; wrapReflectors?: boolean }
): T

export const featureSettingsRepo = new FeatureSettingsRepository(
  new LocalExtensionStorageProxy()
)

/** How long the page gets to hand over a transaction id before we give up. */
const TX_ID_PAGE_TIMEOUT_MS = 3000

// Take the page over from an orphaned copy left by an extension reload.
guardOrphanedRejections()
claimPage()
watchForOrphaning()
const stopShareMenu = enhanceShareMenu(
  new ShareMenuSettingsRepository(new LocalExtensionStorageProxy())
)
onRetire(stopShareMenu)

const useObserver = (observerOptions: ObserverOptions): IHarvestObserver => {
  if (isX()) return new XMediaObserver(observerOptions)
  if (isTwitter()) return new TwitterMediaObserver(observerOptions)
  if (isBetaTweetDeck()) return new TweetDeckBetaObserver(observerOptions)
  return new TwitterMediaObserver(observerOptions)
}

const useKeboardMonitor = () => {
  if (isTwitter()) return new TwitterKeyboardMonitor()
  if (isBetaTweetDeck()) return new TweetDeckBetaKeyboardMonitor()
  return new TwitterKeyboardMonitor()
}

const monitorKeyboardByFlag = (() => {
  let hasMonitored = false
  return (flag: boolean) => {
    if (!flag || hasMonitored) return
    const kbMonitor = useKeboardMonitor()
    if (!kbMonitor) return
    hasMonitored = true
    window.addEventListener('keyup', e => {
      if (isActiveInstance()) kbMonitor.handleKeyUp(e)
    })
    window.addEventListener('keydown', e => {
      if (isActiveInstance()) kbMonitor.handleKeyDown(e)
    })
  }
})()

const featureToObserverOptions: Factory<FeatureSettings, ObserverOptions> = ({
  autoRevealNsfw,
}) => ({
  autoRevealNsfw: autoRevealNsfw,
})

featureSettingsRepo.get().then(feature => {
  monitorKeyboardByFlag(feature.keyboardShortcut)
  const observer = useObserver(featureToObserverOptions(feature))
  if (!observer) return

  window.addEventListener(
    'focus',
    (() => {
      let hasFocused = false
      return () => {
        if (!isActiveInstance()) return
        monitorKeyboardByFlag(feature.keyboardShortcut)
        observer.initialize()
        if (!hasFocused) {
          observer.observe()
          hasFocused = true
        }
      }
    })()
  )

  observer.observe()
  return feature
})

const responseTypeByEndpoint = new Map<string, ResponseType>([
  ['TweetDetail', ResponseType.TweetDetail],
  ['TweetResultByRestId', ResponseType.TweetResultByRestId],
  ['UserTweets', ResponseType.UserTweets],
  ['UserMedia', ResponseType.UserMedia],
  ['HomeTimeline', ResponseType.HomeTimeline],
  ['HomeLatestTimeline', ResponseType.HomeLatestTimeline],
  ['UserArticlesTweets', ResponseType.UserArticlesTweets],
  ['UserTweetsAndReplies', ResponseType.UserTweetsAndReplies],
  ['UserHighlightsTweets', ResponseType.UserHighlightsTweets],
  ['Bookmarks', ResponseType.Bookmarks],
  ['Likes', ResponseType.Likes],
  ['CommunitiesExploreTimeline', ResponseType.CommunitiesExploreTimeline],
  ['ListLatestTweetsTimeline', ResponseType.ListLatestTweetsTimeline],
  ['SearchTimeline', ResponseType.SearchTimeline],
  ['UserOriginalsTimeline', ResponseType.UserOriginalsTimeline],
  ['SearchByRawQuery', ResponseType.SearchByRawQuery],
  ['UserRepliesTimeline', ResponseType.UserRepliesTimeline],
  ['UserRepostsTimeline', ResponseType.UserRepostsTimeline],
  ['UserVideoTimeline', ResponseType.UserVideoTimeline],
  ['UserPhotoTimeline', ResponseType.UserPhotoTimeline],
  ['likesQuery', ResponseType.LikesQuery],
  ['BookmarkTimeline', ResponseType.BookmarkTimeline],
  ['tweetNotificationsQuery', ResponseType.TweetNotificationsQuery],
  ['ListTimeline', ResponseType.ListTimeline],
  ['device_follow.json', ResponseType.NotificationsDeviceFollow],
])

// path is URL.pathname, so the endpoint is always its last segment
const detectResponseTypeByEndpoint = (path: string): ResponseType =>
  responseTypeByEndpoint.get(path.slice(path.lastIndexOf('/') + 1)) ??
  ResponseType.Unknown

/* eslint-disable no-console */
document.addEventListener('mh:media-response', async e => {
  if (!isActiveInstance()) {
    if (!isRuntimeAlive()) handleOrphaned()
    return
  }
  const { path, body } = e.detail
  const type = detectResponseTypeByEndpoint(path)

  if (__DEV__) {
    if (type === ResponseType.Unknown)
      console.warn(`[MH:ContentScript] Unknown response type for ${path}`)
    else console.debug(`[MH:ContentScript] Received ${type} response ${path}`)
  }

  const response = await sendMessage(
    new CaptureResponseMessage({ type, body })
  ).catch(error => ({ status: 'error' as const, reason: String(error) }))

  if (__DEV__ && response.status === 'error')
    console.warn(
      `[MH:ContentScript] Failed to send ${type} response: ${response.reason}`
    )
})
/* eslint-enable no-console */

/**
 * Answers the worker. Returning undefined (not `true`) for messages that
 * are not ours matters: `true` holds the channel open and the sender then
 * waits forever for a reply that never comes.
 */
const handleRuntimeMessage = (
  message: unknown
): Promise<unknown> | undefined => {
  // The worker checks whether this tab still has a live script.
  if (isPingContentScript(message))
    return isActiveInstance() ? Promise.resolve({ status: 'ok' }) : undefined

  const messageResult = RequestTransactionIdMessage.validate(message)
  if (isErrorResult(messageResult)) return undefined

  const txIdMessage = messageResult.value
  const uuid = self.crypto.randomUUID()

  return new Promise(resolve => {
    // Nothing in the page may answer (the id generator is optional), so give
    // up after a short while instead of leaving the download hanging.
    const giveUp = setTimeout(() => {
      document.removeEventListener('mh:tx-id:response', responseTxId)
      resolve(
        txIdMessage.makeResponse(
          false,
          'The page did not provide a transaction id.'
        )
      )
    }, TX_ID_PAGE_TIMEOUT_MS)

    function responseTxId(ev: CustomEvent<MediaHarvest.TxIdResponseDetail>) {
      const { uuid: respUUID, value } = ev.detail
      if (respUUID !== uuid) return

      clearTimeout(giveUp)
      document.removeEventListener('mh:tx-id:response', responseTxId)
      resolve(txIdMessage.makeResponse(true, { transactionId: value }))
    }
    document.addEventListener('mh:tx-id:response', responseTxId)

    const { method, path } = txIdMessage.payload
    document.dispatchEvent(
      new CustomEvent<MediaHarvest.TxIdRequestDetail>('mh:tx-id:request', {
        detail: makePageScriptSharedObject({
          uuid,
          method,
          path,
        }),
      })
    )
  })
}

runtime.onMessage.addListener(handleRuntimeMessage)

/**
 * Creates a shared object that can be accessed by page scripts
 *
 * @see {@link https://stackoverflow.com/questions/18744224/triggering-a-custom-event-with-attributes-from-a-firefox-extension | Stackoverflow thread}
 * @see {@link https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Sharing_objects_with_page_scripts#cloneinto | Firefox docs}
 */
function makePageScriptSharedObject<T>(
  object: T,
  options?: Parameters<typeof cloneInto<T>>[2]
): T {
  if (__FIREFOX__) {
    return cloneInto(object, window, options)
  }

  return object
}
