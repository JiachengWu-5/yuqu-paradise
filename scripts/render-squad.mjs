/**
 * Optional, offline-only art build. Nothing here is included in the APK.
 * npm install --prefix dist-apk/review/render --ignore-scripts three@0.175.0 playwright-core@1.55.0
 * node scripts/render-squad.mjs  (Chrome and ffmpeg on the build machine)
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium } from '../dist-apk/review/render/node_modules/playwright-core/index.mjs';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  const three = 'dist-apk/review/render/node_modules/three/';
  const paths = {
    '/three.js': three + 'build/three.module.js',
    '/three.core.js': three + 'build/three.core.js',
    '/round.js': three + 'examples/jsm/geometries/RoundedBoxGeometry.js',
    '/models.js': 'scripts/squad-models.mjs',
  };
  await page.route('**/*', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="importmap">{"imports":{"three":"/three.js"}}</script>',
      });
    if (paths[path]) return route.fulfill({ path: paths[path], contentType: 'text/javascript' });
    return route.abort();
  });
  page.on('pageerror', (e) => console.error(e));
  await page.goto('http://localhost/');
  for (const birds of process.argv.includes('--side') ? ['side'] : [false, true, 'side']) {
    const base = birds === 'side' ? 'birdside' : birds ? 'squad-flight' : 'squad-units';
    const data = await page.evaluate(async (birds) => (await import('/models.js')).atlas(birds), birds);
    const out = 'dist-apk/review/' + base + '.png';
    writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      out,
      '-c:v',
      'libwebp',
      '-quality',
      '89',
      '-compression_level',
      '6',
      'public/art/' + base + '.webp',
    ]);
    console.log('Exported ' + base);
  }
} finally {
  await browser.close();
}
