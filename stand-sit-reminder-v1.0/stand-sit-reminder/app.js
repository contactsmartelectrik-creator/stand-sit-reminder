'use strict';

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = 'stand-sit-reminder-v1';
const DAY_KEY = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const els = {
  statusText: $('statusText'), timerContext: $('timerContext'), cycleCount: $('cycleCount'),
  timerRing: $('timerRing'), moveSymbol: $('moveSymbol'), moveLabel: $('moveLabel'),
  countdown: $('countdown'), countdownCaption: $('countdownCaption'), upNext: $('upNext'),
  moveDescription: $('moveDescription'), phaseStand: $('phaseStand'), phaseSit: $('phaseSit'),
  start: $('startButton'), pause: $('pauseButton'), stop: $('stopButton'), sessionNote: $('sessionNote'),
  interval: $('intervalInput'), intervalHint: $('intervalHint'), sound: $('soundToggle'),
  notification: $('notificationToggle'), notificationStatus: $('notificationStatus'),
  permission: $('permissionButton'), runtimeMain: $('runtimeMain'), runtimeElapsed: $('runtimeElapsed'),
  wakeStatus: $('wakeStatus'), runtimeCard: document.querySelector('.runtime-card'),
  livePill: document.querySelector('.live-pill'), toast: $('toast'), install: $('installButton'),
  installHelp: $('installHelpButton'), dialog: $('helpDialog'),
};

let state = {
  running: false,
  paused: false,
  nextStage: 'sit',
  nextAt: null,
  remainingMs: null,
  sessionStartedAt: null,
  elapsedBeforePause: 0,
  remindersToday: 0,
  countDate: DAY_KEY(),
  intervalSeconds: 30,
  soundEnabled: true,
  notificationEnabled: true,
  keepAwake: true,
};
let timerTimeout = null;
let displayInterval = null;
let wakeLock = null;
let audioContext = null;
let installPrompt = null;
let toastTimeout = null;
let swRegistration = null;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    state.intervalSeconds = clamp(Number(saved.intervalSeconds) || 30, 5, 3600);
    state.soundEnabled = saved.soundEnabled !== false;
    state.notificationEnabled = saved.notificationEnabled !== false;
    state.keepAwake = saved.keepAwake !== false;
    state.remindersToday = saved.countDate === DAY_KEY() ? Math.max(0, Number(saved.remindersToday) || 0) : 0;
    state.countDate = DAY_KEY();
  } catch (error) {
    console.warn('Could not load saved preferences:', error);
  }
  // A browser restart cannot continue a local JavaScript timer reliably.
  // Restore preferences, but never pretend an interrupted session is still running.
  persist();
}

function persist() {
  const data = {
    intervalSeconds: state.intervalSeconds,
    soundEnabled: state.soundEnabled,
    notificationEnabled: state.notificationEnabled,
    keepAwake: state.keepAwake,
    remindersToday: state.remindersToday,
    countDate: state.countDate,
  };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (error) { console.warn('Settings could not be saved:', error); }
}

function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mm = Math.floor(s / 60).toString().padStart(2, '0');
  const ss = (s % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
}
function formatDuration(ms) {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600).toString().padStart(2, '0');
  const m = Math.floor((total % 3600) / 60).toString().padStart(2, '0');
  const s = (total % 60).toString().padStart(2, '0');
  return `${h}:${m}:${s}`;
}
function sessionElapsedMs() {
  return state.elapsedBeforePause + (state.running && state.sessionStartedAt ? Date.now() - state.sessionStartedAt : 0);
}
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => els.toast.classList.remove('show'), 3200);
}

