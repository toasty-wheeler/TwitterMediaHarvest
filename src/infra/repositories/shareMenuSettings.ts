/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type { ISettingsRepository } from '#domain/repositories/settings'
import type { IStorageProxy } from '#libs/storageProxy'
import type { ShareMenuSettings, ShareUrlReplacer } from '#schema'

const builtIn = (
  id: string,
  label: string,
  domain: string,
  enabled: boolean
): ShareUrlReplacer => ({ id, label, domain, enabled, builtIn: true })

export const defaultShareReplacers: ShareUrlReplacer[] = [
  builtIn('fxtwitter', 'FxTwitter', 'fxtwitter.com', true),
  builtIn('fixupx', 'FixupX', 'fixupx.com', true),
  builtIn('vxtwitter', 'vxTwitter', 'vxtwitter.com', true),
  builtIn('fixvx', 'FixVX', 'fixvx.com', false),
  builtIn(
    'fxtwitter-direct',
    'FxTwitter (direct media)',
    'd.fxtwitter.com',
    false
  ),
  builtIn('fxtwitter-gallery', 'FxTwitter (gallery)', 'g.fxtwitter.com', false),
  builtIn('fxtwitter-text', 'FxTwitter (text only)', 't.fxtwitter.com', false),
  builtIn('twittpr', 'Twittpr', 'twittpr.com', false),
  builtIn('xcancel', 'XCancel', 'xcancel.com', false),
  builtIn('nitter', 'Nitter', 'nitter.net', false),
  builtIn('twitter', 'twitter.com', 'twitter.com', false),
]

const defaultSettings: ShareMenuSettings = {
  shareMenuEnabled: true,
  shareReplacers: defaultShareReplacers,
  shareCopyLinkOverride: '',
  shareHideNative: false,
}

/**
 * Keep the user's choices for known replacers but pick up built-ins added in
 * later versions, so updates don't hide new services.
 */
export const mergeWithBuiltIns = (
  saved: ShareUrlReplacer[]
): ShareUrlReplacer[] => {
  const savedIds = new Set(saved.map(r => r.id))
  return [...saved, ...defaultShareReplacers.filter(r => !savedIds.has(r.id))]
}

export class ShareMenuSettingsRepository implements ISettingsRepository<ShareMenuSettings> {
  constructor(readonly storageArea: IStorageProxy<ShareMenuSettings>) {}

  async get(): Promise<ShareMenuSettings> {
    const settings = await this.storageArea.getItemByDefaults(defaultSettings)
    return {
      ...settings,
      shareReplacers: mergeWithBuiltIns(settings.shareReplacers),
    }
  }

  async save(settings: Partial<ShareMenuSettings>): Promise<void> {
    await this.storageArea.setItem(settings)
  }

  async reset(): Promise<void> {
    await this.save(defaultSettings)
  }

  getDefault(): ShareMenuSettings {
    return defaultSettings
  }
}
