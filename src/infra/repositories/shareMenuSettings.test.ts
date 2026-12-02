import { defaultShareReplacers, mergeWithBuiltIns } from './shareMenuSettings'

describe('mergeWithBuiltIns', () => {
  it('returns every built-in when nothing was saved', () => {
    expect(mergeWithBuiltIns([])).toEqual(defaultShareReplacers)
  })

  it('keeps saved choices and custom entries, appending new built-ins', () => {
    const saved = [
      { ...defaultShareReplacers[0], enabled: false },
      {
        id: 'custom-1',
        label: 'Mine',
        domain: 'example.com',
        enabled: true,
        builtIn: false,
      },
    ]
    const merged = mergeWithBuiltIns(saved)

    expect(merged.slice(0, 2)).toEqual(saved)
    expect(merged).toHaveLength(defaultShareReplacers.length + 1)
    expect(merged.filter(r => r.id === defaultShareReplacers[0].id)).toEqual([
      saved[0],
    ])
  })
})
