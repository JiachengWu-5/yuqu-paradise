// The lower ship is wider than one third of the original 1536 × 1024 transparent sheet.
import { execFileSync } from 'node:child_process';
const src = process.argv[2];
if (!src) throw new Error('Pass the path of the myna, drones and birdcage sheet.');
const cuts = [
  [0, 0, 524, 502],
  [524, 0, 483, 502],
  [1007, 0, 529, 502],
  [0, 502, 454, 522],
  [454, 502, 625, 522],
  [1079, 502, 457, 522],
];
for (const [i, [x, y, w, h]] of cuts.entries()) {
  const filter =
    'crop=' +
    [w, h, x, y].join(':') +
    ':exact=1,' +
    (i === 0 ? 'hflip,' : '') +
    'scale=246:246:force_original_aspect_ratio=decrease:flags=lanczos,format=rgba,pad=252:252:(ow-iw)/2:(oh-ih)/2:color=black@0';
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    src,
    '-vf',
    filter,
    '-quality',
    '90',
    'public/art/space-' + i + '.webp',
  ]);
}
