/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { STUCK_BUTTON_RESCUE_MS } from '#libs/watchdog/limits'
import {
  CheckDownloadHistoryMessage,
  DownloadTweetMediaMessage,
  sendMessage,
} from '#libs/webExtMessage'
import {
  HealthCheckMessage,
  RestartHarvestMessage,
  RestartReason,
} from '#libs/webExtMessage/messages/harvestHealth'
import { handleOrphaned, isActiveInstance } from '../lifecycle'
import { showToast } from '../ui/toast'
import { getTweetInfoFromArticleChildElement } from './article'
import {
  type DownloadOutcome,
  DownloadProblem,
  requestDownloadResiliently,
} from './resilientDownload'

type ButtonElement = HTMLElement

export const enum ButtonStatus {
  Downloading = 'downloading',
  Success = 'success',
  Error = 'error',
  Downloaded = 'downloaded',
}

const STARTED_AT_KEY = 'mhStartedAt'
const DEFAULT_TITLE = 'Media Harvest'

const cleanButtonStatus = (button: HTMLElement) => {
  button.classList.remove(
    ButtonStatus.Downloading,
    ButtonStatus.Success,
    ButtonStatus.Error,
    ButtonStatus.Downloaded
  )
  return button
}

const setButtonStatus = (status: ButtonStatus) => (button: ButtonElement) => {
  cleanButtonStatus(button)
  button.classList.add(status)
  if (status === ButtonStatus.Downloading)
    button.dataset[STARTED_AT_KEY] = String(Date.now())
  else delete button.dataset[STARTED_AT_KEY]
  return button
}

const setButtonTitle = (button: ButtonElement, title = DEFAULT_TITLE) =>
  button.setAttribute('title', title)

const isDownloadingButton = (button: ButtonElement) =>
  button.classList.contains(ButtonStatus.Downloading)

/** Downloading for so long that a new click should be allowed to rescue it. */
const isStuckButton = (button: ButtonElement) =>
  Date.now() - Number(button.dataset[STARTED_AT_KEY] ?? 0) >
  STUCK_BUTTON_RESCUE_MS

const restartHarvest = async () => {
  showToast({
    key: 'download-problem',
    message: 'Restarting Media Harvest…',
    detail:
      'This tab is re-attached automatically; try the download again in a few seconds.',
    timeoutMs: 6000,
  })
  try {
    await sendMessage(new RestartHarvestMessage({ reason: RestartReason.User }))
  } catch {
    // The worker is gone; the reload will tell us via orphaning.
  }
}

const reportOutcome = (
  button: ButtonElement,
  outcome: Extract<DownloadOutcome, { ok: false }>,
  retry: () => void
) => {
  setButtonTitle(button, `Media Harvest: ${outcome.diagnosis}`)

  switch (outcome.problem) {
    case DownloadProblem.Orphaned:
      handleOrphaned()
      return

    case DownloadProblem.WorkerUnresponsive:
      showToast({
        key: 'download-problem',
        level: 'error',
        message: 'Download got stuck',
        detail: outcome.diagnosis,
        actions: [
          { label: 'Retry', onClick: retry },
          { label: 'Restart Media Harvest', onClick: restartHarvest },
        ],
        timeoutMs: 0,
      })
      return

    case DownloadProblem.WorkerReported: {
      const isRestarting = /restarting itself/i.test(outcome.diagnosis)
      showToast({
        key: 'download-problem',
        level: isRestarting ? 'warn' : 'error',
        message: isRestarting
          ? 'Media Harvest is restarting'
          : 'Download failed',
        detail: outcome.diagnosis,
        actions: isRestarting ? [] : [{ label: 'Retry', onClick: retry }],
        timeoutMs: isRestarting ? 10_000 : 15_000,
      })
      return
    }

    default:
      showToast({
        key: 'download-problem',
        level: 'error',
        message: 'Download failed',
        detail: outcome.diagnosis,
        actions: [{ label: 'Retry', onClick: retry }],
        timeoutMs: 15_000,
      })
  }
}

const startDownload = async (button: ButtonElement) => {
  if (!isActiveInstance()) {
    // A leftover button from an orphaned script.
    handleOrphaned()
    return
  }

  setButtonStatus(ButtonStatus.Downloading)(button)
  setButtonTitle(button, 'Media Harvest: downloading…')
  const { value, error } = getTweetInfoFromArticleChildElement(button)
  if (error) {
    // eslint-disable-next-line no-console
    console.error(error)
    setButtonTitle(button, `Media Harvest: ${error.message}`)
    return setButtonStatus(ButtonStatus.Error)(button)
  }

  const payload = value.mapBy(props => props)
  const outcome = await requestDownloadResiliently(payload.tweetId, {
    send: () => sendMessage(new DownloadTweetMediaMessage(payload)),
    healthCheck: async () => {
      const resp = await sendMessage(new HealthCheckMessage())
      return resp.status === 'ok' ? resp.payload : undefined
    },
  })

  if (outcome.ok) {
    setButtonTitle(button)
    setButtonStatus(ButtonStatus.Success)(button)
    return
  }

  setButtonStatus(ButtonStatus.Error)(button)
  reportOutcome(button, outcome, () => startDownload(button))
}

const buttonClickHandler = (e: MouseEvent) => {
  e.stopImmediatePropagation()
  const target = e.target
  if (!(target instanceof Element)) return

  const button = target.closest<HTMLElement>('.harvester')
  if (!button) return
  // A download in progress ignores clicks, unless it has clearly hung.
  if (isDownloadingButton(button) && !isStuckButton(button)) return

  startDownload(button)
}

export const makeButtonListener = <T extends ButtonElement>(button: T): T => {
  button.addEventListener('click', buttonClickHandler)
  return button
}

export const checkButtonStatus = <T extends ButtonElement>(button: T): T => {
  const { value, error } = getTweetInfoFromArticleChildElement(button)
  if (error) return button

  const message = new CheckDownloadHistoryMessage({ tweetId: value.tweetId })
  sendMessage(message)
    .then(resp => {
      if (resp.status === 'error') return button
      if (isDownloadingButton(button)) return button
      if (resp.payload.isExist)
        return setButtonStatus(ButtonStatus.Downloaded)(button)
      if (!resp.payload.isExist) return cleanButtonStatus(button)
      return button
    })
    // History lookup is cosmetic; a dead worker is handled on click.
    .catch(() => button)

  return button
}