function updateNotificationStatus() {
  if (!('Notification' in window)) {
    els.notificationStatus.textContent = 'Notifications are not supported in this browser';
    els.permission.hidden = true;
    els.notification.checked = false;
    els.notification.disabled = true;
    state.notificationEnabled = false;
    return;
  }
  els.notification.disabled = false;
  const permission = Notification.permission;
  if (permission === 'granted') {
    els.notificationStatus.textContent = 'Permission granted on this device';
    els.permission.textContent = 'Notifications enabled';
    els.permission.disabled = true;
  } else if (permission === 'denied') {
    els.notificationStatus.textContent = 'Blocked by browser — allow it in site settings';
    els.permission.textContent = 'How to unblock notifications';
    els.permission.disabled = false;
  } else {
    els.notificationStatus.textContent = 'Allow notifications to show alerts';
    els.permission.textContent = 'Enable notifications';
    els.permission.disabled = false;
  }
}

async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    showToast('This browser does not support notifications. Sound alerts can still work.');
    return false;
  }
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') {
    showToast('Notifications are blocked. Open this site’s browser permissions and allow notifications.');
    return false;
  }
  try {
    const result = await Notification.requestPermission();
    updateNotificationStatus();
    if (result === 'granted') {
      showToast('Notifications enabled on this device.');
      return true;
    }
    showToast('Notification permission was not granted. Sound alerts remain available.');
    return false;
  } catch (error) {
    console.warn('Notification permission request failed:', error);
    showToast('Could not request notification permission in this browser.');
    return false;
  }
}

async function sendNotification(stage) {
  if (!state.notificationEnabled || !('Notification' in window) || Notification.permission !== 'granted') return;
  const title = stage === 'stand' ? 'Time to stand up' : 'Time to sit down';
  const options = {
    body: stage === 'stand' ? 'Stand, stretch gently, and move a little.' : 'You can sit down and relax until the next reminder.',
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: `stand-sit-${Date.now()}`,
    renotify: false,
    vibrate: [120, 60, 120],
    data: { url: './' },
  };
  try {
    let registration = swRegistration;
    if (!registration && 'serviceWorker' in navigator) {
      try { registration = await navigator.serviceWorker.ready; } catch (_) { /* no active worker yet */ }
    }
    if (registration && registration.showNotification) {
      await registration.showNotification(title, options);
    } else if (!/iphone|ipad|ipod|android/i.test(navigator.userAgent)) {
      // Desktop fallback. Mobile browsers generally require service-worker notifications.
      new Notification(title, options);
    }
  } catch (error) {
    console.warn('Could not show notification:', error);
  }
}

function unlockAudio() {
  if (!state.soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioContext) audioContext = new AudioCtx();
    if (audioContext.state === 'suspended') audioContext.resume();
  } catch (error) { console.warn('Audio could not be prepared:', error); }
}

function playChime() {
  if (!state.soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioContext) audioContext = new AudioCtx();
    if (audioContext.state === 'suspended') audioContext.resume();
    const now = audioContext.currentTime;
    const notes = [660, 880];
    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + index * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.16, now + index * 0.16 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.16 + 0.19);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now + index * 0.16);
      oscillator.stop(now + index * 0.16 + 0.21);
    });
  } catch (error) {
    console.warn('Audio playback was blocked:', error);
  }
}

function stageDetails(stage) {
  return stage === 'stand'
    ? { label: 'STAND UP', name: 'Stand up', symbol: '↟', description: 'Stand up, stretch gently, and give your body a change of position.', context: 'A little movement break starts now.' }
    : { label: 'SIT DOWN', name: 'Sit down', symbol: '↓', description: 'Sit back down and get comfortable until your next stand reminder.', context: 'Time to take a seated break.' };
}

