# Fork additions

This fork of [Media Harvest](https://github.com/EltonChou/TwitterMediaHarvest)
adds a download watchdog and share-menu URL replacers.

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
- Two hung downloads within 10 minutes make the extension restart itself
  (at most once per 10 minutes); the hung download is retried after the
  restart and open tabs are re-attached.
- **Options → Diagnostics → Download health** shows worker status, downloads
  in progress, a log of recent problems, and a restart button.

Code: `src/libs/watchdog/`, `src/serviceWorker/health/`,
`src/contentScript/lifecycle.ts`, `src/contentScript/utils/resilientDownload.ts`.

## Share-menu URL replacers

Adds "Copy FxTwitter link" / "Copy FixupX link" / … items to the share menu of
every post. **Options → Share links** turns services on and off, adds custom
domains, and can make the native "Copy link" item copy a replacer URL instead
of the x.com one.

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
