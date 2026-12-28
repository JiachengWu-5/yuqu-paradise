/** Scale the night heron illustration into the web and Android icon sizes. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const source = 'public/art/mascot.webp';
function icon(file, side, ratio = 1) {
  const size = Math.round(side * ratio);
  const filter =
    'scale=' +
    size +
    ':' +
    size +
    ':flags=lanczos,format=rgb24,pad=' +
    side +
    ':' +
    side +
    ':(ow-iw)/2:(oh-ih)/2:color=0xf8bc76';
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', source, '-vf', filter, '-frames:v', '1', file]);
}
for (const size of [180, 192, 512]) icon('public/icons/icon-' + size + '.png', size);
const base64 = readFileSync('public/icons/icon-192.png').toString('base64');
writeFileSync(
  'public/icons/icon.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><image width="192" height="192" href="data:image/png;base64,' +
    base64 +
    '"/></svg>\n',
);
for (const [density, scale] of [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
]) {
  const prefix = 'android/app/src/main/res/mipmap-' + density + '/ic_launcher';
  icon(prefix + '.png', scale * 48);
  icon(prefix + '_round.png', scale * 48);
  icon(prefix + '_foreground.png', scale * 108, 0.73);
}