function fireReminder(stage) {
  const info = stageDetails(stage);
  state.remindersToday += 1;
  if (state.countDate !== DAY_KEY()) {
    state.countDate = DAY_KEY();
    state.remindersToday = 1;
  }
  persist();
  playChime();
  sendNotification(stage);
  els.moveSymbol.textContent = info.symbol;
  els.moveLabel.textContent = info.label;
  els.upNext.textContent = info.name;
  els.moveDescription.textContent = info.description;
  els.timerContext.textContent = info.context;
  els.sessionNote.innerHTML = `<span class="note-spark">✳</span> ${info.name} reminder sent. The next reminder will be ${stage === 'stand' ? 'sit down' : 'stand up'}.`;
  els.cycleCount.textContent = `${state.remindersToday} ${state.remindersToday === 1 ? 'reminder' : 'reminders'} today`;
  showToast(info.name === 'Stand up' ? 'Stand up and stretch gently.' : 'You can sit down now.');
  if (navigator.vibrate) { try { navigator.vibrate([90, 45, 90]); } catch (_) { /* optional vibration */ } }
}

function updateDisplay() {
  const active = state.running && !state.paused;
  if (active && state.nextAt) {
    const leftMs = Math.max(0, state.nextAt - Date.now());
    const leftSeconds = leftMs / 1000;
    els.countdown.textContent = formatClock(leftSeconds);
    const elapsedInCycle = clamp((state.intervalSeconds * 1000 - leftMs) / (state.intervalSeconds * 1000), 0, 1);
    els.timerRing.style.setProperty('--progress', `${elapsedInCycle * 360}deg`);
    els.countdownCaption.textContent = 'until your next reminder';
    const info = stageDetails(state.nextStage);
    els.upNext.textContent = info.name;
    els.moveDescription.textContent = info.description;
    els.moveLabel.textContent = 'UP NEXT';
    els.moveSymbol.textContent = info.symbol;
    els.timerContext.textContent = 'Your reminder rhythm is running';
    els.phaseStand.classList.toggle('active', state.nextStage === 'stand');
    els.phaseSit.classList.toggle('active', state.nextStage === 'sit');
  } else if (state.paused) {
    els.countdown.textContent = formatClock((state.remainingMs || 0) / 1000);
    els.countdownCaption.textContent = 'remaining when you resume';
    els.timerRing.style.setProperty('--progress', `${clamp(1 - (state.remainingMs || 0) / (state.intervalSeconds * 1000), 0, 1) * 360}deg`);
    els.timerContext.textContent = 'Session paused';
  } else {
    els.countdown.textContent = '--:--';
    els.countdownCaption.textContent = 'until your next reminder';
    els.timerRing.style.setProperty('--progress', '0deg');
    els.moveLabel.textContent = 'READY';
    els.moveSymbol.textContent = '↟';
    els.upNext.textContent = 'Stand up';
    els.moveDescription.textContent = 'Your first reminder will appear as soon as you start.';
    els.timerContext.textContent = 'Start a session to begin alternating';
    els.phaseStand.classList.add('active');
    els.phaseSit.classList.remove('active');
  }
  els.statusText.textContent = active ? 'Session running' : state.paused ? 'Session paused' : 'Ready when you are';
  els.livePill.classList.toggle('running', active);
  els.runtimeCard.classList.toggle('running', active);
  els.runtimeMain.textContent = active ? 'Running · alternating reminders' : state.paused ? 'Paused' : 'Not running';
  els.runtimeElapsed.textContent = `Session time: ${formatDuration(sessionElapsedMs())}`;
  els.start.disabled = active;
  els.start.innerHTML = active ? '<span class="button-icon">▶</span> Running' : state.paused ? '<span class="button-icon">▶</span> Resume session' : '<span class="button-icon">▶</span> Start session';
  els.pause.disabled = !active;
  els.pause.innerHTML = state.paused ? '<span class="button-icon">Ⅱ</span> Paused' : '<span class="button-icon">Ⅱ</span> Pause';
  els.stop.disabled = !state.running && !state.paused;
}

function scheduleNextReminder() {
  clearTimeout(timerTimeout);
  if (!state.running || state.paused || !state.nextAt) return;
  const delay = Math.max(0, state.nextAt - Date.now());
  timerTimeout = setTimeout(() => {
    // If the browser throttled the callback, emit one current reminder rather than
    // a burst of stale notifications for every missed interval.
    const stage = state.nextStage;
    state.nextStage = stage === 'stand' ? 'sit' : 'stand';
    fireReminder(stage);
    state.nextAt = Date.now() + state.intervalSeconds * 1000;
    scheduleNextReminder();
    updateDisplay();
  }, delay);
}

