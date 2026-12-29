import { describe, it, expect } from 'vitest';
import {
  advanceTurn,
  buyCurrentProperty,
  createLakeDefense,
  lakeHealth,
  restoreWater,
  rollMonopolyTurn,
  useMonopolyItem,
} from '../src/games/monopoly/engine/monopolyEngine';
describe('护湖保卫战', () => {
  it('开发占地会减生态，治理限掷骰前一次，复查可恢复', () => {
    const a = createLakeDefense(8, 13);
    expect(a.players.length).toBe(2);
    expect(lakeHealth(a)).toBe(42);
    const b = restoreWater(a);
    expect(lakeHealth(b)).toBe(48);
    expect(lakeHealth(a)).toBe(42);
    expect(restoreWater(b)).toBe(b);
    const c = buyCurrentProperty(rollMonopolyTurn(b, { forcedDice: 1 }));
    expect(c.currentPlayer).toBe(1);
    expect(restoreWater(c)).toBe(c);
    expect(lakeHealth(c)).toBe(54);
    c.players[1].pendingRemoteDice = 3;
    const d = rollMonopolyTurn(c);
    expect(lakeHealth(d)).toBe(51);
    expect(lakeHealth(useMonopolyItem(d, 'demolish', 3))).toBe(54);
  });
  it('按生态、任意一方破产或 25 回合期限结算', () => {
    const a = createLakeDefense();
    a.lake!.restored = 42;
    expect(restoreWater(a).winnerId).toBe(0);
    a.lake!.restored = 0;
    a.players[1].bankrupt = true;
    expect(advanceTurn(a).winnerId).toBe(0);
    a.players[1].bankrupt = false;
    a.players[0].bankrupt = true;
    expect(advanceTurn(a).winnerId).toBe(1);
    let c = createLakeDefense();
    for (let i = 1; i <= 49; i++) c = advanceTurn(c);
    expect(c.turnNumber).toBe(25);
    expect(c.turnPhase).toBe('pre_roll');
    expect(lakeHealth(c)).toBe(27);
    expect(advanceTurn(c).winnerId).toBe(1);
  });
});
