import {
  MessagingFailure,
  classifyMessagingFailure,
  isTransientFailure,
} from './messagingFailure'
import { TimeoutError } from './timeout'

describe('classifyMessagingFailure', () => {
  it.each([
    {
      name: 'chrome orphaned script',
      error: new Error('Extension context invalidated.'),
      expected: MessagingFailure.ContextInvalidated,
    },
    {
      name: 'runtime gone from orphaned script',
      error: new TypeError(
        "Cannot read properties of undefined (reading 'sendMessage')"
      ),
      expected: MessagingFailure.ContextInvalidated,
    },
    {
      name: 'storage gone from orphaned script',
      error: new TypeError(
        "Cannot read properties of undefined (reading 'onChanged')"
      ),
      expected: MessagingFailure.ContextInvalidated,
    },
    {
      name: 'chrome no listener',
      error: new Error(
        'Could not establish connection. Receiving end does not exist.'
      ),
      expected: MessagingFailure.NoReceiver,
    },
    {
      name: 'chrome worker killed mid-task',
      error: new Error(
        'The message port closed before a response was received.'
      ),
      expected: MessagingFailure.PortClosed,
    },
    {
      name: 'firefox worker gone',
      error: new Error('Message manager disconnected'),
      expected: MessagingFailure.PortClosed,
    },
    {
      name: 'firefox conduit closed',
      error: new Error('Conduits closed'),
      expected: MessagingFailure.PortClosed,
    },
    {
      name: 'timeout',
      error: new TimeoutError('Download', 100),
      expected: MessagingFailure.Timeout,
    },
    {
      name: 'string error',
      error: 'weird',
      expected: MessagingFailure.Unknown,
    },
    {
      name: 'unrelated error',
      error: new Error('boom'),
      expected: MessagingFailure.Unknown,
    },
  ])('$name -> $expected', ({ error, expected }) => {
    expect(classifyMessagingFailure(error)).toBe(expected)
  })
})

describe('isTransientFailure', () => {
  it.each([
    { failure: MessagingFailure.NoReceiver, expected: true },
    { failure: MessagingFailure.PortClosed, expected: true },
    { failure: MessagingFailure.ContextInvalidated, expected: false },
    { failure: MessagingFailure.Timeout, expected: false },
    { failure: MessagingFailure.Unknown, expected: false },
  ])('$failure -> $expected', ({ failure, expected }) => {
    expect(isTransientFailure(failure)).toBe(expected)
  })
})
