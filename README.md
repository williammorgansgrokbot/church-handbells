# Church Handbells

A practice app for a kids' handbell choir: one octave, C4 to C5, two public-domain carols, and a note highway that scrolls toward a gold line. It is a static site. Open it from any folder on a plain web server, including a GitHub Pages project site. Nothing here is published.

## Run it locally

Modules and the offline cache need a real web address, not a file opened from the desktop.

```bash
python3 -m http.server 8741
```

Then visit `http://127.0.0.1:8741`.

On an iPhone or iPad, use Share → Add to Home Screen. The icon, standalone window, and offline cache are already set up. The first visit has to be online so the app can save itself; after that it plays with no signal.

## How to practice

- **Listen** plays every bell.
- **My bells** is for one ringer. Choose two bells (the four pairs are C D, E F, G A, and B C, limited to the bells in the song). Those lanes stay bright. The other bells play themselves.
- **Ring all** waits for you on every note.
- Notes move down. Ring when a note meets the gold line.
- A quick tap lets the bell ring. Hold the button and let go to damp it, or use **Damp** for every bell.
- **Speed** runs from 40% to 120% of the song's tempo. **Count us in** gives four clicks. **Loop a section** repeats the measures you choose, from the steppers or by tapping the music.
- Timing words stay gentle: Lovely, Good, A little early, A little late.

## Add a song

Edit `js/songs.js` and append an object to `RAW_SONGS`. Only these pitches exist:

`C4  D4  E4  F4  G4  A4  B4  C5`

```javascript
{
  id: "silent-night",
  title: "Silent Night",
  tune: "STILLE NACHT",
  credit: "Public domain melody, set for these bells.",
  time: [6, 8],          // [beats per measure, beat unit] as on the staff
  tempo: 60,             // quarter notes per minute at the 100% speed mark
  notes: [
    { p: "G4", d: 1.5, lyric: "Si-" },
    { p: "A4", d: 0.5, lyric: "lent" },
    { p: "G4", d: 1, lyric: "night," },
    { rest: true, d: 1 },
  ],
}
```

- `d` is the length in quarter-note beats. `1` is a quarter, `0.5` an eighth, `0.25` a sixteenth, `1.5` a dotted quarter, `2` a half, `4` a whole.
- `lyric` is the syllable for that note. Use `""` to hold the previous syllable. A trailing hyphen (`"re-"`) prints as a syllable hyphen.
- Every measure must be full, and a note must not cross a barline. Write a pickup as rests at the start of the first measure.
- Bells that never appear in the notes are hidden, lanes and buttons both.
- The page checks the arithmetic when it loads and will refuse a song whose measures do not add up.

`time: [6, 8]` means six eighths in a measure, which is three quarter-lengths. `time: [3, 4]` is three quarters. `tempo` is always counted in quarter notes, whatever the time signature is.

Songs live inside `js/songs.js`, which the offline cache already keeps. You only need to edit `sw.js` (the `CACHE` name and the file list) when you add a new file such as an icon.

## Bells and the two carols

Joy to the World uses the tune ANTIOCH (Lowell Mason, public domain), in 2/4, transposed down a whole step from the usual key of D. The opening is the scale C5 B4 A4 G4 F4 E4 D4 C4, with the hymn's rhythm rather than eight even quarters. All eight bells play.

Angels We Have Heard on High uses the tune GLORIA (French carol, public domain), transposed down a fourth from F into C. That sits on C4 D4 E4 F4 G4 A4. Two low notes under "ri-a" would have fallen below the octave, so they are folded up to G4. B4 and C5 stay in the case.

The bell tones are synthesized in the browser: a strong prime, a hum an octave below, a soft minor-third partial, and a partial just flat of the twelfth, with a short bright strike and a long ring. No recorded samples.

## GitHub Pages

Paths are relative (`./js/app.js`, `start_url: "./"`), so the same folder works at a project address such as `https://example.github.io/church-handbells/`. This copy has not been published.
