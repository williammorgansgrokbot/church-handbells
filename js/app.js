import { BELL_BY_ID } from "./bells.js";
import { SONGS, songById, ringerPairs } from "./songs.js";
import { BellChoir } from "./audio.js";
import { renderScore } from "./notation.js";
import { Highway } from "./highway.js";

const choir = new BellChoir();
const $ = (id) => document.getElementById(id);

const state = {
  song: SONGS[0],
  mode: "listen",
  myBells: [],
  tempoScale: 1,
  countIn: true,
  loopOn: false,
  loopStart: 1,
  loopEnd: 4,
  loopArm: "start",
  playing: false,
  origin: 0,
  pauseBeat: 0,
  entryBeat: 0,
  nextIndex: 0,
  streak: 0,
};

let score = null;
let staffSpace = 0;
let raf = 0;
let userScroll = false;
let scrollTimer = 0;

const highway = new Highway($("highway"));
const WORDS = {
  lovely: "Lovely",
  good: "Good",
  early: "A little early",
  late: "A little late",
  steady: "Nice and steady",
};

function bps() {
  return (state.song.tempo * state.tempoScale) / 60;
}

function measureStart(measure) {
  return (measure - 1) * state.song.beatsPerMeasure;
}

function loopEndBeat() {
  return state.loopEnd * state.song.beatsPerMeasure;
}

function entryBeat() {
  return state.loopOn ? measureStart(state.loopStart) : 0;
}

function currentBeat() {
  if (!state.playing || !choir.ctx) return state.pauseBeat;
  return (choir.ctx.currentTime - state.origin) * bps();
}

function mineForSong() {
  return state.myBells.filter((p) => state.song.pitches.includes(p)).slice(0, 2);
}

function isRequired(note) {
  if (note.rest) return false;
  if (state.mode === "listen") return false;
  if (state.mode === "mine") {
    const mine = mineForSong();
    if (mine.length === 0) return false;
    return mine.includes(note.p);
  }
  return true;
}

function resetRuntime(from, to) {
  for (const note of state.song.notes) {
    if (note.start < from - 1e-3 || note.start >= to) continue;
    note.judged = null;
    note.skipAuto = false;
    note.visualHit = false;
    note.autoPlayed = false;
  }
}

function firstIndexAt(beat) {
  const notes = state.song.notes;
  for (let i = 0; i < notes.length; i++) {
    if (notes[i].start >= beat - 0.03) return i;
  }
  return notes.length;
}

function ringSeconds(note) {
  let end = Math.max(0.3, note.d / bps());
  for (let i = note.i + 1; i < state.song.notes.length; i++) {
    const next = state.song.notes[i];
    if (next.rest || next.p !== note.p) continue;
    if (state.loopOn && next.start >= loopEndBeat()) break;
    const gap = (next.start - note.start) / bps();
    end = Math.min(end, Math.max(0.12, gap - 0.04));
    break;
  }
  return end;
}

function scheduleClicks(entry, fromBeat) {
  for (let i = 0; i < 4; i++) {
    const beat = entry - 4 + i;
    if (beat < fromBeat - 0.05) continue;
    choir.click(state.origin + beat / bps(), i === 0);
  }
}

function schedule() {
  const ctx = choir.ctx;
  if (!ctx) return;
  const horizon = ctx.currentTime + 0.18;
  const notes = state.song.notes;
  const end = state.loopOn ? loopEndBeat() : Infinity;
  const entry = state.entryBeat;
  while (state.nextIndex < notes.length) {
    const note = notes[state.nextIndex];
    if (note.start >= end) break;
    if (note.start < entry - 1e-3) {
      state.nextIndex += 1;
      continue;
    }
    const t = state.origin + note.start / bps();
    if (t > horizon) break;
    if (t >= ctx.currentTime - 0.05 && !note.rest && !note.skipAuto && !isRequired(note)) {
      choir.strike(note.p, t, t + ringSeconds(note));
      note.autoPlayed = true;
    }
    state.nextIndex += 1;
  }
}

