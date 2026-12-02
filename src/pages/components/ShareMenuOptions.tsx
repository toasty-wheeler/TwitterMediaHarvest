/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { ISettingsRepository } from '#domain/repositories/settings'
import { getText as i18n } from '#libs/i18n'
import useSettingsStore from '#pages/hooks/useSettingsStore'
import type { ShareMenuSettings, ShareUrlReplacer } from '#schema'
import {
  normalizeDomain,
  replaceStatusUrl,
} from '../../contentScript/shareMenu/urlReplacer'
import { RichFeatureSwitch } from './controls/featureControls'
import {
  Button,
  FormControl,
  FormErrorMessage,
  HStack,
  IconButton,
  Input,
  Select,
  Stack,
  Switch,
  Text,
  VStack,
} from '@chakra-ui/react'
import React, { useState } from 'react'
import { FaTrash } from 'react-icons/fa6'

type ShareMenuOptionsProps = {
  shareMenuSettingsRepo: ISettingsRepository<ShareMenuSettings>
}

const sampleRef = { screenName: 'user', tweetId: '1234567890' }

const ReplacerRow = ({
  replacer,
  onToggle,
  onRemove,
}: {
  replacer: ShareUrlReplacer
  onToggle: () => void
  onRemove: () => void
}) => (
  <HStack
    px={'1.5rem'}
    py={2}
    spacing={4}
    _hover={{ bg: 'rgba(255,255,255,0.05)' }}
    data-testid={`share-replacer-${replacer.id}`}
  >
    <Switch
      isChecked={replacer.enabled}
      onChange={onToggle}
      colorScheme={'cyan'}
      aria-label={replacer.label}
    />
    <Stack flex={1} spacing={0}>
      <Text fontWeight={'bold'}>{replacer.label}</Text>
      <Text color={'gray.400'} fontSize={'sm'} fontFamily={'mono'}>
        {replaceStatusUrl(sampleRef, replacer.domain)}
      </Text>
    </Stack>
    {replacer.builtIn ? null : (
      <IconButton
        aria-label={i18n('Remove', 'options:share')}
        icon={<FaTrash />}
        size={'sm'}
        variant={'ghost'}
        onClick={onRemove}
      />
    )}
  </HStack>
)

const AddReplacer = ({
  existing,
  onAdd,
}: {
  existing: ShareUrlReplacer[]
  onAdd: (replacer: ShareUrlReplacer) => void
}) => {
  const [label, setLabel] = useState('')
  const [domain, setDomain] = useState('')
  const [error, setError] = useState('')

  const submit = () => {
    const host = normalizeDomain(domain)
    if (!host)
      return setError(
        i18n('Enter a domain like fxtwitter.com', 'options:share')
      )
    if (existing.some(r => r.domain === host))
      return setError(
        i18n('That domain is already in the list.', 'options:share')
      )
    onAdd({
      id: `custom-${host}`,
      label: label.trim() || host,
      domain: host,
      enabled: true,
      builtIn: false,
    })
    setLabel('')
    setDomain('')
    setError('')
  }

  return (
    <FormControl isInvalid={Boolean(error)} px={'1.5rem'} py={2}>
      <HStack>
        <Input
          placeholder={i18n('Name (optional)', 'options:share')}
          value={label}
          onChange={e => setLabel(e.target.value)}
          maxW={'14em'}
        />
        <Input
          placeholder={'example.com'}
          value={domain}
          onChange={e => {
            setDomain(e.target.value)
            setError('')
          }}
          onKeyDown={e => e.key === 'Enter' && submit()}
        />
        <Button onClick={submit} flexShrink={0}>
          {i18n('Add', 'options:share')}
        </Button>
      </HStack>
      <FormErrorMessage>{error}</FormErrorMessage>
    </FormControl>
  )
}

const ShareMenuOptions = ({ shareMenuSettingsRepo }: ShareMenuOptionsProps) => {
  const settings = useSettingsStore(shareMenuSettingsRepo)
  const save = (patch: Partial<ShareMenuSettings>) =>
    shareMenuSettingsRepo.save(patch)

  const setReplacers = (replacers: ShareUrlReplacer[]) =>
    save({
      shareReplacers: replacers,
      // Don't leave the override pointing at a removed replacer.
      ...(replacers.some(r => r.id === settings.shareCopyLinkOverride)
        ? {}
        : { shareCopyLinkOverride: '' }),
    })

  return (
    <VStack align={'stretch'} spacing={2}>
      <RichFeatureSwitch
        name={i18n('Share menu links', 'options:share')}
        desc={i18n(
          'Add "Copy … link" items to the share menu of every post, using embed-friendly mirrors such as FxTwitter or vxTwitter.',
          'options:share'
        )}
        isOn={settings.shareMenuEnabled}
        handleClick={() =>
          save({ shareMenuEnabled: !settings.shareMenuEnabled })
        }
        testId="shareMenu-feature-switch"
      />

      <RichFeatureSwitch
        name={i18n('Hide X share options', 'options:share')}
        desc={i18n(
          'Remove X’s own items (Copy link, Share via…, Bookmark…) from the share menu, leaving only the service links. A replaced "Copy link" stays.',
          'options:share'
        )}
        isOn={settings.shareHideNative}
        isDisable={!settings.shareMenuEnabled}
        handleClick={() => save({ shareHideNative: !settings.shareHideNative })}
        testId="share-hide-native-switch"
      />

      <Stack
        p={'1.5rem'}
        spacing={2}
        opacity={settings.shareMenuEnabled ? 1 : 0.5}
      >
        <Text fontSize={'1.5em'} lineHeight={'none'}>
          {i18n('Replace "Copy link"', 'options:share')}
        </Text>
        <Text color={'gray.400'}>
          {i18n(
            'Make the original "Copy link" item copy one of these instead of the x.com link.',
            'options:share'
          )}
        </Text>
        <Select
          value={settings.shareCopyLinkOverride}
          onChange={e => save({ shareCopyLinkOverride: e.target.value })}
          isDisabled={!settings.shareMenuEnabled}
          data-testid="share-copy-override"
        >
          <option value={''}>
            {i18n('Keep the x.com link', 'options:share')}
          </option>
          {settings.shareReplacers.map(r => (
            <option key={r.id} value={r.id}>
              {r.label} ({r.domain})
            </option>
          ))}
        </Select>
      </Stack>

      <Stack spacing={0} opacity={settings.shareMenuEnabled ? 1 : 0.5}>
        <Text
          px={'1.5rem'}
          pt={'1.5rem'}
          fontSize={'1.5em'}
          lineHeight={'none'}
        >
          {i18n('Link services', 'options:share')}
        </Text>
        <Text px={'1.5rem'} pb={2} color={'gray.400'}>
          {i18n(
            'Each enabled service gets its own item in the share menu.',
            'options:share'
          )}
        </Text>
        {settings.shareReplacers.map(replacer => (
          <ReplacerRow
            key={replacer.id}
            replacer={replacer}
            onToggle={() =>
              setReplacers(
                settings.shareReplacers.map(r =>
                  r.id === replacer.id ? { ...r, enabled: !r.enabled } : r
                )
              )
            }
            onRemove={() =>
              setReplacers(
                settings.shareReplacers.filter(r => r.id !== replacer.id)
              )
            }
          />
        ))}
        <AddReplacer
          existing={settings.shareReplacers}
          onAdd={replacer =>
            setReplacers([...settings.shareReplacers, replacer])
          }
        />
      </Stack>
    </VStack>
  )
}

export default ShareMenuOptions
