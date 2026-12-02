/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */

/** How long the page gets to hand over an X transaction id. It is optional. */
export const TRANSACTION_ID_TIMEOUT_MS = 4_000

/** How long the service worker lets a single tweet download run. */
export const DOWNLOAD_TASK_TIMEOUT_MS = 60_000

/**
 * How long the content script waits for the worker's answer. Longer than
 * the task timeout so the worker normally reports the diagnosis itself.
 */
export const DOWNLOAD_REPLY_TIMEOUT_MS = DOWNLOAD_TASK_TIMEOUT_MS + 15_000

export const HEALTH_CHECK_TIMEOUT_MS = 5_000

/** A button stuck on "downloading" longer than this can be clicked again. */
export const STUCK_BUTTON_RESCUE_MS = 20_000

/** Automatic restarts are at most this frequent, so a bad state can't loop. */
export const SELF_RESTART_COOLDOWN_MS = 10 * 60_000
