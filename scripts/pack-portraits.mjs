// Cards and animated play share the same field guide palette. Original art is
// kept out of the APK. Regenerate compressed in-game atlases from the source PNGs.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
const src = process.argv[2] ?? 'dist-apk/review31/art';
function encode(source, filter, stem, quality = 89) {
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-nostdin',
    '-y',
    '-i',
    join(src, source + '.png'),
    '-vf',
    filter,
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-quality',
    String(quality),
    'public/art/' + stem + '.webp',
  ]);
}
encode('peopleA', 'scale=1152:768:flags=lanczos', 'wardens', 88);
encode('peopleB', 'scale=1152:768:flags=lanczos', 'rivals', 88);
encode('plumage', 'scale=960:640:flags=lanczos', 'squad-weapons', 91);
encode('orbit31', 'scale=1440:-2:flags=lanczos', 'orbit', 87);
for (let n = 0; n < 6; n++) {
  encode(
    'sky',
    'crop=iw/3:ih/2:iw/3*' + (n % 3) + ':ih/2*' + Math.floor(n / 3) + ',scale=272:272:flags=lanczos',
    'space-' + n,
    91,
  );
}
for (const [row, id] of ['shore', 'maple', 'camp'].entries()) {
  encode('habitats', 'crop=iw:ih/3-8:0:ih/3*' + row + '+4', 'field-' + id, 87);
}
