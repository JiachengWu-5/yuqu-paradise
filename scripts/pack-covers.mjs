// Slice the six-panel print illustrations for the shelf, keeping the interior
// of each cell clear of any pixels shared with the adjacent scene.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const src = process.argv[2] ?? 'dist-apk/review31/art';
const sheets = [
  'doudizhu mahjong uno xiangqi ranger spider',
  'match3 lianliankan trio ludo monopoly watch',
  'squad flap blaster slice retired tower',
];
function encode(file, filter, id, q) {
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-nostdin',
    '-y',
    '-i',
    join(src, file + '.png'),
    '-vf',
    filter,
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-quality',
    String(q),
    'public/art/' + id + '.webp',
  ]);
}
for (const [n, list] of sheets.entries()) {
  const name = 'atlas' + 'ABC'[n];
  list.split(' ').forEach((game, k) => {
    if (game === 'retired' || game === 'blaster') return;
    const x = k % 2,
      y = Math.floor(k / 2);
    encode(
      name,
      'crop=iw/2-8:ih/3-8:iw/2*' + x + '+4:ih/3*' + y + '+4,scale=544:272:flags=lanczos',
      game,
      88,
    );
  });
}
// Two standalone compositions replace the retired cells on sheet C.
// The myna has one raised wing on each side of its helmet.
encode('redfive', 'scale=544:272:flags=lanczos', 'redfive', 89);
// Also used as the large launch poster, including on tablets.
encode('blaster', 'scale=1088:544:flags=lanczos', 'blaster', 88);
encode('brand31', 'scale=768:768:flags=lanczos', 'mascot', 92);
await import('./export-icons.mjs');
