/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { Scripting } from 'webextension-polyfill'

/**
 * The age-check bypass (injections/ageAssurance.ts) must run before X's own
 * scripts, i.e. before a content script could read the setting. So it is
 * registered with the browser only while "Auto-reveal sensitive media" is on.
 */
export const AGE_ASSURANCE_SCRIPT_ID = 'mh-age-assurance-bypass'

export type ContentScriptRegistry = Pick<
  Scripting.Static,
  | 'getRegisteredContentScripts'
  | 'registerContentScripts'
  | 'unregisterContentScripts'
>

const X_MATCHES = [
  '*://twitter.com/*',
  '*://mobile.twitter.com/*',
  '*://x.com/*',
]

let queue: Promise<unknown> = Promise.resolve()

/**
 * Register or unregister the bypass to match `enabled`. Calls are serialized
 * so quick toggles can't register the same id twice.
 * Resolves false when the browser can't register page-world scripts.
 */
export const syncAgeAssuranceScript = (
  registry: ContentScriptRegistry | undefined,
  enabled: boolean
): Promise<boolean> => {
  const run = async () => {
    if (!registry?.registerContentScripts) return false
    const existing = await registry.getRegisteredContentScripts({
      ids: [AGE_ASSURANCE_SCRIPT_ID],
    })
    const isRegistered = existing.some(s => s.id === AGE_ASSURANCE_SCRIPT_ID)

    if (enabled && !isRegistered)
      await registry.registerContentScripts([
        {
          id: AGE_ASSURANCE_SCRIPT_ID,
          matches: X_MATCHES,
          js: ['ageAssurance.js'],
          runAt: 'document_start',
          world: 'MAIN',
          persistAcrossSessions: true,
        },
      ])
    if (!enabled && isRegistered)
      await registry.unregisterContentScripts({
        ids: [AGE_ASSURANCE_SCRIPT_ID],
      })
    return true
  }
  const result = queue.then(run, run)
  queue = result.catch(() => undefined)
  return result
}
