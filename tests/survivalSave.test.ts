import { describe, expect, it } from 'vitest';
import { Survival } from '../src/games/survivor/game';
import { draft, PASSIVE } from '../src/games/survivor/loadout';
import { snapshot, validSurvival, restoreSurvival } from '../src/games/survivor/checkpoint';

describe('护林幸存者续玩', () => {
  it.each([180, 360])(
    '保留 %s 秒模式的战场、随机流、升级选项和实际进度',
    (duration) => {
      const game = new Survival(4, 0, duration);
      game.randomState = 12345678;
      let resumed = restoreSurvival(snapshot(game))!;
      let choices = 0;
      for (let n = 0; n < (duration + 31) * 30 && !game.finished; n++) {
        if (game.stage === 'choice') {
          choices++;
          if (game.rerolls) {
            game.reroll();
            resumed.reroll();
          }
          expect(resumed.options.map((t) => t.id)).toEqual(game.options.map((t) => t.id));
          game.choose(game.options[0].id);
          resumed.choose(resumed.options[0].id);
        }
        const x = Math.cos(game.time),
          y = Math.sin(game.time);
        game.update(1 / 30, x, y);
        resumed.update(1 / 30, x, y);
        if (!game.finished && (game.stage === 'choice' || n % 120 === 0)) {
          const data = snapshot(game);
          expect(validSurvival(data), '进度 ' + game.time).toBe(true);
          expect(JSON.stringify(snapshot(resumed))).toEqual(JSON.stringify(data));
          resumed = restoreSurvival(data)!;
          expect(JSON.stringify(snapshot(resumed))).toEqual(JSON.stringify(data));
        }
      }
      expect(choices).toBeGreaterThan(1);
      expect(game.finished).toBe(true);
      expect([resumed.score, resumed.stage, resumed.kills]).toEqual([game.score, game.stage, game.kills]);
      expect(restoreSurvival(snapshot(game))).toBeNull();
    },
    20000,
  );
  it('救援触发升级和进化冲击波后可在同帧保存，不会保留已击落的目标', () => {
    const g = new Survival(37, 2, 180);
    g.cd.fill(10);
    g.captainIn = 20;
    g.xp = g.need;
    g.cage = { x: g.x, y: g.y, bird: 7 };
    for (const e of g.enemies) {
      e.x = g.x + 49;
      e.y = g.y;
      e.hp = 1;
    }
    g.update(1 / 30, 0, 0);
    expect(g.stage).toBe('choice');
    expect(g.rescued).toEqual([7]);
    expect(g.kills).toBeGreaterThan(0);
    expect(validSurvival(snapshot(g))).toBe(true);
    const upgrade = g.opened;
    g.level = 7;
    g.levels[upgrade] = 4;
    g.levels[upgrade + PASSIVE] = 2;
    g.options = draft(g.levels, g.hp, g.random);
    const target = g.spawn(1, 25);
    g.choose(upgrade);
    expect(g.enemies).not.toContain(target);
    expect(validSurvival(snapshot(g))).toBe(true);
    expect(restoreSurvival(snapshot(g))?.kills).toBe(g.kills);
  });
  it('拒绝非法状态、假结算、越界队长和注入选项', () => {
    const g = new Survival(16);
    const s = snapshot(g);
    for (const v of [
      { ...s, leader: -1 },
      { ...s, enemies: [null] },
      { ...s, traps: [{}] },
      { ...s, stage: 'win' },
      { ...s, bossDead: true },
      { ...s, stage: 'choice', options: [6, 6, 6] },
      { ...s, state: { ...s.state, hp: 0 } },
      { ...s, state: { ...s.state, x: NaN } },
      { ...s, levels: [5, 5, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0] },
      { ...s, bolts: [{}] },
    ]) {
      expect(restoreSurvival(v)).toBeNull();
    }
  });
});
