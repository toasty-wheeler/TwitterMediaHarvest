/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { type StatusRef, parseStatusRef } from './urlReplacer'
import { $, $$ } from 'select-dom'

/** Everything X has used for the share button across its layouts. */
export const SHARE_TRIGGER_SELECTOR = [
  '[data-testid="share"]',
  '[data-engagement-action="share"]',
  'button[aria-label="Share post"]',
  'button[aria-label="Share"]',
].join(', ')

export const SHARE_ITEM_ATTR = 'data-mh-share-item'

/**
 * "Copy link" in X's supported languages. Used to find the native item when
 * its position in the menu isn't reliable.
 */
const copyLinkText =
  /copy link|link kopieren|copier le lien|copiar (enlace|link|ligação)|copia (il )?link|リンクをコピー|링크 복사|复制链接|複製連結|копировать ссылку|скопировать ссылку|kopiuj link|bağlantıyı kopyala|salin tautan|نسخ الرابط|link kopiëren|kopiera länk|kopier link|kopioi linkki|zkopírovat odkaz|másolás|копіювати посилання|העתק קישור|คัดลอกลิงก์|sao chép liên kết|लिंक कॉपी करें/i

/** The tweet a share button belongs to. */
export const findStatusRefForTrigger = (
  trigger: Element,
  fallbackUrl = location.href
): StatusRef | undefined => {
  const article = trigger.closest('article')
  if (article) {
    const timeLink =
      $('a[href*="/status/"] > time', article)?.parentElement ??
      $('a[href*="/status/"]', article)
    const href = timeLink?.getAttribute('href')
    const ref = href ? parseStatusRef(href) : undefined
    if (ref) return ref
  }
  // Media viewer / focused status: the page URL is the tweet.
  return parseStatusRef(fallbackUrl)
}

export const getMenuItems = (menu: Element) =>
  $$('[role="menuitem"]', menu).filter(
    item => !item.hasAttribute(SHARE_ITEM_ATTR)
  )

export const findCopyLinkItem = (menu: Element): HTMLElement | undefined =>
  getMenuItems(menu).find(item => copyLinkText.test(item.textContent ?? ''))

/** The innermost element that holds the item's visible label. */
const findLabelElement = (item: Element): Element | undefined => {
  const candidates = [item, ...item.querySelectorAll('*')].filter(
    ele =>
      ele.children.length === 0 &&
      ele.namespaceURI !== 'http://www.w3.org/2000/svg' &&
      (ele.textContent ?? '').trim() !== ''
  )
  return candidates[0]
}

const stripState = (root: Element) => {
  for (const ele of [root, ...root.querySelectorAll('*')]) {
    ele.removeAttribute('id')
    ele.removeAttribute('data-testid')
    ele.removeAttribute('aria-describedby')
  }
}

/**
 * Clone a native menu item so ours look like X's, then relabel it.
 * Returns undefined when the template has no recognisable label.
 */
export const buildShareItem = (
  template: HTMLElement,
  label: string,
  replacerId: string
): HTMLElement | undefined => {
  const item = template.cloneNode(true) as HTMLElement
  stripState(item)
  const labelElement = findLabelElement(item)
  if (!labelElement) return undefined
  labelElement.textContent = label
  item.setAttribute(SHARE_ITEM_ATTR, replacerId)
  item.setAttribute('tabindex', '-1')
  item.setAttribute('title', label)
  return item
}

export const isNewMenu = (menu: Element) =>
  !menu.querySelector(`[${SHARE_ITEM_ATTR}]`)

/**
 * Hide X's own items (Copy link, Share via…, Bookmark…), leaving ours and
 * `keep`. Hidden rather than removed so X's React tree stays intact.
 */
export const hideNativeItems = (menu: Element, keep?: Element) => {
  for (const item of getMenuItems(menu))
    if (item !== keep) (item as HTMLElement).style.display = 'none'
}
