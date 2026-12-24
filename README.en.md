# GestionA

[Español](README.md)

Installable web app (PWA) to keep track of subscriptions and receipts. It has no server: data is encrypted with a PIN and stored in the browser.

Developed by [x04000](https://ko-fi.com/x04000).

## Screenshots

<img src="docs/screenshots/overview-en.webp" alt="Monthly overview with forecast, budget and upcoming charges" width="100%">

<p>
  <img src="docs/screenshots/subscriptions-en.webp" alt="Subscription list with price and next renewal" width="49%">
  <img src="docs/screenshots/calendar-en.webp" alt="Calendar with the month's charges" width="49%">
</p>

<p>
  <img src="docs/screenshots/dark-en.webp" alt="Overview in dark theme" width="49%">
  <img src="docs/screenshots/mobile-overview-en.webp" alt="Overview on a phone" width="24%">
  <img src="docs/screenshots/mobile-calendar-en.webp" alt="Calendar on a phone" width="24%">
</p>

The data in the screenshots is made up.

## What it does

- Monthly overview with a budget, upcoming charges, a chart and a breakdown by category.
- Charge calendar, with reminders you can export to any calendar (`.ics`).
- Subscriptions with pause, trial period, search and filters.
- Receipts with photo, shop and map.
- Payment methods, with what goes through each one.
- Quick search with <kbd>Ctrl</kbd> + <kbd>K</kbd> and automatic lock.
- 12 languages: Spanish, English, Catalan, Galician, Basque, French, Portuguese, German, Italian, Japanese, Chinese and Russian.

## Moving your data to another device

**Settings > Link** offers four ways. They all work with the encrypted copy. On the new device, use the "Already using GestionA?" section of the first screen.

| Way                                     | Updates on its own                   | Where it works             |
| --------------------------------------- | ------------------------------------ | -------------------------- |
| Dropbox                                 | Yes, always, after signing in once   | Any browser                |
| Google Drive                            | Yes, while Google renews the session | Any browser                |
| Send to another device                  | No, it is a one-off copy             | Any browser                |
| Synced file (iCloud, Dropbox, OneDrive) | Yes                                  | Chrome and Edge on desktop |

<img src="docs/screenshots/link-en.webp" alt="Settings, Link tab, with Dropbox, Google Drive and encrypted copy" width="100%">

### Connecting Dropbox or Google Drive

Each service asks for a free key that identifies the app. There are two ways to provide it:

- **Each person uses their own.** Press **How to do it**, next to the connect button. The guide explains the steps, gives you the address to copy and has the field where you paste the key. Use the same key on your other devices.
- **Whoever publishes the site provides one for everybody.** Set `VITE_DROPBOX_APP_KEY` or `VITE_GOOGLE_CLIENT_ID` (see `.env.example`) and build again. Connecting is then just signing in. A person's own key takes priority over this one.

Both keys are public. The Dropbox **App secret** and the Google client secret are not used and must not be added to the site.

| Service      | Where to create it                                            | Address to authorize                                                      |
| ------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Dropbox      | [Dropbox console](https://www.dropbox.com/developers/apps)    | **Redirect URIs**, with a trailing slash: `http://localhost:5173/`        |
| Google Drive | [Google Cloud](https://console.cloud.google.com/auth/clients) | **JavaScript origins**, without a trailing slash: `http://localhost:5173` |

In Dropbox, the app uses **Scoped access** and **App folder**, with the `account_info.read`, `files.metadata.read`, `files.content.read` and `files.content.write` permissions, and **Allow public clients** turned on. In Google, enable the **Google Drive API**; if the key is for everybody, publish the app to production with the `drive.appdata` scope. Google may ask for a basic verification.

GestionA only sees its own folder in each service. The Dropbox session lasts until you unlink it. The Google one lasts an hour: GestionA renews it when you type your PIN or save a change, and if the browser blocks the Google window you have to press "Resume".

If Google shows `origin_mismatch`, the authorized address does not match the one in the browser (protocol, domain and port).

## Publishing on GitHub Pages

1. In the repository, open **Settings > Pages** and choose **GitHub Actions** as the **Source**.
2. Push to `main`. The workflow in `.github/workflows/pages.yml` builds the site and publishes it on every push; you can also run it by hand from the **Actions** tab.

The address is `https://USER.github.io/REPOSITORY/`. To let anyone connect Dropbox or Google Drive without creating a key, add `VITE_DROPBOX_APP_KEY` and `VITE_GOOGLE_CLIENT_ID` in **Settings > Secrets and variables > Actions > Variables**.

In Dropbox, authorize the full address (`https://USER.github.io/REPOSITORY/`); in Google, only the domain (`https://USER.github.io`).

## Privacy

Data is encrypted with AES-GCM and only leaves the device when you link it. There are two other external requests: icons of known services are requested from Google by domain, and a receipt's map loads images from OpenStreetMap.

## Development

```sh
npm install
npm run dev
npm run lint
npm run build
```

Texts live in `src/i18n/locales`. To add a language, copy `es.json`, translate it and add it to the `languages` list in `src/i18n/core.js`.

## License

GestionA is released under the [MIT license](LICENSE): you can use, modify and distribute it as long as you keep the copyright notice.

The names and logos of the services shown in the app belong to their owners and are not covered by this license.
