/** Six original panoramas. Leave a few pixels between the scenes. */
import { execFileSync } from 'node:child_process';
const [src] = process.argv.slice(2);
if (!src) throw Error('Pass the 2-by-3 landscapes PNG.');
for (const [i, name] of ['lotus', 'shore', 'canopy', 'maple', 'dusk', 'camp'].entries()) {
  const box = [760, 332, 4 + 768 * (i % 2), 4 + 341 * Math.floor(i / 2)].join(':');
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    src,
    '-vf',
    'crop=' + box + ':exact=1',
    '-c:v',
    'libwebp',
    '-quality',
    '87',
    '-compression_level',
    '6',
    'public/art/' + name + '.webp',
  ]);
}
