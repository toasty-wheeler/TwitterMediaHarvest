/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/**
 * Builds made from `sample.env` (any build outside the official release)
 * have no usage-statistics backend or Sentry project. Talking to them only
 * produces errors like "Region is missing", so those services are skipped.
 */

type BackendEnv = {
  IDENTITY_POOL_ID?: string
  IDENTITY_POOL_REGION?: string
  API_HOSTNAME?: string
}

const AWS_REGION = /^[a-z]{2}(-[a-z]+)+-\d+$/

export const isBackendConfigured = (env: BackendEnv): boolean =>
  Boolean(env.IDENTITY_POOL_ID?.includes(':')) &&
  AWS_REGION.test(env.IDENTITY_POOL_REGION ?? '') &&
  Boolean(env.API_HOSTNAME?.includes('.'))

export const isSentryConfigured = (dsn: string | undefined): boolean =>
  /^https?:\/\/.+@.+/.test(dsn ?? '')

export const hasUsageBackend = isBackendConfigured({
  IDENTITY_POOL_ID: process.env['IDENTITY_POOL_ID'],
  IDENTITY_POOL_REGION: process.env['IDENTITY_POOL_REGION'],
  API_HOSTNAME: process.env['API_HOSTNAME'],
})

export const hasSentry = isSentryConfigured(process.env['SENTRY_DSN'])
