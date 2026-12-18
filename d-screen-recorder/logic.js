"use strict";
/*
 * D Screen Recorder — honest fallback logic (redispatch package).
 *
 * Pure, dependency-free module. No DOM, no capture, no storage: given a
 * plain description of the environment (what the browser offers) and of
 * any capture failure, it answers two questions honestly:
 *   1. Can this page record here at all?
 *   2. If not (or if capture failed), what should the user be told, and
 *      what are the exact steps for the device's OWN built-in recorder?
 *
 * The rule this module exists to protect: NEVER fake a recording. When
 * capture is unavailable or fails, the UI shows the fallback panel and
 * the recordings list stays exactly as it was — no placeholder entry,
 * no simulated progress, no "saved" message.
 *
 * Transplant note: the Space build (slug d-screen-recorder) already has
 * an unsupported panel and honest error messages. The builder request in
 * BUILDER-REQUEST.md wires THIS module's classification + step lists into
 * that panel and shows it on capture failure as well as on unsupported,
 * which the shipped Space does not yet do.
 */

/* Platform is only used to pick which built-in-recorder steps to show.
   Detection is by user-agent sniffing for display purposes only — it
   never gates a feature; capability is decided by the API checks. */
function platformOf(userAgent) {
  var ua = String(userAgent || "");
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  return "desktop";
}

/*
 * classifySupport(env) where env = {
 *   hasMediaDevices: bool,        // !!navigator.mediaDevices
 *   hasGetDisplayMedia: bool,     // typeof getDisplayMedia === 'function'
 *   hasMediaRecorder: bool,       // typeof window.MediaRecorder !== 'undefined'
 *   userAgent: string
 * }
 * -> { supported, platform, reason }
 * reason is null when supported, otherwise a plain-language cause key:
 * 'no-capture-api' | 'no-recorder'
 */
function classifySupport(env) {
  var platform = platformOf(env && env.userAgent);
  if (!env || !env.hasMediaDevices || !env.hasGetDisplayMedia) {
    return { supported: false, platform: platform, reason: "no-capture-api" };
  }
  if (!env.hasMediaRecorder) {
    return { supported: false, platform: platform, reason: "no-recorder" };
  }
  return { supported: true, platform: platform, reason: null };
}

/*
 * shouldShowFallback(outcome) — the fallback panel is shown when:
 *   - the environment is unsupported (classifySupport says so), OR
 *   - a capture attempt ended without a recording: the user cancelled
 *     the picker / denied permission ('NotAllowedError'), the browser
 *     could not start capture (any other error), the recorder could not
 *     be created or start() threw, or the finished recording was empty.
 * It is NOT shown after a successful recording.
 * outcome = { kind: 'unsupported'|'cancelled'|'capture-error'|'recorder-error'|'empty'|'success' }
 */
function shouldShowFallback(outcome) {
  if (!outcome) return false;
  return outcome.kind !== "success";
}

/* The headline shown at the top of the fallback panel, per outcome.
   Every variant states plainly that nothing was recorded by this app. */
function fallbackHeadline(outcome) {
  var kind = outcome && outcome.kind;
  if (kind === "cancelled") {
    return "Nothing was recorded — the screen picker was closed or permission was denied. You can try again here, or use your device's built-in screen recorder:";
  }
  if (kind === "capture-error" || kind === "recorder-error" || kind === "empty") {
    return "Screen recording didn't work in this browser, so nothing was recorded or saved by this app. Your device's built-in screen recorder will still work:";
  }
  return "Screen recording isn't available in this browser, so this app can't record here — nothing has been recorded, uploaded or stored. Your device's built-in screen recorder will still work:";
}

/*
 * Built-in recorder steps per platform. These describe the device's own
 * recorder (outside this app): the recording is made by the phone/OS and
 * saved to the user's own gallery/photos — this app never sees it, and
 * the copy must say so.
 */
function builtinSteps(platform) {
  if (platform === "android") {
    return [
      "Swipe down from the very top of the screen twice to open Quick Settings in full.",
      "Find the “Screen record” tile. If it isn't there, tap the pencil / edit icon and drag “Screen record” into your tiles.",
      "Tap “Screen record”, choose whether to record sound, then tap Start.",
      "Do what you wanted to capture, then swipe down and tap the recorder notification (or the tile again) to stop.",
      "The video saves to your phone's gallery/photos app — it is made by your phone, not by this app, and nothing is uploaded by either."
    ];
  }
  if (platform === "ios") {
    return [
      "Open Settings → Control Centre and make sure “Screen Recording” is added to your controls.",
      "Swipe down (or up, on older models) to open Control Centre and tap the record circle.",
      "After the 3-second countdown, do what you wanted to capture, then tap the red status bar / record button to stop.",
      "The video saves to your Photos app — it is made by your phone, not by this app, and nothing is uploaded by either."
    ];
  }
  return [
    "Try a recent desktop Chrome, Edge or Firefox: open this page there and tap record — you'll be asked to pick a screen, window or tab.",
    "On Windows, the built-in Xbox Game Bar (Win + G, then the record button) can record an app window.",
    "On macOS, press Shift + Command + 5 for the built-in screen recording controls.",
    "Recordings made by those tools are saved by your computer, not by this app, and nothing is uploaded by this app."
  ];
}

