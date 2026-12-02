import {
  normalizeDomain,
  parseStatusRef,
  replaceStatusUrl,
} from './urlReplacer'

describe('parseStatusRef', () => {
  it.each([
    {
      name: 'full url',
      input: 'https://x.com/someone/status/123',
      expected: { screenName: 'someone', tweetId: '123' },
    },
    {
      name: 'path with media suffix',
      input: '/some_one/status/456/photo/2',
      expected: { screenName: 'some_one', tweetId: '456' },
    },
    {
      name: 'url with tracking query',
      input: 'https://twitter.com/a/status/789?s=20&t=abc',
      expected: { screenName: 'a', tweetId: '789' },
    },
    {
      name: 'i/web link',
      input: 'https://x.com/i/web/status/111',
      expected: { screenName: 'i/web', tweetId: '111' },
    },
    {
      name: 'profile page',
      input: 'https://x.com/someone',
      expected: undefined,
    },
    { name: 'garbage', input: 'not a url', expected: undefined },
  ])('$name', ({ input, expected }) => {
    expect(parseStatusRef(input)).toEqual(expected)
  })
})

describe('normalizeDomain', () => {
  it.each([
    { input: 'fxtwitter.com', expected: 'fxtwitter.com' },
    { input: '  https://FixupX.com/ ', expected: 'fixupx.com' },
    { input: 'd.fxtwitter.com/whatever', expected: 'd.fxtwitter.com' },
    { input: 'localhost', expected: undefined },
    { input: '', expected: undefined },
    { input: 'has space.com', expected: undefined },
  ])('"$input" -> $expected', ({ input, expected }) => {
    expect(normalizeDomain(input)).toBe(expected)
  })
})

describe('replaceStatusUrl', () => {
  const ref = { screenName: 'someone', tweetId: '123' }

  it.each([
    {
      name: 'plain',
      domain: 'fxtwitter.com',
      query: '',
      expected: 'https://fxtwitter.com/someone/status/123',
    },
    {
      name: 'subdomain',
      domain: 'd.fxtwitter.com',
      query: '',
      expected: 'https://d.fxtwitter.com/someone/status/123',
    },
    {
      name: 'keeps query',
      domain: 'vxtwitter.com',
      query: '?s=20',
      expected: 'https://vxtwitter.com/someone/status/123?s=20',
    },
    {
      name: 'adds missing question mark',
      domain: 'vxtwitter.com',
      query: 's=20',
      expected: 'https://vxtwitter.com/someone/status/123?s=20',
    },
  ])('$name', ({ domain, query, expected }) => {
    expect(replaceStatusUrl(ref, domain, query)).toBe(expected)
  })
})
