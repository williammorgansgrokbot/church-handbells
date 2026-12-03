// Song data for Church Handbells.
//
// To add a song, append an object to RAW_SONGS. Only these pitches exist:
//   C4  D4  E4  F4  G4  A4  B4  C5
//
// Each note is { p, d, lyric } or a rest { rest: true, d }.
//   p     pitch id, for example "G4"
//   d     length in quarter-note beats (1 = quarter, 0.5 = eighth,
//         0.25 = sixteenth, 1.5 = dotted quarter, 2 = half, 4 = whole)
//   lyric syllable sung on that note. Use "" to continue a melisma.
//         A trailing hyphen ("re-") is printed as a syllable hyphen.
//
// time: [numerator, denominator], as on the staff.  [2, 4] is 2/4.
// tempo: quarter notes per minute at the "100%" slider position.
//
// Every measure must be full. Write a pickup as rests at the start of
// the first measure. Notes may not cross a barline; tie them as one
// longer note instead (bells strike once and ring).
//
// Pitches that never appear are hidden on the highway and the bell row.

import { BELLS, BELL_BY_ID } from "./bells.js";

function n(p, d, lyric = "") {
  return { p, d, lyric };
}

function rest(d) {
  return { rest: true, d, lyric: "" };
}

// Joy to the World — tune ANTIOCH.
// Lowell Mason's hymn tune (public domain), as engraved in the Cyberhymnal
// setting (2/4 in D). Transposed down a whole step into C so the opening
// scale is C5 B4 A4 G4 F4 E4 D4 C4 and the whole melody fits C4–C5.
const JOY_NOTES = [
  // 1 — Joy to the
  n("C5", 1, "Joy"),
  n("B4", 0.75, "to"),
  n("A4", 0.25, "the"),
  // 2 — world, the
  n("G4", 1.5, "world,"),
  n("F4", 0.5, "the"),
  // 3 — Lord is
  n("E4", 1, "Lord"),
  n("D4", 1, "is"),
  // 4 — come! Let
  n("C4", 1.5, "come!"),
  n("G4", 0.5, "Let"),
  // 5 — earth re-
  n("A4", 1.5, "earth"),
  n("A4", 0.5, "re-"),
  // 6 — ceive her
  n("B4", 1.5, "ceive"),
  n("B4", 0.5, "her"),
  // 7 — King; Let
  n("C5", 1.5, "King;"),
  n("C5", 0.5, "Let"),
  // 8 — ev-'ry heart pre-
  n("C5", 0.5, "ev-"),
  n("B4", 0.5, "'ry"),
  n("A4", 0.5, "heart"),
  n("G4", 0.5, "pre-"),
  // 9 — pare Him room, And
  n("G4", 0.75, "pare"),
  n("F4", 0.25, "Him"),
  n("G4", 0.5, "room,"),
  n("C5", 0.5, "And"),
  // 10 — heav'n and na-ture
  n("C5", 0.5, "heav'n"),
  n("B4", 0.5, "and"),
  n("A4", 0.5, "na-"),
  n("G4", 0.5, "ture"),
  // 11 — sing (melisma begins)
  n("G4", 0.75, "sing"),
  n("F4", 0.25, ""),
  n("E4", 0.5, ""),
  n("E4", 0.5, ""),
  // 12
  n("E4", 0.5, ""),
  n("E4", 0.5, ""),
  n("E4", 0.5, ""),
  n("E4", 0.25, ""),
  n("F4", 0.25, ""),
  // 13
  n("G4", 1.5, ""),
  n("F4", 0.25, ""),
  n("E4", 0.25, ""),
  // 14 — And heav'n and na-ture
  n("D4", 0.5, "And"),
  n("D4", 0.5, "heav'n"),
  n("D4", 0.5, "and"),
  n("D4", 0.25, "na-"),
  n("E4", 0.25, "ture"),
  // 15 — sing
  n("F4", 1.5, "sing"),
  n("E4", 0.25, ""),
  n("D4", 0.25, ""),
  // 16 — And heav'n, and
  n("C4", 0.5, "And"),
  n("C5", 1, "heav'n,"),
  n("A4", 0.5, "and"),
  // 17 — heav'n and na-ture
  n("G4", 0.75, "heav'n"),
  n("F4", 0.25, "and"),
  n("E4", 0.5, "na-"),
  n("F4", 0.5, "ture"),
  // 18 — sing
  n("E4", 1, "sing"),
  n("D4", 1, ""),
  // 19
  n("C4", 2, ""),
];

// Angels We Have Heard on High — tune GLORIA.
// French carol (public domain), usually printed in F. Transposed down a
// perfect fourth into C, which lands on C4 D4 E4 F4 G4 A4. The two low
// dominant notes under "ri-a" (they would fall on G3) are folded up to G4
// so the pitch class stays and only six bells are used. B4 and C5 rest.
function gloriaVerse(shape, lyrics) {
  const pitches =
    shape === "a"
      ? ["E4", "E4", "E4", "G4", "G4", "F4", "E4"]
      : ["E4", "D4", "E4", "G4", "E4", "D4", "C4"];
  const durs = [1, 1, 1, 1, 1.5, 0.5, 2];
  return pitches.map((p, i) => n(p, durs[i], lyrics[i]));
}