/*
 * outcomeOfError(err) — classify a getDisplayMedia / recorder failure into
 * an outcome kind understood by shouldShowFallback()/fallbackHeadline().
 * The user closing the picker or denying permission ('NotAllowedError',
 * and 'AbortError' from a dismissed picker) is 'cancelled'; a missing
 * capture device/source is 'capture-error'; anything else from capture is
 * 'capture-error' too — the distinction that matters to the user is only
 * "you stopped it" vs "it didn't work", and neither may add a recording.
 */
function outcomeOfError(err) {
  var name = err && err.name;
  if (name === "NotAllowedError" || name === "AbortError") return { kind: "cancelled" };
  return { kind: "capture-error" };
}

/*
 * preflightChecklist(platform) — Group G extra: honest, practical checks to
 * run BEFORE recording, shown alongside the recorder (not the fallback).
 * These are advice only: the app cannot check battery, storage or DND
 * state from a web page, and the copy must never claim it did.
 */
function preflightChecklist(platform) {
  var common = [
    "Turn on Do Not Disturb — a call or notification mid-recording pops up on screen and into the video.",
    "Plug in or check your battery — screen recording drains it fast, and a flat battery loses the take.",
    "Check you have free storage space — a long recording can be hundreds of megabytes, and running out mid-record loses it."
  ];
  if (platform === "android") {
    return common.concat([
      "Close apps you don't want seen — the recorder captures whatever appears on screen, including notification previews."
    ]);
  }
  if (platform === "ios") {
    return common.concat([
      "Remember iPhone screen recording from a web page isn't available — use the built-in recorder steps below instead."
    ]);
  }
  return common.concat([
    "Pick the right share target when asked: a single window is safer than the whole screen if other windows hold private information."
  ]);
}

var api = {
  platformOf: platformOf,
  classifySupport: classifySupport,
  shouldShowFallback: shouldShowFallback,
  fallbackHeadline: fallbackHeadline,
  builtinSteps: builtinSteps,
  outcomeOfError: outcomeOfError,
  preflightChecklist: preflightChecklist
};
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (typeof window !== "undefined") window.DScreenFallback = api;

/* --- Recording-list helpers (a list entry may ONLY be created from a real, non-empty blob) --- */
function makeRecordingEntry(blob, now) {
  if (!blob || !blob.size) return null; /* empty recording -> NO entry, ever */
  return { size: blob.size, type: blob.type || "video/webm", createdAt: now || Date.now() };
}
function formatBytes(n) { n = Number(n) || 0; if (n < 1024) return n + " B"; if (n < 1048576) return (n / 1024).toFixed(1) + " KB"; return (n / 1048576).toFixed(1) + " MB"; }
function formatDuration(sec) { sec = Math.max(0, Math.floor(Number(sec) || 0)); var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; if (h > 0) return h + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0"); return m + ":" + String(s).padStart(2, "0"); }
/* File extension that matches the recorder's real output type — a Safari
   recording is MP4, a Chrome/Firefox one is WebM; never label one as the other. */
function extensionForType(mime) { var t = String(mime || "").toLowerCase(); if (t.indexOf("mp4") !== -1) return "mp4"; if (t.indexOf("matroska") !== -1 || t.indexOf("mkv") !== -1) return "mkv"; return "webm"; }
function downloadName(entry, index) { return "d-screen-recording-" + (Number(index) + 1) + "." + extensionForType(entry && entry.type); }
/*
 * qualityConstraints(preset, fps) — capture hints passed to getDisplayMedia.
 * These are IDEALS, not guarantees: the browser and the surface the user
 * picks decide the real resolution/frame rate. 'native' asks for no cap.
 */
function qualityConstraints(preset, fps) {
  var caps = { "1080": 1080, "720": 720, "480": 480 };
  var video = {};
  if (caps[preset]) { video.height = { ideal: caps[preset] }; video.width = { ideal: Math.round(caps[preset] * 16 / 9) }; }
  var f = Number(fps);
  if (f === 30 || f === 60) video.frameRate = { ideal: f };
  return video;
}
api.makeRecordingEntry = makeRecordingEntry; api.formatBytes = formatBytes; api.formatDuration = formatDuration;
api.extensionForType = extensionForType; api.downloadName = downloadName; api.qualityConstraints = qualityConstraints;
if (typeof module !== "undefined" && module.exports) module.exports = api;
