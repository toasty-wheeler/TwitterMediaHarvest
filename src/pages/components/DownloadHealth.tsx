/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { getText as i18n } from '#libs/i18n'
import { HEALTH_CHECK_TIMEOUT_MS } from '#libs/watchdog/limits'
import { withTimeout } from '#libs/watchdog/timeout'
import { sendMessage } from '#libs/webExtMessage'
import {
  HealthCheckMessage,
  type HealthCheckResponsePayload,
  RestartHarvestMessage,
  RestartReason,
} from '#libs/webExtMessage/messages/harvestHealth'
import type { HealthLogEntry } from '#schema'
import { Badge, Box, Button, HStack, Stack, Text } from '@chakra-ui/react'
import React, { useCallback, useEffect, useState } from 'react'
import { storage } from 'webextension-polyfill'

type Health =
  | { state: 'checking' }
  | { state: 'ok'; payload: HealthCheckResponsePayload }
  | { state: 'down'; reason: string }

const levelColor: Record<HealthLogEntry['level'], string> = {
  info: 'gray',
  warn: 'yellow',
  error: 'red',
}

const formatTime = (at: number) => new Date(at).toLocaleString()

const age = (since: number) => `${Math.round((Date.now() - since) / 1000)}s`

const DownloadHealth = () => {
  const [health, setHealth] = useState<Health>({ state: 'checking' })
  const [restarting, setRestarting] = useState(false)

  const check = useCallback(async () => {
    try {
      const resp = await withTimeout(
        sendMessage(new HealthCheckMessage()),
        HEALTH_CHECK_TIMEOUT_MS,
        'Health check'
      )
      setHealth(
        resp.status === 'ok'
          ? { state: 'ok', payload: resp.payload }
          : { state: 'down', reason: resp.reason }
      )
    } catch (error) {
      setHealth({
        state: 'down',
        reason: error instanceof Error ? error.message : String(error),
      })
    }
  }, [])

  // Poll the worker; the first check runs right away (as a timer callback).
  useEffect(() => {
    const first = setTimeout(check, 0)
    const timer = setInterval(check, 3000)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [check])

  const restart = async () => {
    setRestarting(true)
    try {
      await sendMessage(
        new RestartHarvestMessage({ reason: RestartReason.User })
      )
    } catch {
      // The reload tears this page's connection down; that is expected.
    }
  }

  const clearLog = () => storage.local.set({ harvestHealthLog: [] }).then(check)

  return (
    <Stack p={'1.5rem'} spacing={4} data-testid="download-health">
      <Text fontSize={'1.5em'} lineHeight={'none'}>
        {i18n('Download health', 'options:diagnostics')}
      </Text>
      <Text color={'gray.400'}>
        {i18n(
          'Shows what the background worker is doing, why recent downloads got stuck, and lets you restart Media Harvest. Open X tabs are re-attached after a restart, so they keep working without a reload.',
          'options:diagnostics'
        )}
      </Text>

      <HStack>
        {health.state === 'checking' ? (
          <Badge>{i18n('Checking…', 'options:diagnostics')}</Badge>
        ) : health.state === 'ok' ? (
          <Badge colorScheme={'green'}>
            {i18n('Worker running', 'options:diagnostics')} · v
            {health.payload.version} · {i18n('up', 'options:diagnostics')}{' '}
            {age(health.payload.workerStartedAt)}
          </Badge>
        ) : (
          <Badge colorScheme={'red'} title={health.reason}>
            {i18n('Worker not responding', 'options:diagnostics')}
          </Badge>
        )}
      </HStack>

      <HStack>
        <Button onClick={restart} isLoading={restarting} colorScheme={'cyan'}>
          {i18n('Restart Media Harvest', 'options:diagnostics')}
        </Button>
        <Button onClick={clearLog} variant={'outline'}>
          {i18n('Clear log', 'options:diagnostics')}
        </Button>
      </HStack>

      {health.state === 'ok' && health.payload.tasks.length > 0 && (
        <Stack>
          <Text fontWeight={'bold'}>
            {i18n('Downloads in progress', 'options:diagnostics')}
          </Text>
          {health.payload.tasks.map(task => (
            <Text key={`${task.tweetId}-${task.startedAt}`} fontSize={'sm'}>
              {task.diagnosis}
            </Text>
          ))}
        </Stack>
      )}

      {health.state === 'ok' && (
        <Stack spacing={1}>
          <Text fontWeight={'bold'}>
            {i18n('Recent events', 'options:diagnostics')}
          </Text>
          {health.payload.log.length === 0 ? (
            <Text color={'gray.400'} fontSize={'sm'}>
              {i18n('Nothing has gone wrong recently.', 'options:diagnostics')}
            </Text>
          ) : (
            [...health.payload.log].reverse().map((entry, i) => (
              <HStack key={`${entry.at}-${i}`} align={'start'} fontSize={'sm'}>
                <Badge colorScheme={levelColor[entry.level]} minW={'4.5em'}>
                  {entry.level}
                </Badge>
                <Box flex={1}>
                  <Text>{entry.message}</Text>
                  <Text color={'gray.500'} fontSize={'xs'}>
                    {formatTime(entry.at)}
                    {entry.tweetId ? ` · tweet ${entry.tweetId}` : ''}
                  </Text>
                </Box>
              </HStack>
            ))
          )}
        </Stack>
      )}
    </Stack>
  )
}

export default DownloadHealth
