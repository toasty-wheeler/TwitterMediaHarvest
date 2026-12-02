/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { isTimeoutError } from './timeout'

/** Why a `runtime.sendMessage` from a content script failed. */
export const enum MessagingFailure {
  /** The extension was reloaded or updated; this script is orphaned. */
  ContextInvalidated = 'context-invalidated',
  /** Nobody was listening, usually the service worker was still starting. */
  NoReceiver = 'no-receiver',
  /** The service worker went away before it answered. */
  PortClosed = 'port-closed',
  /** No answer arrived in time. */
  Timeout = 'timeout',
  Unknown = 'unknown',
}

const patterns: [RegExp, MessagingFailure][] = [
  [/context invalidated/i, MessagingFailure.ContextInvalidated],
  // Some orphaned scripts lose the extension API objects outright instead.
  [
    /\b(reading|access property) ["']?(sendMessage|onMessage|onChanged|connect|getURL|local|sync)\b/i,
    MessagingFailure.ContextInvalidated,
  ],
  [/receiving end does not exist/i, MessagingFailure.NoReceiver],
  [/could not establish connection/i, MessagingFailure.NoReceiver],
  [/message port closed/i, MessagingFailure.PortClosed],
  [/message manager disconnected/i, MessagingFailure.PortClosed],
  [/conduits? (was |were )?(closed|destroyed)/i, MessagingFailure.PortClosed],
]

const messageOf = (error: unknown): string =>
  error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : String(error)

export const classifyMessagingFailure = (error: unknown): MessagingFailure => {
  if (isTimeoutError(error)) return MessagingFailure.Timeout
  const message = messageOf(error)
  return (
    patterns.find(([pattern]) => pattern.test(message))?.[1] ??
    MessagingFailure.Unknown
  )
}

/** Failures that go away by trying again after the worker wakes up. */
export const isTransientFailure = (failure: MessagingFailure) =>
  failure === MessagingFailure.NoReceiver ||
  failure === MessagingFailure.PortClosed
