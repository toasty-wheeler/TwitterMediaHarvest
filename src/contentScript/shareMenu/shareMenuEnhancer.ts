/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { ISettingsRepository } from '#domain/repositories/settings'
import type { ShareMenuSettings, ShareUrlReplacer } from '#schema'
import { showToast } from '../ui/toast'
import {
  SHARE_ITEM_ATTR,
  SHARE_TRIGGER_SELECTOR,
  buildShareItem,
  findCopyLinkItem,
  findStatusRefForTrigger,
  getMenuItems,
  hideNativeItems,
  isNewMenu,
} from './shareMenuDom'
import { type StatusRef, replaceStatusUrl } from './urlReplacer'
import { $$ } from 'select-dom'
import { storage } from 'webextension-polyfill'

/** How long after a share click a menu counts as that share's menu. */
const MENU_WAIT_MS = 2500
const OVERRIDE_ATTR = 'data-mh-copy-override'

const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Clipboard API refused (focus, permissions); use the legacy path.
    const area = document.createElement('textarea')
    area.value = text
    area.style.cssText = 'position:fixed;opacity:0;pointer-events:none'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

const closeMenu = (menu: Element) => {
  const escape = () =>
    new KeyboardEvent('keydown', {
      key: 'Escape',
      code: 'Escape',
      keyCode: 27,
      bubbles: true,
      cancelable: true,
    })
  menu.dispatchEvent(escape())
  if (menu.isConnected) document.dispatchEvent(escape())
}

const enabledReplacers = (settings: ShareMenuSettings) =>
  settings.shareReplacers.filter(r => r.enabled)

/**
 * Adds "Copy <service> link" items to X's share menu, and can make the
 * native "Copy link" item copy a replacer URL instead of x.com.
 */
export const enhanceShareMenu = (
  settingsRepo: ISettingsRepository<ShareMenuSettings>
): (() => void) => {
  let settings: ShareMenuSettings | undefined
  let pending: { ref: StatusRef; at: number } | undefined
  let menuObserver: MutationObserver | undefined
  let stopWaitingTimer: ReturnType<typeof setTimeout> | undefined
  const refByMenu = new WeakMap<Element, StatusRef>()

  const loadSettings = async () => {
    settings = await settingsRepo.get().catch(() => settings)
  }
  loadSettings()
  const onStorageChanged = (changes: Record<string, unknown>) => {
    if (Object.keys(changes).some(key => key.startsWith('share')))
      loadSettings()
  }
  storage.onChanged.addListener(onStorageChanged)

  const copyReplaced = async (
    menu: Element,
    ref: StatusRef,
    replacer: ShareUrlReplacer
  ) => {
    const url = replaceStatusUrl(ref, replacer.domain)
    const ok = await copyText(url)
    // Like X's own "Copy link": the menu just closes.
    closeMenu(menu)
    if (!ok)
      showToast({
        key: 'share-copy',
        level: 'error',
        message: `Could not copy the ${replacer.label} link`,
        detail: url,
      })
  }

  const decorateMenu = (menu: Element, ref: StatusRef) => {
    if (!settings?.shareMenuEnabled || !isNewMenu(menu)) return
    refByMenu.set(menu, ref)

    const copyLink = findCopyLinkItem(menu)
    const template = copyLink ?? getMenuItems(menu)[0]
    if (!template) return

    if (copyLink && settings.shareCopyLinkOverride)
      copyLink.setAttribute(OVERRIDE_ATTR, settings.shareCopyLinkOverride)

    let anchor: Element = template
    let added = 0
    for (const replacer of enabledReplacers(settings)) {
      if (replacer.id === settings.shareCopyLinkOverride && copyLink) continue
      const item = buildShareItem(
        template,
        `Copy ${replacer.label} link`,
        replacer.id
      )
      if (!item) break
      anchor.after(item)
      anchor = item
      added++
    }

    // An overridden "Copy link" copies a replacer link, so it stays. Never
    // empty the menu: with nothing of ours in it, X's items stay too.
    const kept = settings.shareCopyLinkOverride ? copyLink : undefined
    if (settings.shareHideNative && (added > 0 || kept))
      hideNativeItems(menu, kept)
  }

  const stopWaiting = () => {
    menuObserver?.disconnect()
    menuObserver = undefined
    if (stopWaitingTimer) clearTimeout(stopWaitingTimer)
  }

  const findFreshMenu = () =>
    $$('[role="menu"]')
      .reverse()
      .find(menu => isNewMenu(menu))

  /** Watch for the menu only briefly after a share click, to stay cheap. */
  const waitForMenu = () => {
    stopWaiting()
    const tryDecorate = () => {
      if (!pending || Date.now() - pending.at > MENU_WAIT_MS)
        return stopWaiting()
      const menu = findFreshMenu()
      if (!menu || getMenuItems(menu).length === 0) return
      decorateMenu(menu, pending.ref)
      pending = undefined
      stopWaiting()
    }
    menuObserver = new MutationObserver(tryDecorate)
    menuObserver.observe(document.body, { childList: true, subtree: true })
    stopWaitingTimer = setTimeout(stopWaiting, MENU_WAIT_MS)
    tryDecorate()
  }

  /** Clicks inside a decorated menu: ours, or an overridden "Copy link". */
  const handleMenuClick = (target: Element, event: MouseEvent) => {
    const menu = target.closest('[role="menu"]')
    const ref = menu ? refByMenu.get(menu) : undefined
    if (!menu || !ref || !settings) return false

    const ours = target.closest(`[${SHARE_ITEM_ATTR}]`)
    const overridden = target.closest(`[${OVERRIDE_ATTR}]`)
    const replacerId =
      ours?.getAttribute(SHARE_ITEM_ATTR) ??
      overridden?.getAttribute(OVERRIDE_ATTR)
    const replacer = settings.shareReplacers.find(r => r.id === replacerId)
    if (!replacer) return false

    // Keep X from also handling it (its own copy would overwrite ours).
    event.preventDefault()
    event.stopImmediatePropagation()
    copyReplaced(menu, ref, replacer)
    return true
  }

  const onClick = (event: MouseEvent) => {
    const target = event.target
    if (!(target instanceof Element)) return
    if (handleMenuClick(target, event)) return

    const trigger = target.closest(SHARE_TRIGGER_SELECTOR)
    if (!trigger || !settings?.shareMenuEnabled) return
    const ref = findStatusRefForTrigger(trigger)
    if (!ref) return
    pending = { ref, at: Date.now() }
    waitForMenu()
  }

  // Capture phase on document runs before X's React root sees the click.
  document.addEventListener('click', onClick, true)

  return () => {
    document.removeEventListener('click', onClick, true)
    storage.onChanged.removeListener(onStorageChanged)
    stopWaiting()
  }
}
