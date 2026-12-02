/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { ISettingsRepository } from '#domain/repositories/settings'
import { getText as i18n } from '#libs/i18n'
import useFeatureSettings from '#pages/hooks/useFeatureSettings'
import type { FeatureSettings } from '#schema'
import DownloadKey from '../../contentScript/KeyboardMonitor/DownloadKey'
import { RichFeatureSwitch } from './controls/featureControls'
import { Kbd, Text, VStack } from '@chakra-ui/react'
import React from 'react'

const getKey = (downloadKey: DownloadKey): string => downloadKey.slice(-1)

const KeyboardShortcutDesc = () => {
  return (
    <Text as={'span'}>
      {i18n('Use keyboard shortcut to trigger download.', 'options:features')}
      <br />
      <Text as={'span'}>
        Twitter: <Kbd>{getKey(DownloadKey.Twitter)}</Kbd>
      </Text>
      <br />
      <Text as={'span'}>
        TweetDeck: <Kbd>{getKey(DownloadKey.BetaTweetDeck)}</Kbd>
      </Text>
    </Text>
  )
}

type FeatureOptionsProps = {
  featureSettingsRepo: ISettingsRepository<FeatureSettings>
}

const FeatureOptions = ({ featureSettingsRepo }: FeatureOptionsProps) => {
  const [featureSettings, toggler] = useFeatureSettings(featureSettingsRepo)

  return (
    <VStack>
      <RichFeatureSwitch
        name={i18n('Auto-reveal sensitive media', 'options:features')}
        desc={i18n(
          'Shows media flagged as sensitive without the blur, and lifts the age check X adds in some countries (for example when your VPN connects there). Reload open X tabs after changing this.',
          'options:features'
        )}
        isOn={featureSettings.autoRevealNsfw}
        handleClick={toggler.nsfw}
        testId="revealNsfw-feature-switch"
      />
      <RichFeatureSwitch
        name={i18n('Keyboard shortcut', 'options:features')}
        desc={<KeyboardShortcutDesc />}
        isOn={featureSettings.keyboardShortcut}
        handleClick={toggler.keyboardShortcut}
        testId="keyboardShortcut-feature-switch"
      />
      <RichFeatureSwitch
        name={i18n('Download video thumbnail', 'options:features')}
        desc={i18n(
          'Download the thumbnail when the media is video.',
          'options:features'
        )}
        isOn={featureSettings.includeVideoThumbnail}
        handleClick={toggler.thumbnail}
        testId="videoThumbnail-feature-switch"
      />
    </VStack>
  )
}

export default FeatureOptions
