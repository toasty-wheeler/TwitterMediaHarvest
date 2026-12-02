import type { IStorageProxy } from '#libs/storageProxy'
import type { HarvestHealthRecord } from '#schema'
import { HEALTH_LOG_LIMIT, HarvestHealthRepository } from './harvestHealth'

class MemoryStorage implements IStorageProxy<HarvestHealthRecord> {
  data: Partial<HarvestHealthRecord> = {}

  async getItemByKey() {
    return undefined
  }

  async getItemByDefaults<D extends Partial<HarvestHealthRecord>>(defaults: D) {
    return { ...defaults, ...structuredClone(this.data) } as D
  }

  async setItem(item: Partial<HarvestHealthRecord>) {
    Object.assign(this.data, structuredClone(item))
  }

  async removeItem() {}
}

const entry = (n: number) => ({
  at: n,
  level: 'info' as const,
  message: `entry ${n}`,
})

describe('HarvestHealthRepository', () => {
  it('keeps concurrent log entries', async () => {
    const repo = new HarvestHealthRepository(new MemoryStorage())
    await Promise.all([1, 2, 3].map(n => repo.log(entry(n))))

    expect((await repo.getLog()).map(e => e.at)).toEqual([1, 2, 3])
  })

  it('caps the log at the limit, dropping the oldest', async () => {
    const repo = new HarvestHealthRepository(new MemoryStorage())
    for (let n = 0; n < HEALTH_LOG_LIMIT + 5; n++) await repo.log(entry(n))

    const log = await repo.getLog()
    expect(log).toHaveLength(HEALTH_LOG_LIMIT)
    expect(log[0].at).toBe(5)
  })

  it('takes recovery downloads once, without duplicates', async () => {
    const repo = new HarvestHealthRepository(new MemoryStorage())
    await repo.addRecovery([{ tweetId: '1', screenName: 'a' }])
    await repo.addRecovery([
      { tweetId: '1', screenName: 'a' },
      { tweetId: '2', screenName: 'b' },
    ])

    expect(await repo.takeRecovery()).toEqual([
      { tweetId: '1', screenName: 'a' },
      { tweetId: '2', screenName: 'b' },
    ])
    expect(await repo.takeRecovery()).toEqual([])
  })

  it('records and clears a pending restart', async () => {
    const repo = new HarvestHealthRepository(new MemoryStorage())
    await repo.markRestarting(500)
    expect(await repo.getRestartState()).toEqual({
      lastSelfRestartAt: 500,
      selfRestartPending: true,
    })

    await repo.clearRestartPending()
    expect(await repo.getRestartState()).toEqual({
      lastSelfRestartAt: 500,
      selfRestartPending: false,
    })
  })
})
