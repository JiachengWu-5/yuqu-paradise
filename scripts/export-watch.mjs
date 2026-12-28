/**
 * Compile the extra bird portraits and scenery offline, using the PNGs from
 * docs/ART.md. Input order: eight 3×2 portrait plates, cover, three pairs of
 * panoramas, a branch sheet, and one rock sheet. Only WebP files ship.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const files = process.argv.slice(2);
if (files.length !== 14) throw Error('Expected 14 original PNGs. See docs/ART.md.');
const dir = 'public/art/';
mkdirSync(dir + 'watch', { recursive: true });
function emit(i, name, filter, quality = 88) {
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    files[i],
    '-vf',
    filter,
    '-c:v',
    'libwebp',
    '-quality',
    String(quality),
    '-compression_level',
    '6',
    dir + name + '.webp',
  ]);
}
for (let i = 0; i < 8; i++) emit(i, 'birds-' + (i + 4), 'scale=864:576:flags=lanczos', 91);
emit(8, 'watch', 'scale=518:-2:flags=lanczos');
for (let j = 0; j < 6; j++) {
  emit(
    9 + (j >> 1),
    'watch/view-' + j,
    'crop=1536:504:0:' + (4 + (j % 2) * 512) + ',scale=1344:-2:flags=lanczos',
    87,
  );
}
for (let j = 0; j < 3; j++)
  emit(
    12,
    'watch/limb-' + j,
    'crop=1536:328:0:' + [50, 374, 690][j] + ':exact=1,scale=1080:-2:flags=lanczos',
    88,
  );
for (let j = 0; j < 3; j++)
  emit(
    13,
    'watch/rock-' + j,
    'crop=1536:312:0:' + [40, 371, 702][j] + ':exact=1,scale=1080:-2:flags=lanczos',
    88,
  );
