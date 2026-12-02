import { isBackendConfigured, isSentryConfigured } from './backendConfig'

describe('isBackendConfigured', () => {
  const real = {
    IDENTITY_POOL_ID: 'ap-northeast-1:0f3c6e2a-1111-2222-3333-444455556666',
    IDENTITY_POOL_REGION: 'ap-northeast-1',
    API_HOSTNAME: 'api.example.com',
  }

  it('accepts a real configuration', () => {
    expect(isBackendConfigured(real)).toBe(true)
  })

  it.each([
    {
      name: 'sample.env placeholders',
      env: {
        IDENTITY_POOL_ID: 'pool-id',
        IDENTITY_POOL_REGION: 'some-pool',
        API_HOSTNAME: 'some-host',
      },
    },
    { name: 'missing values', env: {} },
    {
      name: 'invalid region',
      env: { ...real, IDENTITY_POOL_REGION: 'some-pool' },
    },
    { name: 'empty pool id', env: { ...real, IDENTITY_POOL_ID: '' } },
    {
      name: 'hostname without a domain',
      env: { ...real, API_HOSTNAME: 'some-host' },
    },
  ])('rejects $name', ({ env }) => {
    expect(isBackendConfigured(env)).toBe(false)
  })
})

describe('isSentryConfigured', () => {
  it.each([
    {
      name: 'https dsn',
      dsn: 'https://abc@o1.ingest.sentry.io/1',
      expected: true,
    },
    { name: 'placeholder', dsn: 'sentry-dsn-url', expected: false },
    { name: 'empty', dsn: '', expected: false },
    { name: 'undefined', dsn: undefined, expected: false },
  ])('$name → $expected', ({ dsn, expected }) => {
    expect(isSentryConfigured(dsn)).toBe(expected)
  })
})
