/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { IStorageProxy } from '#libs/storageProxy'
import type {
  HarvestHealthRecord,
  HealthLogEntry,
  RecoveryDownload,
} from '#schema'

export const HEALTH_LOG_LIMIT = 100

const defaults: HarvestHealthRecord = {
  harvestHealthLog: [],
  pendingRecoveryDownloads: [],
  lastSelfRestartAt: 0,
  selfRestartPending: false,
}

/** Persists the download health log and the state needed to self-restart. */
export class HarvestHealthRepository {
  /** Serialises read-modify-write so concurrent log calls don't drop entries. */
  private queue: Promise<unknown> = Promise.resolve()

  constructor(readonly storage: IStorageProxy<HarvestHealthRecord>) {}

  private serial<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work, work)
    this.queue = next.catch(() => undefined)
    return next
  }

  private read() {
    return this.storage.getItemByDefaults(defaults)
  }

  log(entry: HealthLogEntry): Promise<void> {
    return this.serial(async () => {
      const { harvestHealthLog } = await this.read()
      await this.storage.setItem({
        harvestHealthLog: [...harvestHealthLog, entry].slice(-HEALTH_LOG_LIMIT),
      })
    })
  }

  async getLog(): Promise<HealthLogEntry[]> {
    return (await this.read()).harvestHealthLog
  }

  clearLog(): Promise<void> {
    return this.serial(() => this.storage.setItem({ harvestHealthLog: [] }))
  }

  addRecovery(downloads: RecoveryDownload[]): Promise<void> {
    return this.serial(async () => {
      const { pendingRecoveryDownloads } = await this.read()
      const known = new Set(pendingRecoveryDownloads.map(d => d.tweetId))
      await this.storage.setItem({
        pendingRecoveryDownloads: [
          ...pendingRecoveryDownloads,
          ...downloads.filter(d => !known.has(d.tweetId)),
        ],
      })
    })
  }

  /** Returns the pending recovery downloads and clears them. */
  takeRecovery(): Promise<RecoveryDownload[]> {
    return this.serial(async () => {
      const { pendingRecoveryDownloads } = await this.read()
      if (pendingRecoveryDownloads.length)
        await this.storage.setItem({ pendingRecoveryDownloads: [] })
      return pendingRecoveryDownloads
    })
  }

  async getRestartState() {
    const { lastSelfRestartAt, selfRestartPending } = await this.read()
    return { lastSelfRestartAt, selfRestartPending }
  }

  markRestarting(at: number): Promise<void> {
    return this.serial(() =>
      this.storage.setItem({
        lastSelfRestartAt: at,
        selfRestartPending: true,
      })
    )
  }

  clearRestartPending(): Promise<void> {
    return this.serial(() =>
      this.storage.setItem({ selfRestartPending: false })
    )
  }
}
