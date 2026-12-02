/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

const statusPathPattern = /^\/([A-Za-z0-9_]{1,15}|i\/web|i)\/status\/(\d+)/

export type StatusRef = { screenName: string; tweetId: string }

/** Parse `/user/status/123/photo/1?s=20` (path or full URL) into its parts. */
export const parseStatusRef = (urlOrPath: string): StatusRef | undefined => {
  let path = urlOrPath
  if (URL.canParse(urlOrPath)) path = new URL(urlOrPath).pathname
  const match = path.match(statusPathPattern)
  if (!match) return undefined
  const [, screenName, tweetId] = match
  return { screenName, tweetId }
}

/**
 * Normalise what the user typed ("https://FxTwitter.com/", "d.fxtwitter.com")
 * into a bare host, or undefined when it is not a usable host.
 */
export const normalizeDomain = (input: string): string | undefined => {
  const trimmed = input.trim().toLowerCase()
  if (!trimmed) return undefined
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//.test(trimmed)
    ? trimmed
    : `https://${trimmed}`
  if (!URL.canParse(withScheme)) return undefined
  const { hostname } = new URL(withScheme)
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(hostname) ? hostname : undefined
}

/**
 * Build the share URL for a tweet on another host.
 * `keepQuery` keeps the original query (tracking params like `?s=20&t=...`).
 */
export const replaceStatusUrl = (
  ref: StatusRef,
  domain: string,
  originalQuery = ''
): string => {
  const query =
    originalQuery && !originalQuery.startsWith('?')
      ? `?${originalQuery}`
      : originalQuery
  return `https://${domain}/${ref.screenName}/status/${ref.tweetId}${query}`
}
