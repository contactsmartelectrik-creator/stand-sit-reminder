# Stand / Sit Reminder

A responsive, installable Progressive Web App (PWA) for alternating stand-up and sit-down reminders.

## Version 1.0 source bundle

Download the complete v1.0 project (HTML, CSS, JavaScript, service worker, manifest, icons, Windows launcher, and setup guide):

- [stand-sit-reminder-v1.0.zip](./stand-sit-reminder-v1.0.zip)

Extract the archive to get the `stand-sit-reminder/` project folder.

## Features

- Custom alternating reminder interval (default: 30 seconds; configurable from 5 to 3,600 seconds).
- Immediate **Stand up** prompt, followed by alternating **Sit down** and **Stand up** prompts.
- Sound and browser/phone notifications.
- Start, pause, resume, and stop controls.
- Per-device preference storage and a daily reminder counter.
- Offline app-shell caching after first load.
- Screen Wake Lock request where supported.

## Important runtime limitation

This is a web app, not a native background service. Keep the app open for continuous interval timing. Browsers and mobile operating systems can throttle or suspend pages when backgrounded, closed, or when a device sleeps. This version does not guarantee reminders every 30 seconds while the app is fully closed.

## Run on Windows

1. Download and extract the source bundle.
2. Install Python 3 if it is not already installed.
3. Double-click `START-WINDOWS.bat`.
4. Open `http://localhost:8000` if the browser does not open automatically.
5. Install the app from Chrome or Edge and allow notifications.
6. Press **Start session**.

## Hosting

The project can be hosted on any static HTTPS host. There is no build step or third-party runtime dependency. See the bundled README for Android, iPhone, and hosting instructions.
