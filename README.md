# keyboard-piano

**English** · [Tiếng Việt](README.vi.md)

**Turn a computer keyboard into a piano on your web page**, with a lesson mode that waits until the player hits the right note.

One JavaScript file, no dependencies, built-in sound.

**[Play it now: press any key](https://huuhung11299.github.io/keyboard-piano/)**

![The piano on the demo page](docs/demo.png)

```html
<div id="piano"></div>
<script type="module">
  import { createPiano } from './keyboard-piano.js'
  const piano = createPiano(document.getElementById('piano'))
  piano.lesson([64, 64, 65, 67, [60, 64]], { onDone: r => alert(`Done, ${r.wrong} wrong notes`) })
</script>
```

## Keys

| Key | Action |
|---|---|
| `Z` to `/`, black keys on the `A S D` row | C3 to E4 |
| `Q` to `]`, black keys on the number row | C4 to G5 |
| Space | Sustain pedal |
| `←` `→` | Shift by an octave, covering all 88 keys |
| `↑` `↓` | Louder, softer (5 levels) |
| `Shift` + key | Triad in the current key |

Keys are read by physical position, so other keyboard layouts and Vietnamese input methods work too. Mouse and touch are supported.

## Options for `createPiano(el, options)`

- `global`: `true` listens on the whole page. By default the piano only listens while it has focus.
- `key`, `minor`: the key used for `Shift` chords (0 = C, 2 = D…).
- `sound`: replace the built-in sound with any object that has `on(midi, velocity)` and `off(midi)`.
- For real piano samples, copy the `samples` folder and pass `sound: sampler('samples')` (also exported). The built-in sound covers until they load.
- `label`: accessible name of the piano, `Piano` by default.
- `onNote`, `onShift`: called on each note and on each octave shift.

Returns `lesson`, `stopLesson`, `press`, `release`, `setShift`, `setPedal`, `setLevel`, `destroy`.

## Lesson mode

`piano.lesson(steps, { bpm, onStep, onWrong, onDone })`. A step is a MIDI note, an array of notes, or `{ notes, auto }`, where `auto` is the accompaniment played for you.

- The piano shifts octaves by itself when a note is out of reach.
- `anyKey: true` turns every key into the right one: whatever is pressed plays the next step. Call `piano.tap()` to do the same from a touch or a button.
- Chord notes can be pressed one after another, because many keyboards drop keys when three or more are held.

Practise a sheet made by [audio-to-sheet](https://github.com/huuhung11299/audio-to-sheet):

```js
import { stepsFromScore } from './keyboard-piano.js'
const score = await (await fetch('out/score.json')).json()
piano.lesson(stepsFromScore(score, 0), { bpm: score.bpm }) // 0 right hand, 1 left hand, null both
```

## Limitations

Ordinary keyboards cannot measure how hard a key is pressed. Lesson mode checks notes only, not timing.

## Tests

`npm install`, then `npm test` (needs Chrome).

## License

[MIT](LICENSE). The files in `samples` are [Salamander Grand Piano](samples/LICENSE.txt) by Alexander Holm, CC BY 3.0. The demo tunes are in the public domain.