function wrapLoop() {
  if (!state.loopOn || !state.playing) return;
  const end = loopEndBeat();
  const start = measureStart(state.loopStart);
  const span = end - start;
  if (span <= 0.05) return;
  let guard = 0;
  while (currentBeat() >= end - 1e-3 && guard < 6) {
    state.origin += span / bps();
    resetRuntime(start, end);
    state.nextIndex = firstIndexAt(start);
    guard += 1;
  }
}

function markMisses(beat) {
  if (state.mode === "listen") return;
  const late = 0.22 * bps();
  const end = state.loopOn ? loopEndBeat() : Infinity;
  for (const note of state.song.notes) {
    if (!isRequired(note) || note.judged) continue;
    if (note.start >= end) continue;
    if (beat - note.start > late) {
      note.judged = "miss";
      state.streak = 0;
    }
  }
}

function flashDue(beat) {
  for (const note of state.song.notes) {
    if (note.rest || note.visualHit) continue;
    if (beat + 0.02 < note.start || beat > note.start + 0.25) continue;
    if (note.autoPlayed || (!isRequired(note) && state.playing)) {
      note.visualHit = true;
      flashBell(note.p);
    }
  }
}

function maybeFinish() {
  if (!state.playing || state.loopOn) return;
  if (currentBeat() > state.song.totalBeats + 0.6) {
    state.pauseBeat = state.song.totalBeats;
    state.playing = false;
    choir.dampAll();
    setPlaying(false);
    drawOnce();
  }
}

function frame() {
  if (state.playing) {
    wrapLoop();
    schedule();
    const beat = currentBeat();
    markMisses(beat);
    flashDue(beat);
    maybeFinish();
  }
  drawOnce();
  if (state.playing) raf = requestAnimationFrame(frame);
  else raf = 0;
}

function ensureFrame() {
  if (!raf) raf = requestAnimationFrame(frame);
}

function drawOnce() {
  const beat = currentBeat();
  const loop = state.loopOn ? { start: state.loopStart, end: state.loopEnd } : null;
  highway.draw(beat, loop);
  if (score) {
    score.update(beat, loop);
    followScore(beat);
  }
  updateCount(beat);
  const hint = $("hint");
  hint.hidden = state.playing;
  hint.textContent = hintCopy();
}

function followScore(beat) {
  if (!state.playing || userScroll || !score) return;
  const scroller = $("sheet-scroll");
  const x = score.xForBeat(Math.max(0, beat));
  scroller.scrollLeft = Math.max(0, x - scroller.clientWidth * 0.34);
}

function updateCount(beat) {
  const el = $("count");
  const entry = state.playing ? state.entryBeat : entryBeat();
  if (state.playing && beat < entry - 0.04 && beat >= entry - 4.2) {
    const n = Math.min(4, Math.floor(beat - (entry - 4)) + 1);
    el.hidden = false;
    el.textContent = String(Math.max(1, n));
  } else {
    el.hidden = true;
  }
}

function hintCopy() {
  if (state.mode === "mine" && mineForSong().length === 0) {
    return "Choose your two bells. The other bells will play with you.";
  }
  if (state.mode === "mine") {
    return "Your bells are marked in gold. Ring them as each note meets the line.";
  }
  if (state.mode === "all") {
    return "Ring every bell as its note meets the gold line.";
  }
  return "Press play to hear the choir. You can tap a bell whenever you like.";
}

async function play(fromPause) {
  choir.poke();
  try {
    await choir.unlock();
  } catch {
    $("hint").hidden = false;
    $("hint").textContent = "The bells could not start. Tap again, or reload the page.";
    return;
  }
  const entry = entryBeat();
  state.entryBeat = entry;
  const startBeat = fromPause ? state.pauseBeat : entry - (state.countIn ? 4 : 0);
  if (!fromPause) resetRuntime(entry, state.song.totalBeats + 1);
  state.origin = choir.ctx.currentTime - startBeat / bps();
  state.playing = true;
  state.pauseBeat = startBeat;
  state.nextIndex = firstIndexAt(Math.max(entry, startBeat) - 0.05);
  if (startBeat < entry - 0.05) scheduleClicks(entry, startBeat);
  setPlaying(true);
  ensureFrame();
  save();
}

