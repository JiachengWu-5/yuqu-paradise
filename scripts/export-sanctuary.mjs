/** Pack the original artwork into small local WebP textures. See docs/ART.md. */
import { execFileSync } from 'node:child_process';
const [strip, actors, first, second, rivals] = process.argv.slice(2);
if (!strip || !actors || !first || !second || !rivals)
  throw Error('Pass cover strip, character plate, two icon plates, and rival plate.');
function webp(file, name, filter, q = '88') {
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    file,
    '-vf',
    filter,
    '-c:v',
    'libwebp',
    '-quality',
    q,
    '-compression_level',
    '6',
    'public/art/' + name + '.webp',
  ]);
}
for (const [i, key] of ['trio', 'ranger', 'flap'].entries()) {
  webp(strip, key, 'crop=506:1012:' + (512 * i + 3) + ':6:exact=1,scale=420:840:flags=lanczos');
}
webp(actors, 'wardens', 'scale=1152:768:flags=lanczos', '91');
webp(rivals, 'rivals', 'scale=1152:768:flags=lanczos', '91');
const icons = [
  'doudizhu',
  'spider',
  'match3',
  'lianliankan',
  'ludo',
  'monopoly',
  'blaster',
  'slice',
  null,
  'tower',
  'mascot',
  'trophy',
];
for (const [i, key] of icons.entries()) {
  if (!key) continue;
  const crop = [502, 502, 512 * (i % 3) + 5, 512 * (Math.floor(i / 3) % 2) + 5].join(':');
  const size = key === 'mascot' ? 512 : key === 'trophy' ? 300 : 420;
  webp(
    i < 6 ? first : second,
    key,
    'crop=' + crop + ':exact=1,scale=' + size + ':' + size + ':flags=lanczos',
  );
}
