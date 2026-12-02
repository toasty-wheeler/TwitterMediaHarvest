/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { HarvestHealthRepository } from '#infra/repositories/harvestHealth'
import { SELF_RESTART_COOLDOWN_MS } from '#libs/watchdog/limits'
import { withTimeout } from '#libs/watchdog/timeout'
import {
  RestartReason,
  pingContentScriptMessage,
} from '#libs/webExtMessage/messages/harvestHealth'
import { localWebExtStorage } from '#provider'
import type { HealthLogLevel, RecoveryDownload } from '#schema'
import { DownloadTaskTracker } from './downloadTaskTracker'
import Browser from 'webextension-polyfill'

export const workerStartedAt = Date.now()
export const downloadTaskTracker = new DownloadTaskTracker()
export const harvestHealthRepo = new HarvestHealthRepository(localWebExtStorage)

const X_TAB_PATTERNS = [
  '*://twitter.com/*',
  '*://mobile.twitter.com/*',
  '*://tweetdeck.twitter.com/*',
  '*://x.com/*',
]

export const logHealth = (
  level: HealthLogLevel,
  message: string,
  tweetId?: string
) => {
  /* eslint-disable no-console */
  const print =
    level === 'error'
      ? console.error
      : level === 'warn'
        ? console.warn
        : console.info
  print(`[MH:Health] ${message}`)
  /* eslint-enable no-console */
  return harvestHealthRepo
    .log({ at: Date.now(), level, message, tweetId })
    .catch(() => undefined)
}

/**
 * Reload the whole extension. Content scripts in open tabs become orphaned;
 * the next worker re-attaches fresh ones (see {@link handleWorkerStart}).
 *
 * Automatic restarts respect a cooldown; a user-requested one doesn't.
 * Returns false when the restart was skipped.
 */
export const restartHarvest = async (
  reason: RestartReason,
  recovery: RecoveryDownload[] = []
): Promise<boolean> => {
  const now = Date.now()
  if (reason !== RestartReason.User) {
    const { lastSelfRestartAt } = await harvestHealthRepo.getRestartState()
    if (now - lastSelfRestartAt < SELF_RESTART_COOLDOWN_MS) {
      await logHealth(
        'warn',
        'Skipped an automatic restart because one happened recently.'
      )
      return false
    }
  }

  if (recovery.length) await harvestHealthRepo.addRecovery(recovery)
  await harvestHealthRepo.markRestarting(now)
  await logHealth(
    'warn',
    reason === RestartReason.User
      ? 'Restarting Media Harvest (requested).'
      : `Restarting Media Harvest after repeated stuck downloads${
          recovery.length
            ? `; ${recovery.length} download(s) will be retried`
            : ''
        }.`
  )
  // Let the pending response reach the caller first.
  setTimeout(() => Browser.runtime.reload(), 300)
  return true
}

const isTabAlive = async (tabId: number) => {
  try {
    await withTimeout(
      Browser.tabs.sendMessage(tabId, pingContentScriptMessage),
      1500,
      'Content script ping'
    )
    return true
  } catch {
    return false
  }
}

let reattaching: Promise<number> | undefined

/**
 * Inject a fresh content script into X tabs whose script was orphaned by an
 * extension reload or update, so the page works again without a refresh.
 *
 * Single-flight: `onInstalled` and the post-restart hook both call this on
 * the same startup, and two concurrent runs would inject twice.
 */
export const reattachTabs = (): Promise<number> =>
  (reattaching ??= reattachOrphanedTabs().finally(() => {
    reattaching = undefined
  }))

const reattachOrphanedTabs = async (): Promise<number> => {
  if (!Browser.scripting) return 0
  const tabs = await Browser.tabs.query({ url: X_TAB_PATTERNS })
  let attached = 0

  await Promise.all(
    tabs.map(async tab => {
      if (tab.id === undefined || tab.discarded) return
      if (await isTabAlive(tab.id)) return
      try {
        await Browser.scripting.insertCSS({
          target: { tabId: tab.id },
          files: ['main.css'],
        })
        await Browser.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['main.js'],
        })
        attached++
      } catch (error) {
        await logHealth(
          'warn',
          `Could not re-attach to tab ${tab.id}: ${(error as Error)?.message}`
        )
      }
    })
  )

  if (attached)
    await logHealth('info', `Re-attached to ${attached} open X tab(s).`)
  return attached
}

/**
 * Run once per worker start. After a self-restart, re-attach tabs and retry
 * the downloads that hung.
 */
export const handleWorkerStart = async (
  retryDownload: (download: RecoveryDownload) => Promise<boolean>
) => {
  const { selfRestartPending } = await harvestHealthRepo.getRestartState()
  if (!selfRestartPending) return
  await harvestHealthRepo.clearRestartPending()
  await logHealth('info', 'Media Harvest restarted.')
  await reattachTabs()

  const recovery = await harvestHealthRepo.takeRecovery()
  for (const download of recovery) {
    const isOk = await retryDownload(download).catch(() => false)
    await logHealth(
      isOk ? 'info' : 'error',
      isOk
        ? 'Recovered a download that had hung before the restart.'
        : 'Retrying the hung download after the restart failed too.',
      download.tweetId
    )
  }
}
