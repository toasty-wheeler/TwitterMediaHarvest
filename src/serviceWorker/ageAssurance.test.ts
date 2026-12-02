import {
  AGE_ASSURANCE_SCRIPT_ID,
  type ContentScriptRegistry,
  syncAgeAssuranceScript,
} from './ageAssurance'

const makeRegistry = (registered: boolean) => {
  let ids = registered ? [AGE_ASSURANCE_SCRIPT_ID] : []
  const registry: ContentScriptRegistry = {
    getRegisteredContentScripts: jest.fn(async () => ids.map(id => ({ id }))),
    registerContentScripts: jest.fn(async scripts => {
      ids = [...ids, ...scripts.map(s => s.id)]
    }),
    unregisterContentScripts: jest.fn(async filter => {
      ids = ids.filter(id => !filter?.ids?.includes(id))
    }),
  }
  return { registry, ids: () => ids }
}

describe('syncAgeAssuranceScript', () => {
  it.each([
    {
      name: 'enable when missing',
      enabled: true,
      registered: false,
      expected: [AGE_ASSURANCE_SCRIPT_ID],
    },
    {
      name: 'enable when present',
      enabled: true,
      registered: true,
      expected: [AGE_ASSURANCE_SCRIPT_ID],
    },
    {
      name: 'disable when present',
      enabled: false,
      registered: true,
      expected: [],
    },
    {
      name: 'disable when missing',
      enabled: false,
      registered: false,
      expected: [],
    },
  ])('$name', async ({ enabled, registered, expected }) => {
    const { registry, ids } = makeRegistry(registered)
    await syncAgeAssuranceScript(registry, enabled)
    expect(ids()).toEqual(expected)
  })

  it('registers a page-world script that runs before X boots', async () => {
    const { registry } = makeRegistry(false)
    await syncAgeAssuranceScript(registry, true)
    expect(registry.registerContentScripts).toHaveBeenCalledWith([
      expect.objectContaining({
        id: AGE_ASSURANCE_SCRIPT_ID,
        js: ['ageAssurance.js'],
        runAt: 'document_start',
        world: 'MAIN',
        matches: expect.arrayContaining(['*://x.com/*']),
      }),
    ])
  })

  it('does not register twice when toggled quickly', async () => {
    const { registry, ids } = makeRegistry(false)
    await Promise.all([
      syncAgeAssuranceScript(registry, true),
      syncAgeAssuranceScript(registry, true),
    ])
    expect(ids()).toEqual([AGE_ASSURANCE_SCRIPT_ID])
    expect(registry.registerContentScripts).toHaveBeenCalledTimes(1)
  })

  it('reports an unsupported browser instead of throwing', async () => {
    await expect(syncAgeAssuranceScript(undefined, true)).resolves.toBe(false)
  })
})
