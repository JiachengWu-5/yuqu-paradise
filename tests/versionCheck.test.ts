import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

describe('version and game-count consistency', () => {
  it('matches package.json, Gradle and README at 3.5.2 with 21 games', () => {
    const output = execFileSync('node', ['scripts/check-version.mjs'], { encoding: 'utf8' });
    expect(output).toContain('3.5.2');
    expect(output).toContain('21 games');
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
    const gradle = readFileSync('android/app/build.gradle', 'utf8');
    const readme = readFileSync('README.md', 'utf8');
    expect(pkg.version).toBe('3.5.2');
    expect(gradle).toContain('versionName "3.5.2"');
    expect(gradle).toContain('versionCode 18');
    expect(readme).toContain('21 款');
    expect(readme).toContain('羽趣乐园-3.5.2.apk');
  });
});
