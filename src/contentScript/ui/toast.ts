/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { detectAccent, textColorOn } from './accentColor'

export type ToastAction = { label: string; onClick: () => void }

export type ToastOptions = {
  /** A toast with the same key replaces the previous one. */
  key: string
  message: string
  detail?: string
  level?: 'info' | 'warn' | 'error' | 'success'
  actions?: ToastAction[]
  /** 0 keeps it until dismissed. Warnings and errors always stay. */
  timeoutMs?: number
}

const ROOT_ID = 'mh-toast-root'

const getRoot = () => {
  let root = document.getElementById(ROOT_ID)
  if (!root) {
    root = document.createElement('div')
    root.id = ROOT_ID
    root.setAttribute('role', 'status')
    root.setAttribute('aria-live', 'polite')
    document.body.appendChild(root)
  }
  // Follow the user's X accent so warnings stand out the way X's own do.
  const accent = detectAccent()
  root.style.setProperty('--mh-accent', accent)
  root.style.setProperty('--mh-accent-text', textColorOn(accent))
  return root
}

const make = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string
) => {
  const ele = document.createElement(tag)
  ele.className = className
  if (text !== undefined) ele.textContent = text
  return ele
}

export const dismissToast = (key: string) =>
  document
    .querySelector(`#${ROOT_ID} [data-toast-key="${CSS.escape(key)}"]`)
    ?.remove()

export const showToast = ({
  key,
  message,
  detail,
  level = 'info',
  actions = [],
  timeoutMs = 8000,
}: ToastOptions) => {
  dismissToast(key)

  const toast = make('div', `mh-toast mh-toast--${level}`)
  toast.dataset.toastKey = key

  const body = make('div', 'mh-toast__body')
  body.appendChild(make('div', 'mh-toast__title', message))
  if (detail) body.appendChild(make('div', 'mh-toast__detail', detail))
  toast.appendChild(body)

  const bar = make('div', 'mh-toast__actions')
  for (const action of actions) {
    const button = make('button', 'mh-toast__action', action.label)
    button.type = 'button'
    button.addEventListener('click', e => {
      e.stopPropagation()
      toast.remove()
      action.onClick()
    })
    bar.appendChild(button)
  }
  const close = make('button', 'mh-toast__close', '×')
  close.type = 'button'
  close.setAttribute('aria-label', 'Dismiss')
  close.addEventListener('click', () => toast.remove())
  bar.appendChild(close)
  toast.appendChild(bar)

  getRoot().appendChild(toast)
  const staysUntilDismissed = level === 'warn' || level === 'error'
  if (timeoutMs > 0 && !staysUntilDismissed)
    setTimeout(() => toast.remove(), timeoutMs)
  return toast
}
