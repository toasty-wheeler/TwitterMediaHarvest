/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import {
  MessagingFailure,
  classifyMessagingFailure,
} from '#libs/watchdog/messagingFailure'
import { OBSERVE_ID_CRITERIA, setRetiredCheck } from './observers/observer'
import { showToast } from './ui/toast'
import { $$ } from 'select-dom'

/**
 * When the extension reloads or updates, the content script already in the
 * page is orphaned: it keeps running but can no longer talk to the
 * extension, so its buttons silently stop working until the page is
 * refreshed. The worker injects a fresh copy into open tabs; this module
 * lets the fresh copy take the page over and the old one step aside.
 */

const INSTANCE_KEY = 'mhInstance'
const ORPHAN_GRACE_MS = 2500

export const instanceId =
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`

const root = () => document.documentElement

export const isRuntimeAlive = (): boolean => {
  try {
    return Boolean(globalThis.chrome?.runtime?.id)
  } catch {
    return false
  }
}

const ownsPage = () => root().dataset[INSTANCE_KEY] === instanceId

/** No instance has claimed the page yet (e.g. tests), or this one did. */
export const ownsPageOrUnclaimed = () => {
  const owner = root().dataset[INSTANCE_KEY]
  return owner === undefined || owner === instanceId
}

/** This script still owns the page and can reach the extension. */
export const isActiveInstance = () => ownsPage() && isRuntimeAlive()

const retireCallbacks: (() => void)[] = []
let retired = false

export const onRetire = (callback: () => void) => {
  retireCallbacks.push(callback)
}

const retire = () => {
  if (retired) return
  retired = true
  for (const callback of retireCallbacks) {
    try {
      callback()
    } catch {
      // keep retiring the rest
    }
  }
}

/** Remove what an earlier (orphaned) instance left in the page. */
const clearPreviousInstance = () => {
  for (const button of $$('.harvester')) button.remove()
  for (const ele of $$(`[data-harvest-observe-id]`))
    delete ele.dataset[OBSERVE_ID_CRITERIA]
  for (const item of $$('[data-mh-share-item]')) item.remove()
}

/**
 * Take the page over. Returns true when an earlier instance was replaced.
 */
export const claimPage = (): boolean => {
  const previous = root().dataset[INSTANCE_KEY]
  root().dataset[INSTANCE_KEY] = instanceId
  if (previous && previous !== instanceId) clearPreviousInstance()
  setRetiredCheck(() => retired || !ownsPage())

  // Step aside when a newer instance claims the page.
  new MutationObserver((_, observer) => {
    if (ownsPage()) return
    observer.disconnect()
    retire()
  }).observe(root(), { attributeFilter: [`data-mh-instance`] })

  return Boolean(previous && previous !== instanceId)
}

let orphanNoticeShown = false

/**
 * Called when this script found out it lost the extension. If a fresh
 * instance takes over shortly, nothing is shown; otherwise the user is told
 * that a page reload is needed.
 */
export const handleOrphaned = () => {
  retire()
  if (orphanNoticeShown) return
  orphanNoticeShown = true
  setTimeout(() => {
    if (!ownsPage()) return // a fresh instance took over
    showToast({
      key: 'orphaned',
      level: 'warn',
      message: 'Media Harvest was reloaded or updated.',
      detail:
        'This tab lost its connection to the extension and could not be re-attached automatically. Reload the page to use the download button again.',
      actions: [{ label: 'Reload page', onClick: () => location.reload() }],
      timeoutMs: 0,
    })
  }, ORPHAN_GRACE_MS)
}

/**
 * Any extension call left without a `.catch` rejects once this script is
 * orphaned, and the browser lists each one on the extension's error page.
 * Those are expected after a reload: swallow them and step aside.
 */
export const guardOrphanedRejections = () => {
  const onRejection = (event: PromiseRejectionEvent) => {
    if (
      classifyMessagingFailure(event.reason) !==
      MessagingFailure.ContextInvalidated
    )
      return
    event.preventDefault()
    handleOrphaned()
  }
  window.addEventListener('unhandledrejection', onRejection)
  return () => window.removeEventListener('unhandledrejection', onRejection)
}

/** Check after the tab becomes visible again; the extension may be gone. */
export const watchForOrphaning = () => {
  const check = () => {
    if (ownsPage() && !isRuntimeAlive()) handleOrphaned()
  }
  document.addEventListener('visibilitychange', check)
  window.addEventListener('focus', check)
}
