/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { HarvestHealthRepository } from '#infra/repositories/harvestHealth'
import {
  HealthCheckMessage,
  RestartHarvestMessage,
  RestartReason,
} from '#libs/webExtMessage/messages/harvestHealth'
import type { DownloadTaskTracker } from '../health/downloadTaskTracker'
import { type MessageContextHandler, makeErrorResponse } from '../messageRouter'
import Browser from 'webextension-polyfill'

type HealthCheckDeps = {
  tracker: DownloadTaskTracker
  healthRepo: HarvestHealthRepository
  workerStartedAt: number
}

export const healthCheckHandler =
  ({
    tracker,
    healthRepo,
    workerStartedAt,
  }: HealthCheckDeps): MessageContextHandler =>
  async ctx => {
    const { value: message, error } = HealthCheckMessage.validate(ctx.message)
    if (error) return ctx.response(makeErrorResponse(error.message))

    const log = await healthRepo.getLog().catch(() => [])
    return ctx.response(
      message.makeResponse(true, {
        version: Browser.runtime.getManifest().version,
        workerStartedAt,
        tasks: tracker.active().map(task => ({
          tweetId: task.tweetId,
          stage: task.stage,
          startedAt: task.startedAt,
          stageChangedAt: task.stageChangedAt,
          diagnosis: tracker.describe(task.id),
        })),
        log: log.slice(-30),
      })
    )
  }

type RestartDeps = {
  restart: (reason: RestartReason) => Promise<boolean>
}

export const restartHarvestHandler =
  ({ restart }: RestartDeps): MessageContextHandler =>
  async ctx => {
    const { value: message, error } = RestartHarvestMessage.validate(
      ctx.message
    )
    if (error) return ctx.response(makeErrorResponse(error.message))

    const restarting = await restart(message.payload.reason)
    return ctx.response(
      restarting
        ? message.makeResponse(true)
        : message.makeResponse(false, 'Restart skipped (cooldown).')
    )
  }
