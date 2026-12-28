// Offline atlas packing. Usage: node scripts/export-squad.mjs COVER.png ARMORY.png DISTRICTS.png
import { execFileSync } from 'node:child_process';
const [cover, guns, scenes] = process.argv.slice(2);
if (!cover || !guns || !scenes) throw Error('Pass three PNGs as recorded in docs/ART.md');
function encode(source, name, filter, quality) {
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    source,
    ...filter,
    '-c:v',
    'libwebp',
    '-quality',
    quality,
    '-compression_level',
    '6',
    'public/art/squad' + name + '.webp',
  ]);
}
encode(cover, '', ['-vf', 'scale=1080:-2:flags=lanczos'], '87');
encode(scenes, '-zones', ['-vf', 'scale=1440:960:flags=lanczos'], '84');
// Resample at cell boundaries so no stray pixels from another icon bleed in.
const cuts = [
  [0, 0, 500],
  [500, 0, 492],
  [992, 0, 544],
  [0, 512, 508],
  [508, 512, 506],
  [1014, 512, 522],
];
const tiles = cuts.map(
  ([x, y, w], i) =>
    '[in' +
    i +
    ']crop=' +
    w +
    ':512:' +
    x +
    ':' +
    y +
    ':exact=1,scale=310:310:force_original_aspect_ratio=decrease:flags=lanczos,format=rgba,pad=320:320:(ow-iw)/2:(oh-ih)/2:color=black@0[v' +
    i +
    ']',
);
const merge = '[v0][v1][v2][v3][v4][v5]xstack=inputs=6:layout=0_0|320_0|640_0|0_320|320_320|640_320';
encode(
  guns,
  '-weapons',
  ['-filter_complex', ['[0:v]split=6[in0][in1][in2][in3][in4][in5]', ...tiles, merge].join(';')],
  '91',
);
