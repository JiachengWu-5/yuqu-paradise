// Offline compression for the 3.1 vertical, three-scene illustration sheets.
// The two original PNGs stay outside public/ and are never shipped.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const src = process.argv[2] || 'dist-apk/review31/art';
const layout = { grounds: ['garden', 'shore', 'canopy'], meadows: ['dusk', 'azure', 'lotus'] };
for (const [name, out] of Object.entries(layout)) {
  if (process.argv[3] && process.argv[3] !== name) continue;
  const file = join(src, name + '.png');
  const [w, h] = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file],
    { encoding: 'utf8' },
  )
    .trim()
    .split(',')
    .map(Number);
  if (Math.abs(w / h - 0.75) > 0.04) throw Error('Expected 3 stacked panoramas in a portrait sheet');
  const band = Math.floor(h / 3);
  for (const [i, target] of out.entries()) {
    const filter = 'crop=' + [w - 2, band - 10, 1, i * band + 5].join(':') + ':exact=1';
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-y',
      '-i',
      file,
      '-vf',
      filter,
      '-c:v',
      'libwebp',
      '-q:v',
      '87',
      '-compression_level',
      '6',
      'public/art/' + target + '.webp',
    ]);
  }
}

if (!process.argv[3] || process.argv[3] === 'prizes') {
  const file = join(src, 'prizes.png');
  const rects = [
    [22, 20, 398],
    [430, 20, 398],
    [844, 20, 398],
    [20, 423, 398],
    [428, 423, 398],
    [842, 423, 398],
    [20, 834, 398],
    [428, 834, 398],
    [842, 834, 398],
  ];
  for (const [i, [x, y, side]] of rects.entries()) {
    const target = i === 8 ? 'trophy' : 'gem-' + i;
    const size = i === 8 ? 300 : 156;
    const vf =
      'crop=' + [side, side, x, y].join(':') + ':exact=1,scale=' + size + ':' + size + ':flags=lanczos';
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-y',
      '-i',
      file,
      '-vf',
      vf,
      '-c:v',
      'libwebp',
      '-quality',
      '91',
      '-compression_level',
      '6',
      'public/art/' + target + '.webp',
    ]);
  }
}
