/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { withTimeout } from '#libs/watchdog/timeout'

/** How long the async clipboard API may take before it counts as failed. */
const CLIPBOARD_TIMEOUT_MS = 2000

/**
 * Copy within the click itself. Nothing is awaited, so a browser that is busy
 * (e.g. starting twenty downloads) or a page without focus can't hold it up.
 */
export const copyTextNow = (text: string): boolean => {
  let isSet = false
  const onCopy = (event: ClipboardEvent) => {
    if (!event.clipboardData) return
    event.clipboardData.setData('text/plain', text)
    event.preventDefault()
    // The page's own copy handlers must not replace the link.
    event.stopImmediatePropagation()
    isSet = true
  }
  window.addEventListener('copy', onCopy, true)
  try {
    return document.execCommand('copy') && isSet
  } catch {
    return false
  } finally {
    window.removeEventListener('copy', onCopy, true)
  }
}

/** Copy at once if possible, else through the async API (with a deadline). */
export const copyText = async (text: string): Promise<boolean> => {
  if (copyTextNow(text)) return true
  try {
    await withTimeout(
      navigator.clipboard.writeText(text),
      CLIPBOARD_TIMEOUT_MS,
      'Copy'
    )
    return true
  } catch {
    return false
  }
}
