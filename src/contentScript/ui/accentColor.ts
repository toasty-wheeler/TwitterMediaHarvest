/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { $ } from 'select-dom'

/** X's default accent (blue). */
export const DEFAULT_ACCENT = 'rgb(29, 155, 240)'

export const parseRgb = (color: string) => {
  const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(
    color.trim()
  )
  if (!match) return undefined
  const [r, g, b] = match.slice(1, 4).map(Number)
  const alpha = match[4] === undefined ? 1 : Number(match[4])
  return { r, g, b, alpha }
}

/**
 * Every accent X offers (blue, yellow, pink, purple, orange, green) is a
 * vivid colour, while its text and backgrounds are greys; that tells them
 * apart.
 */
const isAccentLike = (color: string) => {
  const rgb = parseRgb(color)
  if (!rgb || rgb.alpha < 0.5) return false
  const spread = Math.max(rgb.r, rgb.g, rgb.b) - Math.min(rgb.r, rgb.g, rgb.b)
  return spread >= 80
}

export const pickAccent = (colors: string[]) =>
  colors.find(isAccentLike) ?? DEFAULT_ACCENT

/** Dark text on light accents (yellow), white on the rest, as X does. */
export const textColorOn = (accent: string) => {
  const rgb = parseRgb(accent)
  if (!rgb) return 'rgb(255, 255, 255)'
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255
  return luminance > 0.6 ? 'rgb(15, 20, 25)' : 'rgb(255, 255, 255)'
}

/** Places on X's page that are drawn in the user's accent colour. */
const accentSources: [
  selector: string,
  property: 'color' | 'backgroundColor',
][] = [
  ['[data-testid="tweetText"] a', 'color'],
  ['[data-testid="SideNav_NewTweet_Button"]', 'backgroundColor'],
  ['[role="tab"][aria-selected="true"] div > div', 'backgroundColor'],
  ['a[href^="/hashtag/"]', 'color'],
]

/** The user's chosen X accent colour, read from the page. */
export const detectAccent = () =>
  pickAccent(
    accentSources.map(([selector, property]) => {
      const ele = $(selector)
      return ele ? getComputedStyle(ele)[property] : ''
    })
  )