function gloriaRefrain(ending) {
  const rows = [
    ["G4", "A4", "G4", "F4", "E4"],
    ["F4", "G4", "F4", "E4", "D4"],
    ["E4", "F4", "E4", "D4", "C4"],
  ];
  const durs = [2, 0.5, 0.5, 0.5, 0.5];
  const notes = [];
  rows.forEach((row, ri) => {
    row.forEach((p, i) => {
      notes.push(n(p, durs[i], ri === 0 && i === 0 ? "Glo-" : ""));
    });
  });
  notes.push(
    n("D4", 1.5, ""),
    n("G4", 0.5, "ri-"),
    n("G4", 2, "a,"),
    n("C4", 1, "in"),
    n("D4", 1, "ex-"),
    n("E4", 1, "cel-"),
    n("F4", 1, "sis")
  );
  if (ending === "first") {
    notes.push(n("E4", 2, "De-"), n("D4", 1, "o!"), rest(1));
  } else {
    notes.push(n("E4", 2, "De-"), n("D4", 2, ""), n("C4", 4, "o!"));
  }
  return notes;
}

const GLORIA_NOTES = [
  ...gloriaVerse("a", ["An-", "gels", "we", "have", "heard", "on", "high,"]),
  ...gloriaVerse("b", ["Sweet-", "ly", "sing-", "ing", "o'er", "the", "plains,"]),
  ...gloriaVerse("a", ["And", "the", "moun-", "tains", "in", "re-", "ply,"]),
  ...gloriaVerse("b", ["E-", "cho-", "ing", "their", "joy-", "ous", "strains."]),
  ...gloriaRefrain("first"),
  ...gloriaRefrain("second"),
];

const RAW_SONGS = [
  {
    id: "joy-to-the-world",
    title: "Joy to the World",
    tune: "ANTIOCH",
    credit:
      "Tune ANTIOCH, Lowell Mason, 1839. Text Isaac Watts, 1719. Public domain. Transposed to C for bells C4–C5.",
    time: [2, 4],
    tempo: 96,
    notes: JOY_NOTES,
  },
  {
    id: "angels-we-have-heard",
    title: "Angels We Have Heard on High",
    tune: "GLORIA",
    credit:
      "Tune GLORIA, French carol. Text James Chadwick, 1862. Public domain. Set in C on six bells, C4–A4.",
    time: [4, 4],
    tempo: 92,
    notes: GLORIA_NOTES,
  },
];

export function prepareSong(raw) {
  if (!raw || !Array.isArray(raw.notes) || raw.notes.length === 0) {
    throw new Error("A song needs a notes array.");
  }
  if (!Array.isArray(raw.time) || raw.time.length !== 2) {
    throw new Error(`${raw.title || raw.id}: time must be [numerator, denominator].`);
  }
  const [num, den] = raw.time;
  if (!(num > 0) || !(den > 0)) {
    throw new Error(`${raw.title}: bad time signature.`);
  }
  const per = num * (4 / den);
  if (!Number.isFinite(per) || per <= 0) {
    throw new Error(`${raw.title}: could not read the time signature.`);
  }

  let beat = 0;
  let inBar = 0;
  let measure = 1;
  const notes = [];
  const used = new Set();

  raw.notes.forEach((rawNote, index) => {
    const d = rawNote.d;
    if (!(d > 0) || !Number.isFinite(d)) {
      throw new Error(`${raw.title}: note ${index + 1} has a bad duration.`);
    }
    if (inBar >= per - 1e-4) {
      measure += 1;
      inBar = 0;
    }
    if (inBar + d > per + 1e-3) {
      throw new Error(
        `${raw.title}: measure ${measure} overflows at note ${index + 1} (${rawNote.p || "rest"}). ` +
          `Bars must be full and notes must not cross a barline.`
      );
    }
    const isRest = !!rawNote.rest;
    if (!isRest) {
      if (!BELL_BY_ID[rawNote.p]) {
        throw new Error(
          `${raw.title}: unknown pitch "${rawNote.p}". Use one of ${BELLS.map((b) => b.id).join(" ")}.`
        );
      }
      used.add(rawNote.p);
    }
    notes.push({
      i: notes.length,
      p: isRest ? null : rawNote.p,
      rest: isRest,
      d,
      lyric: rawNote.lyric || "",
      start: beat,
      measure,
    });
    beat += d;
    inBar += d;
  });

  if (Math.abs(inBar - per) > 1e-3) {
    throw new Error(
      `${raw.title}: the last measure is ${inBar.toFixed(2)} beats long and should be ${per}.`
    );
  }

  const pitches = BELLS.map((b) => b.id).filter((id) => used.has(id));
  return {
    id: raw.id,
    title: raw.title,
    tune: raw.tune,
    credit: raw.credit || "",
    time: [num, den],
    tempo: raw.tempo,
    notes,
    beatsPerMeasure: per,
    totalBeats: beat,
    measures: measure,
    pitches,
  };
}

export const SONGS = RAW_SONGS.map(prepareSong);

export function songById(id) {
  return SONGS.find((s) => s.id === id) || SONGS[0];
}

// Pairs for the four ringers, limited to bells this song actually uses.
export function ringerPairs(song) {
  const pairs = [];
  for (let i = 0; i < song.pitches.length; i += 2) {
    pairs.push(song.pitches.slice(i, i + 2));
  }
  return pairs;
}
