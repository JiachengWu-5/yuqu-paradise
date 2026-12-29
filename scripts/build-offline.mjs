import { createHash } from 'node:crypto';
import { mkdir, copyFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const dir = 'dist';
// Keep the retired wardrobe and its local source library out of both the
// installable PWA and the Android package. Only shipped files enter precache.
const retired = [
  'dressup',
  'art/wardrobe',
  'art/bricks.webp',
  'art/looks',
  ...[
    'crystal',
    'orchard',
    'sky',
    'camp',
    'maple',
    'dressup',
    'studio',
    'sakura',
    'paris',
    'redcarpet',
    'beach',
    'starlight',
    'wetlands',
    'birdtrail',
  ].map((n) => 'art/' + n + '.webp'),
];
async function copyActive(part = '') {
  for (const entry of await readdir(join('public', part), { withFileTypes: true })) {
    const rel = part + entry.name;
    if (retired.includes(rel)) continue;
    const output = join(dir, rel);
    if (entry.isDirectory()) {
      await mkdir(output, { recursive: true });
      await copyActive(rel + '/');
    } else if (entry.isFile()) {
      await copyFile(join('public', rel), output);
    }
  }
}
await copyActive();
const hash = createHash('sha256');
async function walk(part = '') {
  const paths = [];
  for (const entry of await readdir(join(dir, part), { withFileTypes: true })) {
    const rel = part + entry.name;
    if (entry.isDirectory()) paths.push(...(await walk(rel + '/')));
    else if (entry.isFile() && rel !== 'sw.js') paths.push('./' + rel);
  }
  return paths;
}
const files = (await walk()).sort();
for (const rel of files) {
  if (retired.some((item) => rel === './' + item || rel.startsWith('./' + item + '/')))
    throw Error('Unwanted legacy asset: ' + rel);
}

const source = await readFile('public/sw.js', 'utf8');
hash.update(source);
let bytes = 0;
for (const rel of files) {
  const content = await readFile(join(dir, rel));
  hash.update(rel).update(content);
  bytes += content.byteLength;
}
const version = 'v32-' + hash.digest('hex').slice(0, 16);
const required = [
  './index.html',
  './opening.json',
  ...(
    'doudizhu redfive mahjong uno xiangqi ranger spider match3 lianliankan trio ' +
    'ludo monopoly watch squad flap blaster slice tower meadow plump arkbirds rookery survivor chess'
  )
    .split(' ')
    .map((n) => './art/' + n + '.webp'),
  './calls/credits.json',
  ...['marsh', 'trail', 'flight', 'orbit', 'wings', 'drops'].map((n) => './audio/' + n + '.mp3'),
  ...[
    'field-camp',
    'field-maple',
    'field-shore',
    'squad-weapons',
    'sanctuary',
    'dusk',
    'azure',
    'lotus',
    'canopy',
    'garden',
    'shore',
  ].map((n) => './art/' + n + '.webp'),
  ...Array.from({ length: 72 }, (_, i) => './calls/' + String(i).padStart(2, '0') + '.mp3'),
  './art/mascot.webp',
  './art/plump-birds.webp',
  './art/forest-floor.webp',
  ...['ark-pass','meadow-turf','intruders','rookery-ford','chess-flock'].map((name) => './art/' + name + '.webp'),
  './chess-js-license.txt',
  ...Array.from({ length: 6 }, (_, i) => './art/profile-' + i + '.webp'),
  ...Array.from({ length: 5 }, (_, i) => './art/soar-' + (i+1) + '.webp'),
  ...Array.from({ length: 12 }, (_, i) => './art/birds-' + i + '.webp'),
  ...Array.from({ length: 6 }, (_, i) => './art/watch/view-' + i + '.webp'),
];
for (const path of required) {
  if (!files.includes(path)) throw new Error('Missing offline asset: ' + path);
}
if (!source.includes('__QINGYI_VERSION__') || !source.includes('/*__QINGYI_FILES__*/[]')) {
  throw new Error('The service worker no longer contains version and file list placeholders');
}
const worker = source
  .replace('__QINGYI_VERSION__', version)
  .replace('/*__QINGYI_FILES__*/[]', JSON.stringify(files));
await writeFile(join(dir, 'sw.js'), worker);
console.log(
  'Offline cache ' + version + ' · ' + files.length + ' assets · ' + (bytes / 1048576).toFixed(2) + ' MiB',
);
