/* ChronoX – Digital Clock | Vanilla JavaScript */
"use strict";

const $ = (id) => document.getElementById(id);
const pad = (n, len = 2) => String(n).padStart(len, "0");

/* ---------- Storage (safe wrappers) ---------- */
const store = {
  get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } }
};

/* ---------- Notifications (modal + beep) ---------- */
let audioCtx = null;

/** Plays a short series of beeps using the Web Audio API (no audio files needed). */
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.3, 0.6].forEach((delay) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.15;
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + delay);
      osc.stop(audioCtx.currentTime + delay + 0.18);
    });
  } catch { /* audio not available */ }
}

/** Shows the notification dialog with a title and message. */
function notify(title, text) {
  $("modalTitle").textContent = title;
  $("modalText").textContent = text;
  $("overlay").hidden = false;
  $("modalClose").focus();
  beep();
}
$("modalClose").addEventListener("click", () => { $("overlay").hidden = true; });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("overlay").hidden = true; });

/* ---------- Theme ---------- */
const themeBtn = $("themeToggle");

/** Applies a theme and updates the button label. */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeBtn.textContent = theme === "dark" ? "☾ Dark" : "☀ Light";
}
applyTheme(store.get("chronox-theme", "dark"));
themeBtn.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  store.set("chronox-theme", next);
});

/* ---------- Main clock ---------- */
let use24Hour = store.get("chronox-24h", "false") === "true";
const formatBtn = $("formatToggle");

function updateFormatButton() {
  formatBtn.textContent = use24Hour ? "24H" : "12H";
  formatBtn.setAttribute("aria-pressed", String(use24Hour));
}
formatBtn.addEventListener("click", () => {
  use24Hour = !use24Hour;
  store.set("chronox-24h", use24Hour);
  updateFormatButton();
  renderClock();
  renderWorldClock();
});

/** Returns a greeting based on the local hour. */
function getGreeting(hour) {
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

/** Updates the main clock, date, greeting, and time zone info. */
function renderClock() {
  const now = new Date();
  const hour = now.getHours();
  const displayHour = use24Hour ? hour : (hour % 12 || 12);

  $("hours").textContent = pad(displayHour);
  $("minutes").textContent = pad(now.getMinutes());
  $("seconds").textContent = pad(now.getSeconds());
  $("meridiem").hidden = use24Hour;
  $("meridiem").textContent = hour < 12 ? "AM" : "PM";

  $("weekday").textContent = now.toLocaleDateString(undefined, { weekday: "long" });
  $("date").textContent = now.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  $("greeting").textContent = getGreeting(hour);

  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zoneName = new Intl.DateTimeFormat(undefined, { timeZoneName: "long" })
    .formatToParts(now).find((p) => p.type === "timeZoneName")?.value;
  $("timezone").textContent = `${zone}${zoneName ? " · " + zoneName : ""}`;
}

/* ---------- World clock ---------- */
const CITIES = [
  { name: "India", zone: "Asia/Kolkata" },
  { name: "London", zone: "Europe/London" },
  { name: "New York", zone: "America/New_York" },
  { name: "Tokyo", zone: "Asia/Tokyo" },
  { name: "Dubai", zone: "Asia/Dubai" }
];
const worldEl = $("world");
CITIES.forEach((city) => {
  const card = document.createElement("article");
  card.className = "city";
  card.innerHTML = `<div class="city-name"></div><div class="city-time"></div><div class="city-date"></div>`;
  card.firstChild.textContent = city.name;
  city.el = card;
  worldEl.appendChild(card);
});

/** Updates each city using Intl.DateTimeFormat (handles daylight saving automatically). */
function renderWorldClock() {
  const now = new Date();
  CITIES.forEach((city) => {
    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone: city.zone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: !use24Hour
    }).format(now);
    const date = new Intl.DateTimeFormat("en-GB", {
      timeZone: city.zone, weekday: "short", day: "numeric", month: "short", year: "numeric"
    }).format(now);
    city.el.children[1].textContent = use24Hour ? time : time.toUpperCase();
    city.el.children[2].textContent = date;
  });
}

/* ---------- Stopwatch (timestamp based, no drift) ---------- */
const sw = { running: false, startedAt: 0, elapsed: 0, frame: null };