function pause() {
  if (!state.playing) return;
  state.pauseBeat = currentBeat();
  state.playing = false;
  choir.dampAll();
  setPlaying(false);
  drawOnce();
}

function restart() {
  const was = state.playing;
  choir.dampAll();
  resetRuntime(0, state.song.totalBeats + 1);
  state.streak = 0;
  state.pauseBeat = entryBeat();
  state.entryBeat = state.pauseBeat;
  state.playing = false;
  setPlaying(false);
  if (was) play(false);
  else {
    if (score) $("sheet-scroll").scrollLeft = 0;
    drawOnce();
  }
}

function setTempoScale(scale) {
  const beat = state.playing ? currentBeat() : state.pauseBeat;
  state.tempoScale = scale;
  if (state.playing && choir.ctx) {
    state.origin = choir.ctx.currentTime - beat / bps();
    choir.dampAll();
    state.nextIndex = firstIndexAt(Math.max(state.entryBeat, beat) - 0.02);
    if (beat < state.entryBeat - 0.05) scheduleClicks(state.entryBeat, beat);
  }
  updateTempoLabel();
  save();
}

function setPlaying(on) {
  $("icon-play").style.display = on ? "none" : "block";
  $("icon-pause").style.display = on ? "block" : "none";
  $("play").setAttribute("aria-label", on ? "Pause" : "Play");
}

function showJudge(kind) {
  const el = $("judge");
  el.textContent = WORDS[kind] || "";
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
}

function judge(pitch, voice) {
  const beat = currentBeat();
  const end = state.loopOn ? loopEndBeat() : Infinity;
  let best = null;
  let bestAbs = 1;
  let dt = 0;
  for (const note of state.song.notes) {
    if (note.rest || note.p !== pitch || note.judged) continue;
    if (note.start < state.entryBeat - 1e-3 || note.start >= end) continue;
    const sec = (beat - note.start) / bps();
    const ad = Math.abs(sec);
    if (ad <= 0.22 && ad < bestAbs) {
      best = note;
      bestAbs = ad;
      dt = sec;
    }
  }
  if (!best) return;
  let kind = "good";
  if (bestAbs <= 0.07) kind = "lovely";
  else if (bestAbs <= 0.13) kind = "good";
  else kind = dt < 0 ? "early" : "late";
  best.judged = kind;
  best.visualHit = true;
  if (kind === "lovely" || kind === "good") state.streak += 1;
  else state.streak = 0;
  const remain = (best.start + best.d - beat) / bps();
  if (voice && choir.ctx) {
    choir.dampVoice(voice, choir.ctx.currentTime + Math.max(0.24, remain));
  }
  showJudge(state.streak > 0 && state.streak % 8 === 0 ? "steady" : kind);
}

function skipNearby(pitch) {
  if (!state.playing) return;
  const beat = currentBeat();
  let best = null;
  let bestAbs = 1;
  for (const note of state.song.notes) {
    if (note.rest || note.p !== pitch) continue;
    const sec = Math.abs((beat - note.start) / bps());
    if (sec < 0.1 && sec < bestAbs) {
      best = note;
      bestAbs = sec;
    }
  }
  if (best) best.skipAuto = true;
}

function strike(pitch) {
  choir.poke();
  const ready = choir.ready ? Promise.resolve() : choir.unlock();
  ready.then(() => {
    const voice = choir.strike(pitch);
    flashBell(pitch);
    if (!state.playing) return;
    skipNearby(pitch);
    if (isRequired({ rest: false, p: pitch })) judge(pitch, voice);
  });
}

function flashBell(pitch) {
  const btn = document.querySelector(`.bell[data-pitch="${pitch}"]`);
  if (!btn) return;
  btn.classList.add("lit");
  setTimeout(() => btn.classList.remove("lit"), 170);
}

function paintBells() {
  const mine = new Set(mineForSong());
  document.querySelectorAll(".bell").forEach((btn) => {
    const pitch = btn.dataset.pitch;
    const isMine = state.mode === "mine" && mine.has(pitch);
    const dim = state.mode === "mine" && mine.size > 0 && !mine.has(pitch);
    btn.classList.toggle("mine", isMine);
    btn.classList.toggle("dim", dim);
  });
  highway.setAssignment(state.mode === "mine" && mine.size === 0 ? "listen" : state.mode, mine);
}

