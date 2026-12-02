/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

export class TimeoutError extends Error {
  name = 'TimeoutError'

  constructor(
    readonly label: string,
    readonly ms: number
  ) {
    super(`${label} did not finish within ${ms}ms`)
  }
}

export const isTimeoutError = (error: unknown): error is TimeoutError =>
  error instanceof TimeoutError

/**
 * Settle with `promise`, or reject with {@link TimeoutError} once `ms` passes.
 * The underlying work is not cancelled; only the waiting stops.
 */
export const withTimeout = <T>(
  promise: Promise<T>,
  ms: number,
  label = 'Task'
): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError(label, ms)), ms)
    promise.then(
      value => {
        clearTimeout(timer)
        resolve(value)
      },
      error => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })

export const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms))
