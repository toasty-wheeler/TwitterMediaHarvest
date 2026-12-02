# Fork additions

This fork of [Media Harvest](https://github.com/EltonChou/TwitterMediaHarvest)
adds a download watchdog, share-menu URL replacers, a regional age-check
bypass, and removes telemetry.

![Share menu with the added "Copy vxTwitter link" item and the download button](docs/fork/share-menu.png)

## Install

Download `media-harvest-fork-chrome-*.zip` (or the Edge one) from the
[releases](../../releases), unzip it, open `chrome://extensions` (or
`edge://extensions`), turn on **Developer mode** and choose **Load unpacked**
on the unzipped folder. Remove the store version of Media Harvest first so
the two don't both add buttons.

## Download watchdog

Downloads used to hang with the button spinning forever, and the only fix was
reloading the X tab. Causes found and handled:

| Cause                                                                                                                                            | Before                                           | Now                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Tweet not in the response cache → worker asks the page for an X transaction id, but nothing in the page answers (`injectTxId.ts` is not bundled) | waited forever                                   | page gives up after 3s, worker after 4s; the request goes out without the id                              |
| Worker throws while handling a message                                                                                                           | no reply, sender waits forever                   | router always replies with the error                                                                      |
| Worker asleep or recycled mid-request (`Receiving end does not exist`, `message port closed`)                                                    | unhandled rejection, button stuck                | retried twice with back-off                                                                               |
| Extension reloaded/updated (`Extension context invalidated`)                                                                                     | orphaned script, dead buttons until page refresh | worker injects a fresh content script into open X tabs; it takes the page over and the orphan steps aside |
| Anything else that hangs                                                                                                                         | stuck                                            | 60s task deadline with a diagnosis of the stage it hung in ("Stuck fetching tweet data from X for 60s")   |

Recovery:

- A button stuck on "downloading" for more than 20s can be clicked again.
- Failures show a toast with the diagnosis and **Retry** / **Restart Media Harvest**.
  Warnings stay until dismissed with × and use your X accent colour.
- Two hung downloads within 10 minutes make the extension restart itself
  (at most once per 10 minutes); the hung download is retried after the
  restart and open tabs are re-attached.
- **Options → Diagnostics → Download health** shows worker status, downloads
  in progress, a log of recent problems, and a restart button.

Code: `src/libs/watchdog/`, `src/serviceWorker/health/`,
`src/contentScript/lifecycle.ts`, `src/contentScript/utils/resilientDownload.ts`.

## Share-menu URL replacers

Adds "Copy FxTwitter link" / "Copy FixupX link" / … items to the share menu of
every post. Copying works like X's own "Copy link": the link goes to the
clipboard and the menu closes. **Options → Share links** can:

- turn services on and off, and add custom domains;
- make the native "Copy link" item copy a replacer URL instead of the x.com one;
- hide X's own items (Copy link, Share via…, Bookmark…) so only the service
  links remain.

![Share links options](docs/fork/share-options.png)

Built-in services: FxTwitter, FixupX, vxTwitter (on by default), FixVX,
FxTwitter direct-media / gallery / text-only, Twittpr, XCancel, Nitter,
twitter.com.

Code: `src/contentScript/shareMenu/`, `src/pages/components/ShareMenuOptions.tsx`.

## Auto-reveal sensitive media

The "Auto-Reveal NSFW" toggle is renamed **Auto-reveal sensitive media** and
now also lifts the age check X shows in countries that require age
verification (for example when a VPN connects there). While it is on, the
service worker registers a page-world script that turns off X's
`rweb_age_assurance_flow_enabled` feature switch before X reads it — the same
approach as [InsensitiveX](https://addons.mozilla.org/firefox/addon/insensitivex/)
(The Unlicense). Open X tabs need a reload after toggling.

Code: `src/injections/ageAssurance*.ts`, `src/serviceWorker/ageAssurance.ts`.

## Telemetry removed

The upstream usage-statistics backend (AWS client registration and sync),
Sentry error reporting and Sentry metrics are cut out, along with their
dependencies, env file and CSP hosts. The extension makes no network
requests except to X. Download counts shown in the options are still kept
locally.

## Build

```sh
corepack yarn install
corepack yarn build:chrome:all:dev   # output: build/chrome (load unpacked)
```

New permission: `scripting` (to re-attach open tabs after a reload).
