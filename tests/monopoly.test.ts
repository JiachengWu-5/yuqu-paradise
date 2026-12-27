import { describe, expect, it } from 'vitest';
import { MONOPOLY_TILES, tileToGridPos } from '../src/games/monopoly/engine/boardData';
import {
  buyCurrentProperty,
  computeNetWorth,
  computeTileRent,
  createMonopolyState,
  grantAllMonopolyItems,
  rollMonopolyTurn,
  upgradeCurrentProperty,
  useMonopolyItem,
} from '../src/games/monopoly/engine/monopolyEngine';

describe('Monopoly (大富翁) engine', () => {
  it('defines 32 unique perimeter tiles fitting 9x9 grid', () => {
    expect(MONOPOLY_TILES).toHaveLength(32);
    const coords = new Set<string>();
    for (const t of MONOPOLY_TILES) {
      const p = tileToGridPos(t.index);
      expect(p.row).toBeGreaterThanOrEqual(1);
      expect(p.row).toBeLessThanOrEqual(9);
      expect(p.col).toBeGreaterThanOrEqual(1);
      expect(p.col).toBeLessThanOrEqual(9);
      const key = `${p.row},${p.col}`;
      expect(coords.has(key)).toBe(false);
      coords.add(key);
    }
  });

  it('handles property buy, district x2 monopoly rent, upgrade, items, and roadblocks', () => {
    let s = createMonopolyState(40);
    s = rollMonopolyTurn(s, { forcedDice: 1 }); // land on 苏州 (1)
    expect(s.turnPhase).toBe('await_buy');
    s = buyCurrentProperty(s);
    expect(s.properties[1].owner).toBe(0);
    const soloRent = computeTileRent(s, 1);

    // Complete Jiangnan district (1 + 3)
    s.properties[3].owner = 0;
    expect(computeTileRent(s, 1)).toBe(soloRent * 2);

    // Upgrade 苏州
    s.currentPlayer = 0;
    s.turnPhase = 'await_upgrade';
    s.players[0].position = 1;
    s = upgradeCurrentProperty(s);
    expect(s.properties[1].level).toBe(1);

    // Grant items & test equalize + demolish
    s = grantAllMonopolyItems(s);
    s.currentPlayer = 0;
    s.turnPhase = 'pre_roll';
    s.players[1].cash = 1000;
    s.players[0].cash = 9000;
    s = useMonopolyItem(s, 'equalize');
    expect(s.players[0].cash).toBe(s.players[1].cash);

    s.properties[5].owner = 1;
    s.properties[5].level = 2;
    s = useMonopolyItem(s, 'demolish', 5);
    expect(s.properties[5].level).toBe(1);

    // Roadblock stops passing player on property tile 3 (no random chance card!)
    s.currentPlayer = 0;
    s.turnPhase = 'pre_roll';
    s.players[0].position = 0;
    s = useMonopolyItem(s, 'roadblock', 3);
    s = rollMonopolyTurn(s, { forcedDice: 6 });
    expect(s.players[0].position).toBe(3);
    expect(s.roadblocks).not.toContain(3);
  });

  it('simulates 25 full AI turns cleanly without getting stuck', () => {
    let s = createMonopolyState(25);
    s.players[0] = { ...s.players[0], personality: 'aggressive' };
    let guard = 0;
    while (s.turnPhase !== 'finished' && guard < 400) {
      guard++;
      if (s.turnPhase === 'pre_roll') s = rollMonopolyTurn(s);
      else if (s.turnPhase === 'await_buy') s = buyCurrentProperty(s);
      else if (s.turnPhase === 'await_upgrade') s = upgradeCurrentProperty(s);
      else s = { ...s, turnPhase: 'pre_roll', currentPlayer: (s.currentPlayer + 1) % 4 };
    }
    expect(computeNetWorth(s, 0)).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(400);
  });
});