function buildBells() {
  const row = $("bells");
  row.replaceChildren();
  for (const pitch of state.song.pitches) {
    const bell = BELL_BY_ID[pitch];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bell" + (bell.high ? " high" : "");
    btn.dataset.pitch = pitch;
    btn.style.background = bell.color;
    btn.style.color = bell.text;
    btn.setAttribute("aria-label", `Ring ${bell.name}`);
    const name = document.createElement("span");
    name.className = "bell-name";
    name.textContent = bell.name;
    btn.append(name);
    btn.addEventListener("pointerdown", (event) => {
      if (event.button && event.button !== 0) return;
      event.preventDefault();
      btn.setPointerCapture(event.pointerId);
      btn.classList.add("down");
      btn._downAt = performance.now();
      strike(pitch);
    });
    const release = () => {
      btn.classList.remove("down");
      if (btn._downAt && performance.now() - btn._downAt >= 280) choir.dampPitch(pitch);
      btn._downAt = 0;
    };
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("contextmenu", (event) => event.preventDefault());
    row.append(btn);
  }
  paintBells();
}

function layoutScore(force) {
  const next = window.innerHeight < 520 ? 8.4 : 11;
  if (!force && score && next === staffSpace) return;
  staffSpace = next;
  score = renderScore(state.song, { staffSpace: next, pxPerBeat: next * 8.4 });
  const scroller = $("sheet-scroll");
  scroller.replaceChildren(score.svg);
  scroller.style.height = score.height + "px";
}

