# Stand / Sit Reminder — first working version

A responsive, installable Progressive Web App (PWA) for alternating stand-up and sit-down reminders.

## Included in this version

- Defaults to **30 seconds per position**, with a custom interval from 5 to 3,600 seconds.
- Immediately sends a **Stand up** prompt when a session starts, then alternates **Sit down → Stand up** at the selected interval.
- Longer sound alerts with selectable ringtone-style ring, urgent alarm, long chime, or a personal audio file.
- Configurable alert length (4, 8, 10, or 12 seconds; automatically shortened if needed to avoid overlapping the next reminder).
- Personal audio file selection from the device, stored locally in the browser for future sessions.
- Browser/phone notifications with the device's normal notification sound and vibration settings.
- Start, pause, resume, and stop controls.
- Saves interval and alert preferences on each device.
- Shows reminders sent today and session elapsed time.
- Works offline after the app shell has loaded once.
- Requests a Screen Wake Lock where supported while the app is visible and running.

## Important: what “24/7” means in this first version

This is a web app, not a native background service. **Keep the app open for continuous 30-second timing.** Browsers and mobile operating systems can throttle or suspend a page when it is in the background, the browser is closed, or the device sleeps. A screen wake lock can help keep the screen awake while the page is visible; it does not guarantee background execution.

Notifications are sent by the running page through the service worker. This version does not include a push-notification server or native Android/iOS background service, so it cannot promise reminders every 30 seconds while the app is fully closed. The next step for stronger background delivery is a native companion (especially an Android foreground service) and platform-specific notification scheduling; exact 30-second delivery still depends on OS policies.

Settings are stored locally on each device and are **not synced** between devices in this version.

## Run on Windows

1. Extract the ZIP file to a folder.
2. Make sure Python 3 is installed.
3. Double-click `START-WINDOWS.bat`.
4. Your browser should open `http://localhost:8000`. If it does not, open that address manually.
5. In Chrome or Edge, choose the install icon in the address bar or use the browser menu → **Install app**.
6. Allow notifications when asked, then press **Start session**.

The local server window must remain open while using this local version. Close it to stop the server.

## Install on Android

To install on Android, first put this folder on an HTTPS static host (for example, GitHub Pages or Netlify). Open the HTTPS address in Chrome, choose **Install app** or **Add to Home screen**, open the installed app, allow notifications, and start a session. Keep the app open for the most reliable interval timing.

## Install on iPhone / iPad

1. Host the folder at an HTTPS address.
2. Open that address in Safari.
3. Tap **Share → Add to Home Screen**.
4. Open the new Home Screen app, enable notifications when asked, and start a session.

Web Push notifications for Home Screen web apps are supported on iOS/iPadOS 16.4 and later. This project currently uses local page-timer reminders rather than a remote push scheduler, so the same background-timing limitation still applies.

## Publish the folder

Upload the **contents** of this folder to any static HTTPS host. No build step or package installation is required. The `index.html` file must be at the site root. The service worker scope is the folder where the app is hosted.

## Developer notes

- Plain HTML, CSS, and JavaScript; no build system or third-party runtime dependencies.
- The service worker caches the app shell for offline reopening.
- `app.js` stores preferences in `localStorage` under `stand-sit-reminder-v1`.
- Notification permission must be granted by the user. Browsers generally require HTTPS (localhost is treated as a secure development origin).


## Alert sounds (v1.0.1)

The app now provides a longer ringtone-style ring, an urgent alarm pattern, a long chime, and an option to choose an audio file from the device. The selected local audio file is stored in the browser's IndexedDB on that device.

A website cannot open or control the phone's native ringtone picker, read the device's private ringtone library, or set a custom sound for operating-system notifications. The app can play its own sound while the page is active; the sound used by a system notification remains controlled by Android, iOS, Windows, and browser notification settings. Browser background restrictions still apply.
