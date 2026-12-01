# Stand / Sit Reminder

This repository is the GitHub home for the Stand / Sit Reminder project.

## Project status

- Repository initialized on `main`.
- The first working app package is available in the accompanying ChatGPT conversation as `stand-sit-reminder-v1.0.zip`.
- The source files have **not yet been committed to this repository**. The README-only commit is an initialization, not a complete source-code upload.

## Version 1.0 overview

The app is a responsive, installable Progressive Web App (PWA) for alternating stand-up and sit-down reminders. It includes a configurable interval (5–3,600 seconds; default 30), sound and browser notifications, start/pause/resume/stop controls, a daily reminder counter, local settings storage, offline app-shell caching, and a Screen Wake Lock request where supported.

## Runtime limitation

This is a web app, not a native background service. Keep the app open for continuous interval timing. Browsers and mobile operating systems can throttle or suspend pages when backgrounded, closed, or when a device sleeps. This version does not guarantee reminders every 30 seconds while fully closed.

## Planned repository structure

The full source package should be committed here with its HTML, CSS, JavaScript, service worker, web manifest, icon assets, Windows launcher, and installation instructions.