function syncLabels() {
  $("song-title").textContent = state.song.title;
  $("song-tune").textContent = state.song.tune;
  $("practice-btn").textContent = state.loopOn
    ? `Loop ${state.loopStart}–${state.loopEnd}`
    : "Practice";
  document.querySelectorAll(".modes button").forEach((btn) => {
    const on = btn.dataset.mode === state.mode;
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
  $("count-in").checked = state.countIn;
  $("loop-on").checked = state.loopOn;
  $("loop-from").textContent = String(state.loopStart);
  $("loop-to").textContent = String(state.loopEnd);
  $("song-credit").textContent = state.song.credit;
  updateTempoLabel();
  paintBells();
}

function updateTempoLabel() {
  const bpm = Math.round(state.song.tempo * state.tempoScale);
  $("tempo-read").textContent = String(bpm);
  $("tempo").value = String(Math.round(state.tempoScale * 100));
  $("tempo").setAttribute("aria-valuetext", `${bpm} beats per minute`);
}

function buildPractice() {
  const presets = $("presets");
  presets.replaceChildren();
  ringerPairs(state.song).forEach((pair, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pair";
    const mine = mineForSong();
    const selected = pair.length === mine.length && pair.every((p) => mine.includes(p));
    btn.classList.toggle("on", state.mode === "mine" && selected);
    btn.innerHTML = `<span>Ringer ${index + 1}</span><strong>${pair
      .map((p) => BELL_BY_ID[p].name)
      .join("  ·  ")}</strong>`;
    pair.forEach((p) => {
      const dot = document.createElement("i");
      dot.style.background = BELL_BY_ID[p].color;
      btn.append(dot);
    });
    btn.addEventListener("click", () => {
      state.mode = "mine";
      state.myBells = pair.slice();
      state.streak = 0;
      syncAll();
      save();
    });
    presets.append(btn);
  });

  const custom = $("custom-bells");
  custom.replaceChildren();
  for (const pitch of state.song.pitches) {
    const bell = BELL_BY_ID[pitch];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.style.background = bell.color;
    btn.style.color = bell.text;
    btn.textContent = bell.name;
    btn.classList.toggle("on", state.mode === "mine" && mineForSong().includes(pitch));
    btn.addEventListener("click", () => {
      let next = mineForSong().filter((p) => p !== pitch);
      if (!mineForSong().includes(pitch)) next = next.concat(pitch).slice(-2);
      state.mode = "mine";
      state.myBells = next;
      state.streak = 0;
      syncAll();
      save();
    });
    custom.append(btn);
  }
}

function buildSongs() {
  const list = $("song-list");
  list.replaceChildren();
  for (const song of SONGS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "song-card" + (song.id === state.song.id ? " on" : "");
    btn.innerHTML = `<strong></strong><em></em><span></span>`;
    btn.querySelector("strong").textContent = song.title;
    btn.querySelector("em").textContent = song.tune;
    btn.querySelector("span").textContent = `${song.pitches.length} bells · ${song.time[0]}/${song.time[1]}`;
    btn.addEventListener("click", () => selectSong(song.id));
    list.append(btn);
  }
}

function selectSong(id) {
  if (state.playing) pause();
  choir.dampAll();
  state.song = songById(id);
  state.myBells = state.myBells.filter((p) => state.song.pitches.includes(p));
  state.loopStart = 1;
  state.loopEnd = Math.min(4, state.song.measures);
  state.loopOn = false;
  state.loopArm = "start";
  state.pauseBeat = 0;
  state.entryBeat = 0;
  state.streak = 0;
  resetRuntime(0, 1e9);
  closeModal("song-modal");
  syncAll(true);
  $("sheet-scroll").scrollLeft = 0;
  save();
}

function syncAll(relayout) {
  highway.setSong(state.song);
  buildBells();
  layoutScore(!!relayout);
  buildPractice();
  buildSongs();
  syncLabels();
  drawOnce();
}

function applyMeasureTap(measure) {
  if (!state.loopOn || state.loopArm === "start") {
    state.loopOn = true;
    state.loopStart = measure;
    state.loopEnd = measure;
    state.loopArm = "end";
  } else if (measure < state.loopStart) {
    state.loopEnd = state.loopStart;
    state.loopStart = measure;
    state.loopArm = "start";
  } else {
    state.loopEnd = measure;
    state.loopArm = "start";
  }
  jumpIfOutside();
  syncLabels();
  drawOnce();
  save();
}

function stepLoop(which, dir) {
  const max = state.song.measures;
  if (which === "start") {
    state.loopStart = clamp(state.loopStart + dir, 1, max);
    if (state.loopStart > state.loopEnd) state.loopEnd = state.loopStart;
  } else {
    state.loopEnd = clamp(state.loopEnd + dir, 1, max);
    if (state.loopEnd < state.loopStart) state.loopStart = state.loopEnd;
  }
  state.loopOn = true;
  state.loopArm = "start";
  jumpIfOutside();
  syncLabels();
  drawOnce();
  save();
}

function jumpIfOutside() {
  if (!state.loopOn || !state.playing || !choir.ctx) return;
  const beat = currentBeat();
  const start = measureStart(state.loopStart);
  const end = loopEndBeat();
  if (beat < start - 0.05 || beat >= end - 0.01) {
    state.entryBeat = start;
    state.origin = choir.ctx.currentTime - start / bps();
    state.nextIndex = firstIndexAt(start);
    resetRuntime(start, end);
    choir.dampAll();
  }
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

function openModal(id) {
  $(id).hidden = false;
}

function closeModal(id) {
  $(id).hidden = true;
}

function save() {
  try {
    sessionStorage.setItem(
      "church-handbells",
      JSON.stringify({
        songId: state.song.id,
        mode: state.mode,
        myBells: state.myBells,
        tempoScale: state.tempoScale,
        countIn: state.countIn,
        loopOn: state.loopOn,
        loopStart: state.loopStart,
        loopEnd: state.loopEnd,
      })
    );
  } catch {
    /* private mode */
  }
}

function restore() {
  try {
    const raw = sessionStorage.getItem("church-handbells");
    if (!raw) return;
    const data = JSON.parse(raw);
    if (data.songId && SONGS.some((s) => s.id === data.songId)) state.song = songById(data.songId);
    if (data.mode === "listen" || data.mode === "mine" || data.mode === "all") state.mode = data.mode;
    if (Array.isArray(data.myBells)) state.myBells = data.myBells;
    if (typeof data.tempoScale === "number") state.tempoScale = clamp(data.tempoScale, 0.4, 1.2);
    if (typeof data.countIn === "boolean") state.countIn = data.countIn;
    if (typeof data.loopOn === "boolean") state.loopOn = data.loopOn;
    if (data.loopStart) state.loopStart = data.loopStart;
    if (data.loopEnd) state.loopEnd = data.loopEnd;
    state.loopStart = clamp(state.loopStart, 1, state.song.measures);
    state.loopEnd = clamp(state.loopEnd, state.loopStart, state.song.measures);
  } catch {
    /* ignore broken storage */
  }
}

function wire() {
  document.addEventListener(
    "pointerdown",
    () => {
      choir.poke();
    },
    { capture: true }
  );
  $("play").addEventListener("click", () => {
    choir.poke();
    if (state.playing) pause();
    else play(false);
  });
  $("restart").addEventListener("click", () => {
    choir.poke();
    restart();
  });
  $("damp").addEventListener("click", () => {
    choir.poke();
    choir.dampAll();
  });
  $("tempo").addEventListener("input", (event) => {
    setTempoScale(Number(event.target.value) / 100);
  });
  document.querySelectorAll(".modes button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      state.streak = 0;
      if (state.mode === "mine" && mineForSong().length === 0) openModal("practice-modal");
      syncAll();
      save();
    });
  });
  $("practice-btn").addEventListener("click", () => {
    buildPractice();
    openModal("practice-modal");
  });
  $("song-btn").addEventListener("click", () => {
    buildSongs();
    openModal("song-modal");
  });
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.close));
  });
  $("count-in").addEventListener("change", () => {
    state.countIn = $("count-in").checked;
    save();
  });
  $("loop-on").addEventListener("change", () => {
    state.loopOn = $("loop-on").checked;
    state.loopArm = "start";
    jumpIfOutside();
    syncLabels();
    drawOnce();
    save();
  });
  document.querySelectorAll("[data-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [which, dir] = btn.dataset.step.split(":");
      stepLoop(which, Number(dir));
    });
  });

  const scroller = $("sheet-scroll");
  let downX = 0;
  let downY = 0;
  scroller.addEventListener("pointerdown", (event) => {
    downX = event.clientX;
    downY = event.clientY;
    userScroll = true;
  });
  scroller.addEventListener("pointerup", (event) => {
    const moved = Math.hypot(event.clientX - downX, event.clientY - downY);
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      userScroll = false;
    }, 2200);
    if (moved < 8 && score) {
      const rect = score.svg.getBoundingClientRect();
      applyMeasureTap(score.measureAt(event.clientX - rect.left));
    }
  });
  scroller.addEventListener("pointercancel", () => {
    scrollTimer = setTimeout(() => {
      userScroll = false;
    }, 800);
  });

  document.addEventListener("keydown", (event) => {
    if (event.repeat) return;
    if (event.code === "Space") {
      event.preventDefault();
      choir.poke();
      if (state.playing) pause();
      else play(false);
      return;
    }
    if (event.key === "Escape") {
      choir.dampAll();
      closeModal("song-modal");
      closeModal("practice-modal");
      return;
    }
    const keys = ["a", "s", "d", "f", "g", "h", "j", "k"];
    const index = keys.indexOf(event.key.toLowerCase());
    if (index >= 0 && state.song.pitches[index]) {
      event.preventDefault();
      strike(state.song.pitches[index]);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.playing) pause();
  });

  window.addEventListener("resize", () => {
    highway.resize();
    layoutScore(false);
    drawOnce();
  });
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => {
      highway.resize();
      drawOnce();
    });
    observer.observe($("highway"));
  }

  document.addEventListener(
    "touchmove",
    (event) => {
      if (event.target.closest("[data-scroll]")) return;
      event.preventDefault();
    },
    { passive: false }
  );
  document.addEventListener("gesturestart", (event) => event.preventDefault());

  window.addEventListener("online", updateNet);
  window.addEventListener("offline", updateNet);
}

function updateNet() {
  $("offline").hidden = navigator.onLine;
}

function registerWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

restore();
wire();
syncAll(true);
updateNet();
setTimeout(() => {
  try {
    choir.precompute();
  } catch {
    $("hint").textContent = "The bells could not warm up. Try reloading the page.";
  }
}, 40);
registerWorker();
