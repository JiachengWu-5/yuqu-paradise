/** Offline portrait packing. Four transparent identification plates, 3 x 2 each. */
import { execFileSync } from 'node:child_process';
const source = process.argv.slice(2);
if (source.length !== 4) throw Error('Pass 4 bird plates. See docs/ART.md.');
// The night heron's bill extends past the nominal panel boundary.
const pages = [
  [[0, 554, 1024, 1536], [0, 536, 1024, 1536], 511],
  [[0, 515, 1028, 1536], [0, 515, 1028, 1536], 509],
  [[0, 506, 1030, 1536], [0, 514, 1019, 1536], 499],
  [[0, 501, 1008, 1536], [0, 503, 987, 1536], 498],
];
for (const [i, file] of source.entries()) {
  const [top, bottom, h] = pages[i];
  const cuts = [0, 1, 2, 3, 4, 5].map((k) => {
    const limits = k < 3 ? top : bottom;
    const col = k % 3;
    const w = limits[col + 1] - limits[col];
    const box = [w, k < 3 ? h : 1024 - h, limits[col], k < 3 ? 0 : h].join(':');
    return (
      '[p' +
      k +
      ']crop=' +
      box +
      ':exact=1,scale=280:280:force_original_aspect_ratio=decrease:flags=lanczos,format=rgba,pad=288:288:(ow-iw)/2:(oh-ih)/2:color=black@0[v' +
      k +
      ']'
    );
  });
  const layout = '[v0][v1][v2][v3][v4][v5]xstack=inputs=6:layout=0_0|288_0|576_0|0_288|288_288|576_288';
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    file,
    '-filter_complex',
    ['[0:v]split=6[p0][p1][p2][p3][p4][p5]', ...cuts, layout].join(';'),
    '-c:v',
    'libwebp',
    '-quality',
    '91',
    '-compression_level',
    '6',
    'public/art/birds-' + i + '.webp',
  ]);
}
