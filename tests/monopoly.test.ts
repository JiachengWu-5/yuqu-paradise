import { describe, expect, it } from 'vitest';
import { MONOPOLY_TILES, tileToGridPos } from '../src/games/monopoly/engine/boardData';
import {
  buyCurrentProperty, monopolyPath, advanceTurn, airportFlyTo,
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

  it('accepts a legal target after playing a card, without consuming cards on invalid targets',()=>{
    let s=grantAllMonopolyItems(createMonopolyState());
    s=useMonopolyItem(s,'roadblock');
    expect(s.turnPhase).toBe('await_roadblock_target');
    s=useMonopolyItem(s,'roadblock',4);
    expect(s.roadblocks).toEqual([4]);
    expect(s.players[0].items.roadblock).toBe(1);
    expect(useMonopolyItem(s,'roadblock',4)).toBe(s);
    s.properties[3].owner=2;
    s.properties[3].mortgaged=true;
    s=useMonopolyItem(s,'demolish');
    expect(s.turnPhase).toBe('await_demolish_target');
    for(const target of [0,2,5,-1,3.5])expect(useMonopolyItem(s,'demolish',target)).toBe(s);
    s=useMonopolyItem(s,'demolish',3);
    expect(s.properties[3]).toMatchObject({owner:null,mortgaged:false});
    expect(s.turnPhase).toBe('pre_roll');
  });

  it('respects double dice, roadblocks at start and shield stacking limits',()=>{
    expect(monopolyPath(30,[4,6],[0,2])).toEqual([31,0]);
    let s=grantAllMonopolyItems(createMonopolyState());
    s=useMonopolyItem(s,'rent_free');
    expect(useMonopolyItem(s,'rent_free')).toBe(s);
    s=useMonopolyItem(s,'remote_dice',3);
    s=useMonopolyItem(s,'double_dice');
    s=rollMonopolyTurn(s);
    expect(s.lastDice).toEqual([3,3]);
    expect(s.turnPhase).toBe('await_shop');
  });

  it('gives an airport card its destination choice exactly once',()=>{
    const s=createMonopolyState();
    s.turnPhase='await_card_ack';
    s.players[0].position=24;
    s.activeCard={kind:'chance',card:{effect:'move_to',targetTile:24,title:'机场',desc:''}};
    const airport=advanceTurn(s);
    expect(airport.turnPhase).toBe('await_airport');
    expect(airportFlyTo(airport,24)).toBe(airport);
    expect(airportFlyTo(airport,1).turnPhase).toBe('await_buy');
  });

  it('does not credit the owner more than the bankrupt visitor could pay',()=>{
    const s=createMonopolyState();
    s.properties[1].owner=2;
    s.players[0].cash=35;
    const next=rollMonopolyTurn(s,{forcedDice:1});
    expect(next.players[0].bankrupt).toBe(true);
    expect(next.players[2].cash).toBe(s.players[2].cash+35);
    expect(s.players[0].cash).toBe(35);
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
