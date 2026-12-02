/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import DownloadStage, { downloadStageDescription } from '#enums/DownloadStage'

export type DownloadTask = {
  id: string
  tweetId: string
  screenName: string
  tabId?: number
  stage: DownloadStage
  startedAt: number
  stageChangedAt: number
}

export type TrackerPolicy = {
  /** Timeouts within this window count towards a self-restart. */
  restartWindowMs: number
  /** How many timeouts in the window trigger a self-restart. */
  timeoutsBeforeRestart: number
}

export const defaultTrackerPolicy: TrackerPolicy = {
  restartWindowMs: 10 * 60_000,
  timeoutsBeforeRestart: 2,
}

const isActive = (stage: DownloadStage) =>
  stage !== DownloadStage.Done &&
  stage !== DownloadStage.Failed &&
  stage !== DownloadStage.TimedOut

/**
 * In-memory record of downloads in flight, so a hang can be explained
 * ("stuck while fetching tweet data for 40s") and repeated hangs can
 * trigger a restart of the extension.
 */
export class DownloadTaskTracker {
  private tasks = new Map<string, DownloadTask>()
  private timeouts: number[] = []
  private seq = 0

  constructor(
    private readonly now: () => number = Date.now,
    private readonly policy: TrackerPolicy = defaultTrackerPolicy
  ) {}

  start(info: { tweetId: string; screenName: string; tabId?: number }) {
    const at = this.now()
    const id = `${at.toString(36)}-${(this.seq++).toString(36)}`
    this.tasks.set(id, {
      id,
      ...info,
      stage: DownloadStage.Queued,
      startedAt: at,
      stageChangedAt: at,
    })
    return id
  }

  setStage(id: string, stage: DownloadStage) {
    const task = this.tasks.get(id)
    if (!task || !isActive(task.stage)) return
    task.stage = stage
    task.stageChangedAt = this.now()
  }

  /** Mark the task finished and forget it. */
  finish(id: string, stage: DownloadStage.Done | DownloadStage.Failed) {
    this.setStage(id, stage)
    this.tasks.delete(id)
  }

  /** Mark the task as timed out; returns the explanation of where it hung. */
  timeout(id: string): string {
    const diagnosis = this.describe(id)
    this.tasks.delete(id)
    const at = this.now()
    this.timeouts = [
      ...this.timeouts.filter(t => at - t < this.policy.restartWindowMs),
      at,
    ]
    return diagnosis
  }

  get(id: string) {
    return this.tasks.get(id)
  }

  active(): DownloadTask[] {
    return [...this.tasks.values()]
  }

  describe(id: string): string {
    const task = this.tasks.get(id)
    if (!task) return 'The download is no longer tracked.'
    const seconds = Math.round((this.now() - task.stageChangedAt) / 1000)
    return `Stuck ${downloadStageDescription[task.stage]} for ${seconds}s (tweet ${task.tweetId}).`
  }

  shouldSelfRestart(): boolean {
    const at = this.now()
    const recent = this.timeouts.filter(
      t => at - t < this.policy.restartWindowMs
    )
    return recent.length >= this.policy.timeoutsBeforeRestart
  }

  resetTimeouts() {
    this.timeouts = []
  }
}