function formatStopwatch(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor(ms / 60000) % 60;
  const s = Math.floor(ms / 1000) % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(Math.floor(ms % 1000), 3)}`;
}
function swLoop() {
  $("swDisplay").textContent = formatStopwatch(sw.elapsed + performance.now() - sw.startedAt);
  sw.frame = requestAnimationFrame(swLoop);
}
$("swStart").addEventListener("click", () => {
  if (sw.running) return;
  sw.running = true;
  sw.startedAt = performance.now();
  $("swStart").disabled = true;
  $("swPause").disabled = false;
  swLoop();
});
$("swPause").addEventListener("click", () => {
  if (!sw.running) return;
  cancelAnimationFrame(sw.frame);
  sw.elapsed += performance.now() - sw.startedAt;
  sw.running = false;
  $("swDisplay").textContent = formatStopwatch(sw.elapsed);
  $("swStart").disabled = false;
  $("swPause").disabled = true;
});
$("swReset").addEventListener("click", () => {
  cancelAnimationFrame(sw.frame);
  Object.assign(sw, { running: false, startedAt: 0, elapsed: 0 });
  $("swDisplay").textContent = formatStopwatch(0);
  $("swStart").disabled = false;
  $("swPause").disabled = true;
});

/* ---------- Countdown timer (end timestamp based) ---------- */
const tm = { running: false, endAt: 0, remaining: 0, id: null };
const tmInputs = [$("tmH"), $("tmM"), $("tmS")];

function formatTimer(totalSeconds) {
  return `${pad(Math.floor(totalSeconds / 3600))}:${pad(Math.floor(totalSeconds / 60) % 60)}:${pad(totalSeconds % 60)}`;
}
function setTimerMessage(text, ok = false) {
  $("tmMsg").textContent = text;
  $("tmMsg").classList.toggle("ok", ok);
}
function setTimerInputsDisabled(disabled) { tmInputs.forEach((i) => { i.disabled = disabled; }); }

/** Reads and validates the inputs. Returns total seconds, or null if invalid. */
function readTimerInput() {
  const values = tmInputs.map((i) => i.value.trim());
  if (values.some((v) => v === "" || !/^\d+$/.test(v))) {
    setTimerMessage("Enter whole numbers in all three fields.");
    return null;
  }
  const [h, m, s] = values.map(Number);
  if (h > 99 || m > 59 || s > 59) {
    setTimerMessage("Use hours 0–99, minutes 0–59 and seconds 0–59.");
    return null;
  }
  const total = h * 3600 + m * 60 + s;
  if (total === 0) { setTimerMessage("Set a time greater than zero."); return null; }
  return total;
}
function timerTick() {
  const left = Math.max(0, Math.ceil((tm.endAt - Date.now()) / 1000));
  $("tmDisplay").textContent = formatTimer(left);
  if (left === 0) {
    clearInterval(tm.id);
    tm.running = false;
    tm.remaining = 0;
    setTimerInputsDisabled(false);
    $("tmStart").disabled = false;
    $("tmPause").disabled = true;
    setTimerMessage("Timer finished.", true);
    notify("Time's up", "Your countdown timer has finished.");
  }
}
$("tmStart").addEventListener("click", () => {
  if (tm.running) return;
  setTimerMessage("");
  let seconds = tm.remaining; // resume after pause
  if (!seconds) { seconds = readTimerInput(); if (seconds === null) return; }
  tm.remaining = seconds;
  tm.endAt = Date.now() + seconds * 1000;
  tm.running = true;
  setTimerInputsDisabled(true);
  $("tmStart").disabled = true;
  $("tmPause").disabled = false;
  timerTick();
  tm.id = setInterval(timerTick, 200);
});
$("tmPause").addEventListener("click", () => {
  if (!tm.running) return;
  clearInterval(tm.id);
  tm.remaining = Math.max(0, Math.ceil((tm.endAt - Date.now()) / 1000));
  tm.running = false;
  $("tmStart").disabled = false;
  $("tmPause").disabled = true;
  setTimerMessage("Paused. Press Start to resume.", true);
});
$("tmReset").addEventListener("click", () => {
  clearInterval(tm.id);
  Object.assign(tm, { running: false, remaining: 0, endAt: 0 });
  $("tmDisplay").textContent = "00:00:00";
  setTimerInputsDisabled(false);
  $("tmStart").disabled = false;
  $("tmPause").disabled = true;
  setTimerMessage("");
});

/* ---------- Alarm ---------- */
let activeAlarm = null; // "HH:MM" or null

function formatAlarm(value) {
  const [h, m] = value.split(":").map(Number);
  if (use24Hour) return value;
  return `${pad(h % 12 || 12)}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
}
function renderAlarm() {
  $("alDisplay").textContent = activeAlarm ? `Alarm at ${formatAlarm(activeAlarm)}` : "No alarm set";
  $("alCancel").disabled = !activeAlarm;
}
function setAlarmMessage(text, ok = false) {
  $("alMsg").textContent = text;
  $("alMsg").classList.toggle("ok", ok);
}
$("alSet").addEventListener("click", () => {
  const value = $("alTime").value;
  if (!value) { setAlarmMessage("Choose an alarm time first."); return; }
  if (activeAlarm) {
    setAlarmMessage(activeAlarm === value
      ? "This alarm is already set."
      : "An alarm is already active. Cancel it before setting a new one.");
    return;
  }
  activeAlarm = value;
  setAlarmMessage("Alarm set. Keep this page open.", true);
  renderAlarm();
});
$("alCancel").addEventListener("click", () => {
  activeAlarm = null;
  setAlarmMessage("Alarm cancelled.", true);
  renderAlarm();
});

/** Called every second: fires the alarm when the current HH:MM matches. */
function checkAlarm() {
  if (!activeAlarm) return;
  const now = new Date();
  if (`${pad(now.getHours())}:${pad(now.getMinutes())}` !== activeAlarm) return;
  const time = formatAlarm(activeAlarm);
  activeAlarm = null; // fire once
  renderAlarm();
  setAlarmMessage("");
  notify("Alarm", `It's ${time}. Your alarm is ringing.`);
}

/* ---------- Main loop: re-syncs to each real second boundary ---------- */
function tick() {
  renderClock();
  renderWorldClock();
  checkAlarm();
  setTimeout(tick, 1000 - (Date.now() % 1000));
}

document.addEventListener("visibilitychange", () => {
  $("status").classList.toggle("paused", document.hidden);
  if (!document.hidden) { renderClock(); renderWorldClock(); }
});

updateFormatButton();
renderAlarm();
tick();
