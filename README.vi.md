# keyboard-piano

[English](README.md) · **Tiếng Việt**

**Biến bàn phím máy tính thành đàn piano trên trang web của bạn**, kèm chế độ tập: máy đứng chờ tới khi người chơi bấm đúng nốt.

Một file JavaScript, không phụ thuộc thư viện nào, có sẵn tiếng đàn.

![Đàn trên trang mẫu](docs/demo.png)

```html
<div id="dan"></div>
<script type="module">
  import { createPiano } from './keyboard-piano.js'
  const piano = createPiano(document.getElementById('dan'))
  piano.lesson([64, 64, 65, 67, [60, 64]], { onDone: r => alert(`Xong, bấm nhầm ${r.wrong} lần`) })
</script>
```

## Phím

| Phím | Việc |
|---|---|
| `Z` tới `/`, đen ở hàng `A S D` | Đô 3 tới Mi 4 |
| `Q` tới `]`, đen ở hàng số | Đô 4 tới Sol 5 |
| Phím cách | Pedal ngân |
| `←` `→` | Dời quãng tám, đi hết 88 phím |
| `↑` `↓` | Đánh mạnh, nhẹ (5 mức) |
| `Shift` + phím | Hợp âm ba theo giọng |

Nhận theo vị trí phím nên bật bộ gõ tiếng Việt vẫn đánh được. Chuột và màn cảm ứng cũng dùng được.

## Tuỳ chọn của `createPiano(el, options)`

- `global`: `true` thì nghe phím trên cả trang. Mặc định chỉ nghe khi đàn đang được chọn.
- `key`, `minor`: giọng cho phím hợp âm (0 = Đô, 2 = Rê…).
- `sound`: thay tiếng đàn bằng vật có `on(midi, lực)`, `off(midi)`.
- `label`: tên đàn cho trình đọc màn hình, mặc định `Piano`.
- `onNote`, `onShift`: gọi khi có nốt, khi dời quãng.

Trả về: `lesson`, `stopLesson`, `press`, `release`, `setShift`, `setPedal`, `setLevel`, `destroy`.

## Chế độ tập

`piano.lesson(steps, { bpm, onStep, onWrong, onDone })`. Mỗi bước là một nốt MIDI, một mảng nốt, hoặc `{ notes, auto }` với `auto` là phần máy đệm.

- Đàn tự dời quãng khi nốt nằm ngoài tầm.
- Hợp âm bấm lần lượt từng nốt cũng được, vì nhiều bàn phím không nhận hết khi giữ từ 3 phím.

Tập từ sheet của [audio-to-sheet](https://github.com/huuhung11299/audio-to-sheet):

```js
import { stepsFromScore } from './keyboard-piano.js'
const score = await (await fetch('out/score.json')).json()
piano.lesson(stepsFromScore(score, 0), { bpm: score.bpm }) // 0 tay phải, 1 tay trái, null cả hai
```

## Giới hạn

Bàn phím thường không đo được lực bấm. Chế độ tập chưa chấm nhịp nhanh chậm, chỉ kiểm đúng nốt.

## Kiểm thử

`npm install`, rồi `npm test` (cần Chrome).

Giấy phép MIT.