async function requestWakeLock() {
  if (!state.keepAwake || !('wakeLock' in navigator) || document.visibilityState !== 'visible') {
    els.wakeStatus.textContent = 'Screen wake: unavailable';
    return;
  }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    els.wakeStatus.textContent = 'Screen wake: on';
    wakeLock.addEventListener('release', () => {
      wakeLock = null;
      els.wakeStatus.textContent = 'Screen wake: off';
    });
  } catch (error) {
    els.wakeStatus.textContent = 'Screen wake: unavailable';
    console.info('Wake lock not granted:', error.message);
  }
}
async function releaseWakeLock() {
  if (wakeLock) {
    try { await wakeLock.release(); } catch (_) { /* already released */ }
    wakeLock = null;
  }
  els.wakeStatus.textContent = 'Screen wake: off';
}

async function startSession() {
  // Unlock audio synchronously inside the user's Start-button gesture, before awaiting permissions.
  unlockAudio();
  state.intervalSeconds = clamp(Number(els.interval.value) || 30, 5, 3600);
  els.interval.value = state.intervalSeconds;
  persist();
  if (state.notificationEnabled && 'Notification' in window && Notification.permission === 'default') {
    await requestNotificationPermission();
  }
  if (audioContext && audioContext.state === 'suspended') {
    try { await audioContext.resume(); } catch (_) { /* sound may remain unavailable */ }
  }
  state.running = true;
  state.paused = false;
  state.nextStage = 'sit';
  state.sessionStartedAt = Date.now();
  state.elapsedBeforePause = 0;
  state.nextAt = Date.now() + state.intervalSeconds * 1000;
  // Start with a stand-up prompt immediately, then alternate at the selected interval.
  fireReminder('stand');
  requestWakeLock();
  scheduleNextReminder();
  clearInterval(displayInterval);
  displayInterval = setInterval(updateDisplay, 250);
  updateDisplay();
  showToast('Your session has started. First: stand up.');
}

function pauseSession() {
  if (!state.running || state.paused) return;
  state.remainingMs = Math.max(0, state.nextAt - Date.now());
  state.elapsedBeforePause = sessionElapsedMs();
  state.sessionStartedAt = null;
  state.paused = true;
  clearTimeout(timerTimeout);
  clearInterval(displayInterval);
  releaseWakeLock();
  updateDisplay();
}

function resumeSession() {
  if (!state.paused) return;
  state.paused = false;
  state.running = true;
  state.sessionStartedAt = Date.now();
  state.nextAt = Date.now() + Math.max(0, state.remainingMs || 0);
  state.remainingMs = null;
  requestWakeLock();
  scheduleNextReminder();
  displayInterval = setInterval(updateDisplay, 250);
  updateDisplay();
}

function stopSession() {
  clearTimeout(timerTimeout);
  clearInterval(displayInterval);
  state.running = false;
  state.paused = false;
  state.nextAt = null;
  state.remainingMs = null;
  state.nextStage = 'sit';
  state.sessionStartedAt = null;
  state.elapsedBeforePause = 0;
  releaseWakeLock();
  els.sessionNote.innerHTML = '<span class="note-spark">✳</span> Your first prompt is “Stand up”. After that, the reminders alternate.';
  updateDisplay();
}

