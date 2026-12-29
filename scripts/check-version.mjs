import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function checkProjectVersions({ packageJson, gradle, readme, html, manifest }) {
  const errors = [];
  const pkg = JSON.parse(packageJson);
  const version = String(pkg.version ?? '');
  const gradleName = /versionName\s+"([^"]+)"/.exec(gradle)?.[1] ?? '';
  const gradleCode = Number(/versionCode\s+(\d+)/.exec(gradle)?.[1] ?? NaN);
  const gameCount = 24;

  if (!/^\d+\.\d+\.\d+$/.test(version)) errors.push('package.json version is not semver');
  if (gradleName !== version) errors.push(`Gradle versionName ${gradleName} != package.json ${version}`);
  if (!Number.isInteger(gradleCode) || gradleCode < 1) errors.push('Gradle versionCode is missing');
  if (!readme.includes(version)) errors.push(`README.md does not mention version ${version}`);
  if (!readme.includes(`${gameCount} 款`) && !readme.includes(`${gameCount}款`)) {
    errors.push(`README.md does not mention ${gameCount} games`);
  }
  let web = {};
  try {
    web = JSON.parse(manifest);
  } catch {
    errors.push('public/manifest.webmanifest is not valid JSON');
  }
  const fields = [
    ['index.html <title>', /<title[^>]*>([^<]*)<\/title>/i.exec(html ?? '')?.[1]],
    ['manifest.webmanifest name', web?.name],
    ['manifest.webmanifest description', web?.description],
  ];
  for (const [name, value] of fields) {
    const mentions = [...String(value ?? '').matchAll(/(\d+)\s*款/g)];
    if (!mentions.length || mentions.some(m => Number(m[1]) !== gameCount)) {
      errors.push(name + ' must match ' + gameCount + ' games');
    }
  }
  if ([...readme.matchAll(/(\d+)\s*款(?:离线)?(?:小)?游戏/g)].some(m => Number(m[1]) !== gameCount)) {
    errors.push('README.md still mentions a different game count');
  }
  if (!readme.includes(`羽趣乐园-${version}.apk`) && !readme.includes(`${version}.apk`)) {
    errors.push(`README.md does not mention the ${version} APK name`);
  }
  return { version, versionCode: gradleCode, gameCount, errors };
}

function main() {
  const result = checkProjectVersions({
    packageJson: readFileSync('package.json', 'utf8'),
    gradle: readFileSync('android/app/build.gradle', 'utf8'),
    readme: readFileSync('README.md', 'utf8'),
    html: readFileSync('index.html', 'utf8'),
    manifest: readFileSync('public/manifest.webmanifest', 'utf8'),
  });
  if (result.errors.length) {
    console.error(result.errors.join('\n'));
    process.exit(1);
  }
  console.log(`version ${result.version} · ${result.gameCount} games · versionCode ${result.versionCode}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
