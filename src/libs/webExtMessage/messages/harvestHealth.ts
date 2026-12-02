/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { HealthLogEntry } from '#schema'
import { toErrorResult, toSuccessResult } from '#utils/result'
import {
  WebExtAction,
  type WebExtMessage,
  type WebExtMessageErrorResponse,
  type WebExtMessageObject,
  type WebExtMessagePayloadObject,
  type WebExtMessagePayloadResponse,
  type WebExtMessageResponse,
} from './base'
import Joi from 'joi'

export type HealthTask = {
  tweetId: string
  stage: string
  startedAt: number
  stageChangedAt: number
  diagnosis: string
}

export type HealthCheckResponsePayload = {
  version: string
  workerStartedAt: number
  tasks: HealthTask[]
  log: HealthLogEntry[]
}

const healthCheckSchema = Joi.object({
  action: Joi.valid(WebExtAction.HealthCheck).required(),
}).unknown(true)

/** Asks the service worker whether it is alive and what it is working on. */
export class HealthCheckMessage implements WebExtMessage<
  WebExtAction.HealthCheck,
  never,
  HealthCheckResponsePayload
> {
  static validate(message: unknown): Result<HealthCheckMessage> {
    const { error } = healthCheckSchema.validate(message)
    return error
      ? toErrorResult(error)
      : toSuccessResult(new HealthCheckMessage())
  }

  makeResponse(
    isOk: true,
    payload: HealthCheckResponsePayload
  ): WebExtMessagePayloadResponse<HealthCheckResponsePayload>
  makeResponse(isOk: false, reason: string): WebExtMessageErrorResponse
  makeResponse(
    ...args: [true, HealthCheckResponsePayload] | [false, string]
  ):
    | WebExtMessagePayloadResponse<HealthCheckResponsePayload>
    | WebExtMessageErrorResponse {
    const [isOk, payload] = args
    return isOk
      ? { status: 'ok', payload }
      : { status: 'error', reason: payload }
  }

  toObject(): WebExtMessageObject<WebExtAction.HealthCheck> {
    return { action: WebExtAction.HealthCheck }
  }
}

export const enum RestartReason {
  User = 'user',
  StuckDownload = 'stuck-download',
}

type RestartPayload = { reason: RestartReason }

const restartSchema = Joi.object({
  action: Joi.valid(WebExtAction.RestartHarvest).required(),
  payload: Joi.object({
    reason: Joi.string()
      .valid(RestartReason.User, RestartReason.StuckDownload)
      .required(),
  }).required(),
})

/** Asks the service worker to reload the whole extension. */
export class RestartHarvestMessage implements WebExtMessage<
  WebExtAction.RestartHarvest,
  RestartPayload
> {
  constructor(readonly payload: RestartPayload) {}

  static validate(message: unknown): Result<RestartHarvestMessage> {
    const { value, error } = restartSchema.validate(message)
    return error
      ? toErrorResult(error)
      : toSuccessResult(new RestartHarvestMessage(value.payload))
  }

  makeResponse(isOk: true): WebExtMessageResponse
  makeResponse(isOk: false, reason: string): WebExtMessageErrorResponse
  makeResponse(
    ...args: [true] | [false, string]
  ): WebExtMessageResponse | WebExtMessageErrorResponse {
    const [isOk, reason] = args
    return isOk ? { status: 'ok' } : { status: 'error', reason: reason ?? '' }
  }

  toObject(): WebExtMessagePayloadObject<
    WebExtAction.RestartHarvest,
    RestartPayload
  > {
    return { action: WebExtAction.RestartHarvest, payload: this.payload }
  }
}

/**
 * Sent from the service worker to a tab to check whether a live content
 * script is attached (orphaned scripts can't receive it).
 */
export const isPingContentScript = (message: unknown): boolean =>
  typeof message === 'object' &&
  message !== null &&
  (message as { action?: unknown }).action === WebExtAction.PingContentScript

export const pingContentScriptMessage = {
  action: WebExtAction.PingContentScript,
} as const