function updateInterval() {
  const raw = Number(els.interval.value);
  if (!Number.isFinite(raw) || raw < 5 || raw > 3600) {
    els.intervalHint.textContent = 'Enter a whole number from 5 to 3,600 seconds.';
    els.intervalHint.style.color = 'var(--danger)';
    return;
  }
  const seconds = Math.round(raw);
  state.intervalSeconds = seconds;
  els.interval.value = seconds;
  els.intervalHint.textContent = 'Choose 5–3,600 seconds. Changes apply to the next countdown.';
  els.intervalHint.style.color = '';
  document.querySelectorAll('.preset').forEach((button) => button.classList.toggle('selected', Number(button.dataset.seconds) === seconds));
  persist();
  if (state.running && !state.paused) {
    state.nextAt = Date.now() + seconds * 1000;
    scheduleNextReminder();
    updateDisplay();
  } else if (state.paused) {
    state.remainingMs = seconds * 1000;
    updateDisplay();
  }
}

async function handleInstall() {
  if (installPrompt) {
    installPrompt.prompt();
    try { await installPrompt.userChoice; } catch (_) { /* user dismissed */ }
    installPrompt = null;
    els.install.hidden = true;
  } else {
    showInstallInstructions();
  }
}
function showInstallInstructions() {
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isAndroid = /android/i.test(navigator.userAgent);
  if (isIOS) {
    showToast('In Safari: tap Share, then “Add to Home Screen”. Open the new Home Screen icon to enable notifications.');
  } else if (isAndroid) {
    showToast('In Chrome: open the ⋮ menu and choose “Install app” or “Add to Home screen”.');
  } else {
    showToast('In Chrome or Edge: use the install icon in the address bar, or the browser menu → Install app.');
  }
}

function initServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').then((registration) => {
    swRegistration = registration;
  }).catch((error) => console.warn('Service worker registration failed:', error));
}

function init() {
  loadState();
  els.interval.value = state.intervalSeconds;
  els.sound.checked = state.soundEnabled;
  els.notification.checked = state.notificationEnabled;
  document.querySelectorAll('.preset').forEach((button) => button.classList.toggle('selected', Number(button.dataset.seconds) === state.intervalSeconds));
  els.cycleCount.textContent = `${state.remindersToday} ${state.remindersToday === 1 ? 'reminder' : 'reminders'} today`;
  updateNotificationStatus();
  updateDisplay();
  initServiceWorker();

  els.start.addEventListener('click', () => state.paused ? resumeSession() : startSession());
  els.pause.addEventListener('click', pauseSession);
  els.stop.addEventListener('click', stopSession);
  els.interval.addEventListener('change', updateInterval);
  els.interval.addEventListener('keydown', (event) => { if (event.key === 'Enter') { updateInterval(); els.interval.blur(); } });
  document.querySelectorAll('.preset').forEach((button) => button.addEventListener('click', () => { els.interval.value = button.dataset.seconds; updateInterval(); }));
  els.sound.addEventListener('change', () => { state.soundEnabled = els.sound.checked; persist(); });
  els.notification.addEventListener('change', async () => {
    state.notificationEnabled = els.notification.checked;
    persist();
    if (state.notificationEnabled) await requestNotificationPermission();
    updateNotificationStatus();
  });
  els.permission.addEventListener('click', async () => {
    if (Notification.permission === 'denied') {
      showToast('In your browser site settings, change Notifications to Allow, then reload this app.');
    } else {
      await requestNotificationPermission();
    }
    updateNotificationStatus();
  });
  els.install.addEventListener('click', handleInstall);
  els.installHelp.addEventListener('click', handleInstall);
  $('helpButton').addEventListener('click', () => els.dialog.showModal());
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    els.install.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    els.install.hidden = true;
    showToast('Stand / Sit is installed on this device.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.running && !state.paused) {
      requestWakeLock();
      if (state.nextAt && Date.now() >= state.nextAt) {
        // A delayed browser callback: send one reminder, then restart the cadence.
        const stage = state.nextStage;
        state.nextStage = stage === 'stand' ? 'sit' : 'stand';
        fireReminder(stage);
        state.nextAt = Date.now() + state.intervalSeconds * 1000;
        scheduleNextReminder();
      }
      updateDisplay();
    }
  });
  window.addEventListener('pagehide', () => { if (wakeLock) releaseWakeLock(); });
}

init();
