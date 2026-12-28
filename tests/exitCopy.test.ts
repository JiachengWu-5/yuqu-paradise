import { describe, expect, it } from 'vitest';
import { exitCopy } from '../src/ui/gameRegistry';

describe('exit confirmation copy', () => {
  it('tells 护羽行动 players that a saved migration can be resumed', () => {
    expect(exitCopy('squad', { squadCheckpoint: true })).toContain('继续迁徙');
    expect(exitCopy('squad', { squadCheckpoint: false })).toContain('本局进度将结束');
  });

  it('mentions local resume for games that keep a mid-run save', () => {
    expect(exitCopy('redfive')).toContain('本机存档');
    expect(exitCopy('ranger')).toContain('本机存档');
    expect(exitCopy('meadow', { runSave: true })).toContain('本机存档');
    expect(exitCopy('plump', { runSave: true })).toContain('本机存档');
    expect(exitCopy('arkbirds', { runSave: true })).toContain('本机存档');
    expect(exitCopy('watch')).toContain('相册');
  });
});
