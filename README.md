# Media Harvest (fork)

A fork of [Media Harvest](https://github.com/EltonChou/TwitterMediaHarvest) 4.5.12, the one-click image and video downloader for X (Twitter), with extra share links, self-repairing downloads and no telemetry.

![Share menu with "Copy vxTwitter link" and the download button](docs/fork/share-menu.png)

## What's new

### Share links in every post's share menu

- Adds **Copy FxTwitter link**, **Copy FixupX link** and **Copy vxTwitter link** to the share menu. More services can be turned on: FixVX, FxTwitter direct media / gallery / text only, Twittpr, XCancel, Nitter, twitter.com. You can also add your own domain.
- Copying works like X's own "Copy link": the link goes to the clipboard and the menu closes, with no popup.
- You can make X's own **Copy link** copy one of these links instead of the x.com one.
- **Hide X share options** removes X's own items (Copy link, Share via…, Bookmark…), so only your links are left.
- All of this is under **Options → Share links**.

### Downloads that don't get stuck

- Each download is watched. If it hangs, you see which step it hung on (for example "Stuck fetching tweet data from X for 60s") with **Retry** and **Restart Media Harvest** buttons.
- If downloads keep hanging, the extension restarts itself and retries. Open X tabs are re-attached, so you don't need to reload the page.
- A download button left spinning can be clicked again after 20 seconds.
- **Options → Diagnostics → Download health** shows what's running, recent problems and a restart button.
- Warnings stay on screen until you close them with ×, and they use your X accent colour.

### Auto-reveal sensitive media

- The "Auto-reveal NSFW" switch is renamed **Auto-reveal sensitive media**.
- It now also removes the age check X shows in some countries, for example when your VPN connects through one. Reload open X tabs after changing it.

### No telemetry

- The usage-statistics backend, Sentry error reporting and metrics are removed. The extension only talks to X.
- Download counts are still kept locally, and the extension is smaller without those libraries.

## Install (Chrome, Edge, Brave and other Chromium browsers)

1. **Remove the store version of Media Harvest first.** This build uses the same extension ID, so the two can't be installed side by side.
2. Download the zip for your browser from the [latest release](../../releases/latest) and unzip it.
3. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
4. Click **Load unpacked** and select the unzipped folder.

Settings and download history from the store version are not carried over.

Release zips: `media-harvest-fork-chrome-*.zip` for Chrome, Brave, Vivaldi and Opera; `media-harvest-fork-edge-*.zip` for Microsoft Edge. Firefox is not packaged.

Details: [FORK.md](FORK.md). Licensed under MPL-2.0, like upstream.

<details>
<summary>Original Media Harvest README</summary>

![TwitterMediaHarvest](./assets/open-graph.png)

[![Media Harvest : Twitter Media Downloader](https://img.shields.io/chrome-web-store/v/hpcgabhdlnapolkkjpejieegfpehfdok?color=00acee&style=for-the-badge)](https://chrome.google.com/webstore/detail/media-harvest-twitter-med/hpcgabhdlnapolkkjpejieegfpehfdok?utm_source=readme&utm_medium=docs&utm_content=badge)
[![Media Harvest : Twitter Media Downloader](https://img.shields.io/chrome-web-store/users/hpcgabhdlnapolkkjpejieegfpehfdok?style=for-the-badge&color=007bc2)](https://chrome.google.com/webstore/detail/media-harvest-twitter-med/hpcgabhdlnapolkkjpejieegfpehfdok?utm_source=readme&utm_medium=docs&utm_content=badge)
[![Chrome web store rating](https://img.shields.io/chrome-web-store/stars/hpcgabhdlnapolkkjpejieegfpehfdok?style=for-the-badge)](https://chrome.google.com/webstore/detail/media-harvest-twitter-med/hpcgabhdlnapolkkjpejieegfpehfdok?utm_source=readme&utm_medium=docs&utm_content=badge)

[![Edge add-on version](https://img.shields.io/badge/dynamic/json?label=edge%20add-on&prefix=v&query=%24.version&url=https%3A%2F%2Fmicrosoftedge.microsoft.com%2Faddons%2Fgetproductdetailsbycrxid%2Fmmijhjnobkeodfgoobnlmnpjllmlibkb&style=for-the-badge&color=00acee)](https://microsoftedge.microsoft.com/addons/detail/media-harvest-twitter-m/mmijhjnobkeodfgoobnlmnpjllmlibkb)
[![Edge add-on users](https://img.shields.io/badge/dynamic/json?label=users&query=%24.activeInstallCount&url=https%3A%2F%2Fmicrosoftedge.microsoft.com%2Faddons%2Fgetproductdetailsbycrxid%2Fmmijhjnobkeodfgoobnlmnpjllmlibkb&style=for-the-badge&color=007bc2)](https://microsoftedge.microsoft.com/addons/detail/media-harvest-twitter-m/mmijhjnobkeodfgoobnlmnpjllmlibkb)
[![Edge add-on rating](https://img.shields.io/badge/dynamic/json?label=rating&suffix=/5&query=%24.averageRating&url=https%3A%2F%2Fmicrosoftedge.microsoft.com%2Faddons%2Fgetproductdetailsbycrxid%2Fmmijhjnobkeodfgoobnlmnpjllmlibkb&style=for-the-badge&color=00ce36)](https://microsoftedge.microsoft.com/addons/detail/media-harvest-twitter-m/mmijhjnobkeodfgoobnlmnpjllmlibkb)

![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/EltonChou/TwitterMediaHarvest/test.yml?branch=main&style=flat-square)

# Media Harvest

**Download images and videos from X (Twitter) with one click.**

No sign-in required. No third-party services. Works directly in your browser.

## Features

- One-click download of original-size images and videos
- Customize filename format for downloaded files
- Download history to track what you've saved
- Auto-reveal sensitive content (optional)
- Integrates with [Aria2 Explorer](https://chrome.google.com/webstore/detail/aria2-for-chrome/mpkodccbngfoacfalldjimigbofkhgjn?utm_source=media-harvest&utm_medium=docs&utm_content=integration-link) for advanced download management
- Does not rely on any third-party services

## Install

[![Chrome web store](assets/chrome-badge.jpg)](https://chrome.google.com/webstore/detail/media-harvest-twitter-med/hpcgabhdlnapolkkjpejieegfpehfdok?utm_source=readme&utm_medium=docs&utm_content=install-btn)

[![Microsoft store](assets/microsoft-badge.png)](https://microsoftedge.microsoft.com/addons/detail/media-harvest-twitter-m/mmijhjnobkeodfgoobnlmnpjllmlibkb)

[![Firefox self-signed addon](assets/firefox-badge.png)](https://github.com/EltonChou/TwitterMediaHarvest/releases/latest)

## Support the project

[![Support me on ko-fi](assets/ko-fi-badge.png)](https://ko-fi.com/eltonhy?utm_source=readme&utm_medium=docs&utm_content=support)

## Contributing

See [CONTRIBUTING.md](.github/CONTRIBUTING.md).

## License

- [LICENSE](LICENSE)

## Privacy Policy

- [PRIVACY POLICY](PRIVACY_POLICY.md)

</details>
