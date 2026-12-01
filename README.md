# Stand / Sit Reminder

A small installable Progressive Web App (PWA) that alternates stand-up and sit-down reminders.

## Run locally

Open this repository with a local static web server. For example, with Python 3:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

This is a static site. Publish the repository root to any HTTPS static host, or enable GitHub Pages from the `main` branch and `/(root)`.

## Features

- Starts with an immediate **Stand up** prompt, then alternates **Sit down** and **Stand up**.
- Custom interval from 5 to 3,600 seconds (30 seconds by default).
- Sound chime and browser / phone notifications.
- Start, pause, resume, and stop controls.
- Saves interval, alert preferences, and daily reminder count on the current device.
- Service worker caches the app shell for offline reopening.

## Runtime note

This is a web app, not a native background service. Keep the app open for dependable timer operation. Browsers may throttle background pages, and no web app can run while the device is asleep or powered off. This version does not guarantee reminders every 30 seconds while fully closed.

## Files

- `index.html` — application UI, styles, and reminder logic
- `sw.js` — offline app shell and notification click handling
- `manifest.webmanifest` — install metadata
- `icons/icon.svg` — app icon
