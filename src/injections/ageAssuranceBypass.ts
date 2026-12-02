/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/**
 * X hides sensitive media behind an age check when the visitor's IP is in a
 * country that requires age verification (for example via a VPN exit node).
 * The check is a feature switch in the page's bootstrap state; turning it off
 * before X's scripts read it brings back the normal "Show" button, which
 * auto-reveal then clicks. Same approach as InsensitiveX (The Unlicense).
 */
export const AGE_ASSURANCE_SWITCH = 'rweb_age_assurance_flow_enabled'

const INITIAL_STATE_KEY = '__INITIAL_STATE__'

type FeatureSwitchState = {
  featureSwitch?: { customOverrides?: Record<string, unknown> }
}

export const disableAgeAssurance = (state: unknown) => {
  if (!state || typeof state !== 'object') return
  const featureSwitch = (state as FeatureSwitchState).featureSwitch
  if (!featureSwitch || typeof featureSwitch !== 'object') return
  featureSwitch.customOverrides ??= {}
  featureSwitch.customOverrides[AGE_ASSURANCE_SWITCH] = false
}

/** Patch X's bootstrap state whenever the page assigns it. */
export const installAgeAssuranceBypass = (target: object) => {
  let value: unknown = (target as Record<string, unknown>)[INITIAL_STATE_KEY]
  disableAgeAssurance(value)

  Object.defineProperty(target, INITIAL_STATE_KEY, {
    configurable: true,
    enumerable: true,
    get: () => value,
    set(next: unknown) {
      disableAgeAssurance(next)
      value = next
    },
  })
}
