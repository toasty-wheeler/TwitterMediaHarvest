/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { CheckDownloadWasTriggeredBySelf } from '#domain/useCases/checkDownloadWasTriggeredBySelf'
import { TweetInfo } from '#domain/valueObjects/tweetInfo'
import AlarmName from '#enums/AlarmName'
import { getEventPublisher } from '#infra/eventPublisher'
import { init as initMonitor } from '#monitor'
import { clientRepo, downloadRepo, tweetResponseCache } from '#provider'
import { getRuntimeId } from '#utils/runtime'
import handleDownloadChanged from './handlers/handleDownloadChanged'
import handleNotificationButtonClicked from './handlers/handleNotificationButtonClicked'
import handleNotificationClicked from './handlers/handleNotificationClicked'
import handleNotificationClosed from './handlers/handleNotificationClosed'
import handleRuntimeInstalled from './handlers/handleRuntimeInstalled'
import { handleWorkerStart, reattachTabs } from './health'
import initEventPublisher from './initEventPublisher'
import { initMessageRouter, runDownload } from './initMessageRouter'
import { getMessageRouter } from './messageRouter'
import Browser, { alarms } from 'webextension-polyfill'

initMonitor({
  providers: {
    user: async () => {
      const { value: client } = await clientRepo.get()
      if (client) return { clientId: client.id.value }
    },
  },
})

const eventPublisher = getEventPublisher()
initEventPublisher(eventPublisher)

const messageRouter = getMessageRouter()
initMessageRouter(messageRouter)

// After a self-restart: re-attach open X tabs and retry downloads that hung.
handleWorkerStart(download =>
  runDownload({ tweetInfo: new TweetInfo(download) }).then(r => r.isOk)
)

// A manual reload or an update orphans the content scripts in open tabs;
// give those tabs a fresh one so they work without a page refresh.
Browser.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'update') reattachTabs()
})

Browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  messageRouter.handle({ message, sender, response: sendResponse })
  return true
})

Browser.runtime.onInstalled.addListener(handleRuntimeInstalled(eventPublisher))
Browser.downloads.onChanged.addListener(
  handleDownloadChanged(
    downloadRepo,
    new CheckDownloadWasTriggeredBySelf(getRuntimeId()),
    eventPublisher
  )
)
Browser.notifications.onClosed.addListener(
  handleNotificationClosed(eventPublisher)
)
Browser.notifications.onClicked.addListener(
  handleNotificationClicked(eventPublisher)
)
Browser.notifications.onButtonClicked.addListener(
  handleNotificationButtonClicked(eventPublisher)
)

alarms.create(AlarmName.EvictTweetCache, {
  periodInMinutes: __DEV__ ? 5 : 1440,
})
alarms.onAlarm.addListener(async alarm => {
  if (alarm.name === AlarmName.EvictTweetCache) {
    const timeInfo = 'Evict tweet cache'
    /* eslint-disable no-console */
    if (__DEV__) console.time(timeInfo)
    await tweetResponseCache.evictExpired()
    if (__DEV__) console.timeEnd(timeInfo)
    /* eslint-enable no-console */
  }
})
