import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

describe('version and game-count consistency', () => {
  it('matches package.json, Gradle, web metadata and README at 3.6.3 with 24 games', () => {
    const output = execFileSync('node', ['scripts/check-version.mjs'], { encoding: 'utf8' });
    expect(output).toContain('3.6.3');
    expect(output).toContain('24 games');
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
    const gradle = readFileSync('android/app/build.gradle', 'utf8');
    const readme = readFileSync('README.md', 'utf8');
    expect(pkg.version).toBe('3.6.3');
    expect(gradle).toContain('versionName "3.6.3"');
    expect(gradle).toContain('versionCode 22');
    expect(readme).toContain('24 款');
    expect(readme).toContain('羽趣乐园-3.6.3.apk');
  });
  it('rejects a stale HTML title or either stale manifest field independently', () => {
    const output = execFileSync(
      'node',
      [
        '--input-type=module',
        '-e',
        `
      import {readFileSync} from 'node:fs';
      import {checkProjectVersions} from './scripts/check-version.mjs';
      const read=path=>readFileSync(path,'utf8');
      const input={
        packageJson:read('package.json'),gradle:read('android/app/build.gradle'),
        readme:read('README.md'),html:read('index.html'),manifest:read('public/manifest.webmanifest')
      };
      const web=JSON.parse(input.manifest);
      const errors=[
        {html:input.html.replace(/24/g,'21')},
        {manifest:JSON.stringify({...web,name:'羽趣乐园 · 21 款游戏'})},
        {manifest:JSON.stringify({...web,description:'24 款，旧版还有 21 款'})},
      ].map(patch=>checkProjectVersions({...input,...patch}).errors);
      console.log(JSON.stringify(errors));
    `,
      ],
      { encoding: 'utf8' },
    );
    const failures = JSON.parse(output);
    expect(failures[0]).toEqual([expect.stringContaining('index.html <title>')]);
    expect(failures[1]).toEqual([expect.stringContaining('manifest.webmanifest name')]);
    expect(failures[2]).toEqual([expect.stringContaining('manifest.webmanifest description')]);
  });
});
