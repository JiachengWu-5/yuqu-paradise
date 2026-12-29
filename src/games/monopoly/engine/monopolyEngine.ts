import { speciesNames } from '../../birds/species';
/**
 * Wetland stewardship (湿地大亨) pure state machine.
 */
import {
  CHANCE_CARDS,
  DESTINY_CARDS,
  MONOPOLY_ITEMS,
  MONOPOLY_TILES,
  type DistrictId,
  type EventCard,
  type MonopolyItemType,
} from './boardData';

export type MonopolyPersonality = 'human' | 'aggressive' | 'builder' | 'trickster';

export interface MonopolyPlayer {
  readonly id: number;
  readonly bird?: number;
  readonly name: string;
  readonly title: string;
  readonly color: string;
  readonly avatar: string;
  readonly personality: MonopolyPersonality;
  cash: number;
  position: number;
  jailTurns: number;
  rentFreeShield: boolean;
  doubleDiceReady: boolean;
  pendingRemoteDice: number; // 0 = none, 1..6 = forced next roll
  items: Record<MonopolyItemType, number>;
  bankrupt: boolean;
}

export interface PropertyState {
  owner: number | null;
  level: 0 | 1 | 2 | 3; // 认护点、巡护站、救护站、保护区
  mortgaged: boolean;
}

export type MonopolyTurnPhase =
  | 'pre_roll'
  | 'await_buy'
  | 'await_upgrade'
  | 'await_airport'
  | 'await_shop'
  | 'await_roadblock_target'
  | 'await_demolish_target'
  | 'await_card_ack'
  | 'finished';

export interface MonopolyState {
  turnNumber: number;
  maxTurns: number;
  currentPlayer: number;
  turnPhase: MonopolyTurnPhase;
  lastDice: number[];
  jackpot: number;
  players: MonopolyPlayer[];
  properties: Record<number, PropertyState>;
  roadblocks: number[]; // tile indices with active roadblocks
  activeCard: { kind: 'chance' | 'destiny'; card: EventCard } | null;
  lastEvent: string;
  lastVfx: { kind: 'jackpot' | 'burst' | 'capture' | 'bomb' | 'card_slap'; title: string; sub?: string } | null;
  log: string[];
  winnerId: number | null;
  matchId: number;
  season: SeasonId;
  lake?: { restored:number; lastTurn:number };
}

export type SeasonId = '春' | '夏' | '秋' | '冬';
export const SEASONS: readonly SeasonId[] = ['春', '夏', '秋', '冬'];
export const SEASON_RULES: Record<SeasonId, string> = {
  春: '修缮八折',
  夏: '水乡翻倍',
  秋: '起点双薪',
  冬: '水乡冰滑+2',
};
const WATER_DISTRICTS = new Set(['jiangnan', 'lingnan', 'gudu', 'binhai']);

export function isIceTile(tileIndex: number): boolean {
  const tile = MONOPOLY_TILES[tileIndex];
  return Boolean(tile?.district && WATER_DISTRICTS.has(tile.district));
}

export function seasonOf(turnNumber: number): SeasonId {
  return SEASONS[Math.floor(Math.max(0, turnNumber - 1) / 4) % 4];
}

export function upgradeCostOf(s: MonopolyState, tileIndex: number): number {
  const base = MONOPOLY_TILES[tileIndex]?.upgradeCost ?? 0;
  return seasonOf(s.turnNumber) === '春' ? Math.round(base * 0.8) : base;
}

export function sanctuaryCount(s: MonopolyState, ownerId: number): number {
  return Object.values(s.properties).filter((p) => p.owner === ownerId && p.level === 3 && !p.mortgaged).length;
}

const DEFAULT_ITEMS = (): Record<MonopolyItemType, number> => ({
  remote_dice: 0,
  roadblock: 0,
  rent_free: 0,
  demolish: 0,
  equalize: 0,
  double_dice: 0,
});

export function createMonopolyState(maxTurns = 40, matchId = 1): MonopolyState {
  const players: MonopolyPlayer[] = [
    {
      id: 0,
      name: '夜鹭(我)',
      title: '护鸟员',
      color: '#f59e0b',
      avatar: '🦁',
      personality: 'human',
      cash: 15000,
      position: 0,
      jailTurns: 0,
      rentFreeShield: false,
      doubleDiceReady: false,
      pendingRemoteDice: 0,
      items: { ...DEFAULT_ITEMS(), remote_dice: 1, rent_free: 1 },
      bankrupt: false,
    },
    {
      id: 1,
      name: '红耳鹎',
      title: '激进扩张',
      color: '#ef4444',
      avatar: '🐯',
      personality: 'aggressive',
      cash: 15000,
      position: 0,
      jailTurns: 0,
      rentFreeShield: false,
      doubleDiceReady: false,
      pendingRemoteDice: 0,
      items: { ...DEFAULT_ITEMS(), roadblock: 1 },
      bankrupt: false,
    },
    {
      id: 2,
      name: '八哥',
      title: '稳健布局',
      color: '#3b82f6',
      avatar: '🦉',
      personality: 'builder',
      cash: 15000,
      position: 0,
      jailTurns: 0,
      rentFreeShield: false,
      doubleDiceReady: false,
      pendingRemoteDice: 0,
      items: { ...DEFAULT_ITEMS(), rent_free: 1 },
      bankrupt: false,
    },
    {
      id: 3,
      name: '翠鸟',
      title: '道具搅局',
      color: '#22c55e',
      avatar: '🦊',
      personality: 'trickster',
      cash: 15000,
      position: 0,
      jailTurns: 0,
      rentFreeShield: false,
      doubleDiceReady: false,
      pendingRemoteDice: 0,
      items: { ...DEFAULT_ITEMS(), demolish: 1, remote_dice: 1 },
      bankrupt: false,
    },
  ];

  const properties: Record<number, PropertyState> = {};
  for (const t of MONOPOLY_TILES) {
    if (t.kind === 'property') {
      properties[t.index] = { owner: null, level: 0, mortgaged: false };
    }
  }

  return {
    turnNumber: 1,
    maxTurns,
    currentPlayer: 0,
    turnPhase: 'pre_roll',
    lastDice: [],
    jackpot: 2000,
    players,
    properties,
    roadblocks: [],
    activeCard: null,
    season: '春',
    lastEvent: '保护站开张，每队经费 ¥15,000',
    lastVfx: null,
    log: ['第1回合开始，请夜鹭(我)掷骰子！'],
    winnerId: null,
    matchId,
  };
}

export const LAKE_TARGET=90;
export function lakeHealth(s:MonopolyState){
  if(!s.lake)return 0;
  let total=42+s.lake.restored-3*Math.floor(Math.min(s.turnNumber,25)/5);
  for(const p of Object.values(s.properties)){
    if(p.mortgaged || p.owner==null)continue;
    total+=p.owner===0?6+4*p.level:-3-2*p.level;
  }
  return Math.min(100,Math.max(0,total));
}
export function createLakeDefense(matchId=1, bird=Math.floor(Math.random()*speciesNames.length)){
  const s=createMonopolyState(25,matchId);
  const me=s.players[0];
  s.players=[{...me,bird,name:speciesNames[bird],items:{...me.items,demolish:2,remote_dice:2}},
    {...s.players[1],name:'开发商',title:'违规填湖',personality:'aggressive'}];
  s.lake={restored:0,lastTurn:0};
  s.log=[s.lastEvent='护湖保卫战 · 25 回合内生态达 90，或让开发商破产'];
  return s;
}
export function restoreWater(input:MonopolyState){
  if(!input.lake || input.currentPlayer!==0 || input.turnPhase!=='pre_roll'
    || input.lake.lastTurn===input.turnNumber || input.players[0].cash<1200)return input;
  const s=cloneState(input);
  s.players[0].cash-=1200;
  s.lake={restored:input.lake.restored+6,lastTurn:s.turnNumber};
  addLog(s,'修复浅水区，生态 +6，治理经费 −1,200');
  s.lastVfx={kind:'burst',title:'水质改善',sub:'生态 +6'};
  checkGameEnd(s);return s;
}

function cloneState(s: MonopolyState): MonopolyState {
  const properties: Record<number, PropertyState> = {};
  for (const [k, v] of Object.entries(s.properties)) {
    properties[Number(k)] = { ...v };
  }
  return {
    ...s,
    lastDice: s.lastDice.slice(),
    players: s.players.map((p) => ({ ...p, items: { ...p.items } })),
    properties,
    roadblocks: s.roadblocks.slice(),
    log: s.log.slice(),
  };
}

function addLog(s: MonopolyState, msg: string): void {
  s.lastEvent = msg;
  s.log = [msg, ...s.log].slice(0, 14);
}

export function ownsFullDistrict(s: MonopolyState, ownerId: number, district?: DistrictId): boolean {
  if (!district) return false;
  const distTiles = MONOPOLY_TILES.filter((t) => t.kind === 'property' && t.district === district);
  return distTiles.every((t) => s.properties[t.index]?.owner === ownerId && !s.properties[t.index]?.mortgaged);
}

export function computeTileRent(s: MonopolyState, tileIndex: number): number {
  const tile = MONOPOLY_TILES[tileIndex];
  const prop = s.properties[tileIndex];
  if (!tile || tile.kind !== 'property' || !prop || prop.owner === null || prop.mortgaged) return 0;
  const base = tile.rents![prop.level];
  let rent = ownsFullDistrict(s, prop.owner, tile.district) ? base * 2 : base;
  if (seasonOf(s.turnNumber) === '夏' && tile.district && WATER_DISTRICTS.has(tile.district)) rent *= 2;
  return rent;
}

export function computeNetWorth(s: MonopolyState, playerId: number): number {
  const p = s.players[playerId];
  let total = p.cash;
  for (const [idxStr, prop] of Object.entries(s.properties)) {
    if (prop.owner === playerId) {
      const tile = MONOPOLY_TILES[Number(idxStr)];
      const assetVal = (tile.price ?? 0) + prop.level * (tile.upgradeCost ?? 0);
      total += prop.mortgaged ? Math.round(assetVal * 0.5) : assetVal;
    }
  }
  return total;
}

function checkGameEnd(s: MonopolyState): boolean {
  if(s.lake){
    const health=lakeHealth(s);
    const success=!s.players[0].bankrupt && (s.players[1].bankrupt||health>=LAKE_TARGET);
    if(success || s.turnNumber>25 || !health || s.players[0].bankrupt){
      s.turnPhase='finished';
      s.winnerId=success?0:1;
      addLog(s,success?(s.players[1].bankrupt?'开发商破产，湖区得救':'生态达标，候鸟回归'):
        s.players[0].bankrupt?'治理经费耗尽':health?'25 回合已到，生态未达标':'湿地生态崩溃');
      return true;
    }
    return false;
  }
  const alive = s.players.filter((p) => !p.bankrupt);
  if (alive.length <= 1) {
    s.turnPhase = 'finished';
    s.winnerId = alive[0]?.id ?? 0;
    addLog(s, `🏆 ${s.players[s.winnerId].name} 成为最佳护鸟队！`);
    return true;
  }
  const sanctuary = alive.find((p) => sanctuaryCount(s, p.id) >= 4);
  if (sanctuary) {
    s.turnPhase = 'finished';
    s.winnerId = sanctuary.id;
    addLog(s, `🏆 ${sanctuary.name} 建成 4 处保护区，湿地全面复苏！`);
    return true;
  }
  if (s.turnNumber > s.maxTurns) {
    s.turnPhase = 'finished';
    const ranked = alive.slice().sort((a, b) => computeNetWorth(s, b.id) - computeNetWorth(s, a.id));
    s.winnerId = ranked[0].id;
    addLog(s, `🏆 ${s.maxTurns}回合结束！${ranked[0].name} 以总资产 ¥${computeNetWorth(s, ranked[0].id)} 夺冠！`);
    return true;
  }
  return false;
}

function chargeCash(s: MonopolyState, playerId: number, amount: number, godMode: boolean): number {
  const p = s.players[playerId];
  if (godMode && playerId === 0) {
    p.cash = Math.max(50000, p.cash);
    return amount;
  }
  p.cash -= amount;
  // Auto-mortgage properties if cash < 0
  if (p.cash < 0) {
    const owned = MONOPOLY_TILES.filter(
      (t) => t.kind === 'property' && s.properties[t.index].owner === playerId && !s.properties[t.index].mortgaged,
    ).sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    for (const tile of owned) {
      if (p.cash >= 0) break;
      const prop = s.properties[tile.index];
      prop.mortgaged = true;
      const refund = Math.round(((tile.price ?? 0) + prop.level * (tile.upgradeCost ?? 0)) * 0.5);
      p.cash += refund;
      addLog(s, `⚠️ ${p.name} 抵押【${tile.shortName}】回笼 ¥${refund}`);
    }
  }
  const paid = Math.max(0, amount + Math.min(0,p.cash));
  if (p.cash < 0) {
    // Bankruptcy: return all properties to market
    p.bankrupt = true;
    p.cash = 0;
    for (const prop of Object.values(s.properties)) {
      if (prop.owner === playerId) {
        prop.owner = null;
        prop.level = 0;
        prop.mortgaged = false;
      }
    }
    addLog(s, `💸 ${p.name} 经费不足，退出巡护`);
    s.lastVfx = { kind: 'bomb', title: '经费用尽', sub: `${p.name} 出局` };
  }
  return paid;
}

export function advanceTurn(input: MonopolyState): MonopolyState {
  if(input.turnPhase==='finished')return input;
  const s = cloneState(input);
  if(input.turnPhase==='await_card_ack'&&input.activeCard?.card.targetTile===24&&!input.players[0].bankrupt){
    s.activeCard=null;
    s.turnPhase='await_airport';
    addLog(s,'请选择下一个巡护点');
    return s;
  }
  s.activeCard = null;
  if (checkGameEnd(s)) return s;

  let next = (s.currentPlayer + 1) % s.players.length;
  let wrapped = next <= s.currentPlayer;
  let guard = 0;
  while (s.players[next].bankrupt && guard++ < 8) {
    next = (next + 1) % s.players.length;
    if (next === 0) wrapped = true;
  }
  if (wrapped) {s.turnNumber += 1;if(s.lake && s.turnNumber%5===0)addLog(s,'上游污染加重，湖区生态 −3')}
  s.season = seasonOf(s.turnNumber);
  s.currentPlayer = next;
  s.turnPhase = 'pre_roll';
  if (checkGameEnd(s)) return s;
  return s;
}

function resolveLandingTile(s: MonopolyState, godMode: boolean): MonopolyState {
  const p = s.players[s.currentPlayer];
  const tile = MONOPOLY_TILES[p.position];

  if (tile.kind === 'start') {
    p.cash += 500;
    addLog(s, `${p.name} 停驻起点，额外领奖 +¥500`);
    return advanceTurn(s);
  }

  if (tile.kind === 'tax') {
    const amt = tile.taxAmount ?? 800;
    const paid=chargeCash(s,p.id,amt,godMode);
    s.jackpot += paid;
    addLog(s, `${p.name} 缴纳${tile.name} ¥${paid}（转入湿地基金）`);
    return advanceTurn(s);
  }

  if (tile.kind === 'jackpot') {
    const prize = s.jackpot;
    p.cash += prize;
    s.jackpot = 1000;
    s.lastVfx = { kind: 'jackpot', title: '湿地基金', sub: `${p.name} +¥${prize}` };
    addLog(s, `🌿 ${p.name} 获得湿地基金 +¥${prize}！`);
    return advanceTurn(s);
  }

  if (tile.kind === 'jail') {
    addLog(s, `${p.name} 路过休息站，放松片刻。`);
    return advanceTurn(s);
  }

  if (tile.kind === 'airport') {
    if (p.id === 0) {
      s.turnPhase = 'await_airport';
      addLog(s, `${p.name} 抵达巡护码头，点选下一站。`);
      return s;
    }
    // AI picks an unowned affordable property or jackpot
    const targets = MONOPOLY_TILES.filter(
      (t) => t.kind === 'property' && s.properties[t.index].owner === null && p.cash >= (t.price ?? 0) * 1.1,
    );
    const dest = targets.length > 0 ? targets[targets.length - 1].index : 16;
    p.position = dest;
    addLog(s, `🚤 ${p.name} 乘快艇抵达【${MONOPOLY_TILES[dest].shortName}】`);
    return resolveLandingTile(s, godMode);
  }

  if (tile.kind === 'shop') {
    if (p.id === 0) {
      s.turnPhase = 'await_shop';
      addLog(s, `${p.name} 进入道具商店，可按需选购道具卡！`);
      return s;
    }
    if (p.cash >= 2500) {
      p.cash -= MONOPOLY_ITEMS.roadblock.price;
      p.items.roadblock += 1;
      addLog(s, `🛍️ ${p.name} 购买了 🚧路障卡`);
    }
    return advanceTurn(s);
  }

  if (tile.kind === 'chance' || tile.kind === 'destiny') {
    const deck = tile.kind === 'chance' ? CHANCE_CARDS : DESTINY_CARDS;
    const card = deck[Math.floor(Math.random() * deck.length)];
    s.activeCard = { kind: tile.kind, card };
    applyEventCard(s, p, card, godMode);
    if (p.id === 0 && s.turnPhase !== 'finished') {
      s.turnPhase = 'await_card_ack';
      return s;
    }
    return advanceTurn(s);
  }

  // Property tile
  if (tile.kind === 'property') {
    const prop = s.properties[tile.index];
    if (prop.owner === null) {
      if (p.cash >= (tile.price ?? 0)) {
        if (p.id === 0) {
          s.turnPhase = 'await_buy';
          addLog(s, `发现栖息地【${tile.name}】¥${tile.price}，是否认护？`);
          return s;
        }
        // AI decision to buy
        const reserve = p.personality === 'aggressive' ? 200 : p.personality === 'builder' ? 900 : 1200;
        if (p.cash - (tile.price ?? 0) >= reserve) {
          prop.owner = p.id;
          p.cash -= tile.price ?? 0;
          if(s.lake)addLog(s,'开发商填湖建厂 · '+tile.shortName+' · 生态 −3');
          else addLog(s, `🐦 ${p.name} 认护【${tile.name}】(-¥${tile.price})`);
          if (ownsFullDistrict(s, p.id, tile.district)) {
            s.lastVfx = { kind: 'burst', title: '栖息地连片', sub: `${p.name} 协作费翻倍` };
          }
        }
      }
      return advanceTurn(s);
    }

    if (prop.owner === p.id) {
      if (prop.mortgaged && p.cash >= Math.round((tile.price ?? 0) * 0.6)) {
        prop.mortgaged = false;
        p.cash -= Math.round((tile.price ?? 0) * 0.6);
        addLog(s, `🔓 ${p.name} 赎回【${tile.shortName}】`);
      }
      const cost = upgradeCostOf(s, tile.index);
      if (!prop.mortgaged && prop.level < 3 && p.cash >= cost) {
        if (p.id === 0) {
          s.turnPhase = 'await_upgrade';
          addLog(s, `回到认护点【${tile.name}】，可升级站点 (¥${cost})`);
          return s;
        }
        if (p.cash - cost >= (p.personality === 'builder' ? 600 : 1400)) {
          p.cash -= cost;
          prop.level = (prop.level + 1) as 0 | 1 | 2 | 3;
          if(s.lake)addLog(s,'工厂扩建 · '+tile.shortName+' · 生态 −2');
          else addLog(s, `🏗️ ${p.name} 升级【${tile.shortName}】至 Lv.${prop.level}`);
        }
      }
      return advanceTurn(s);
    }

    // Pay rent to rival!
    if (prop.mortgaged) {
      addLog(s, `${tile.shortName} 已抵押，${p.name} 免付协作费`);
      return advanceTurn(s);
    }
    const rent = computeTileRent(s, tile.index);
    const owner = s.players[prop.owner];
    if ((p.rentFreeShield) || (godMode && p.id === 0)) {
      if (p.rentFreeShield) p.rentFreeShield = false;
      addLog(s, `🛡️ ${p.name} 触发援助卡，豁免 ¥${rent} 协作费！`);
      s.lastVfx = { kind: 'card_slap', title: '援助卡!', sub: `豁免 ¥${rent}` };
      return advanceTurn(s);
    }
    const paid=chargeCash(s, p.id, rent, godMode);
    owner.cash += paid;
    addLog(s, `💰 ${p.name} 向 ${owner.name} 支付【${tile.shortName}】协作费 ¥${paid}`);
    if (!p.bankrupt && rent >= 1800) {
      s.lastVfx = { kind: 'capture', title: `跨站协作`, sub: `-¥${rent}` };
    }
    return advanceTurn(s);
  }

  return advanceTurn(s);
}

function applyEventCard(s: MonopolyState, p: MonopolyPlayer, card: EventCard, godMode: boolean): void {
  addLog(s, `📜 【${card.title}】${p.name}: ${card.desc}`);
  switch (card.effect) {
    case 'cash':
      p.cash += card.amount ?? 0;
      break;
    case 'jackpot_tax':
      s.jackpot += chargeCash(s, p.id, card.amount ?? 0, godMode);
      break;
    case 'jail':
      p.position = 8;
      p.jailTurns = 1;
      break;
    case 'gain_item':
      if (card.item) p.items[card.item] += 1;
      break;
    case 'bonus_all': {
      const per = card.amount ?? 500;
      for (const other of s.players) {
        if (other.id !== p.id && !other.bankrupt) {
          p.cash += chargeCash(s, other.id, per, godMode);
        }
      }
      break;
    }
    case 'move_to': {
      const target = card.targetTile ?? 0;
      if (target < p.position && target === 0) {
        const stipend = seasonOf(s.turnNumber) === '秋' ? 4000 : 2000;
        const bonus = sanctuaryCount(s, p.id) * 500;
        p.cash += stipend + bonus;
        if (bonus > 0) addLog(s, `🌿 ${p.name} 保护区生态分红 +¥${bonus.toLocaleString('zh-CN')}`);
      }
      p.position = target;
      if (target === 16) {
        const prize = s.jackpot;
        p.cash += prize;
        s.jackpot = 1000;
        s.lastVfx = { kind: 'jackpot', title: '湿地基金', sub: `+¥${prize}` };
      }
      break;
    }
  }
}

export function monopolyPath(
  start: number,
  dice: readonly number[],
  blocks: readonly number[],
  winter = false,
): number[] {
  const path: number[] = [];
  const steps = dice.reduce((a, b) => a + b, 0);
  let hitBlock = false;
  for (let i = 1; i <= steps; i++) {
    const tile = (start + i) % MONOPOLY_TILES.length;
    path.push(tile);
    if (blocks.includes(tile)) {
      hitBlock = true;
      break;
    }
  }
  if (winter && !hitBlock && path.length > 0 && isIceTile(path.at(-1)!)) {
    const base = path.at(-1)!;
    for (let s = 1; s <= 2; s++) {
      const next = (base + s) % MONOPOLY_TILES.length;
      if (blocks.includes(next)) break;
      path.push(next);
    }
  }
  return path;
}

export function rollMonopolyTurn(
  input: MonopolyState,
  options: { forcedDice?: number; godMode?: boolean } = {},
): MonopolyState {
  if (input.turnPhase !== 'pre_roll') return input;
  const s = cloneState(input);
  s.lastVfx = null;
  const p = s.players[s.currentPlayer];

  if (options.godMode && p.id === 0) {
    p.cash = Math.max(50000, p.cash);
  }

  if (p.jailTurns > 0) {
    s.lastDice=[];
    p.jailTurns -= 1;
    addLog(s, `🛁 ${p.name} 在休息站静养休息 1 回合`);
    return advanceTurn(s);
  }

  const diceCount = p.doubleDiceReady ? 2 : 1;
  p.doubleDiceReady = false;
  const dice: number[] = [];
  if (p.pendingRemoteDice >= 1 && p.pendingRemoteDice <= 6) {
    for(let i=0;i<diceCount;i++) dice.push(p.pendingRemoteDice);
    p.pendingRemoteDice = 0;
  } else if (options.forcedDice && options.forcedDice >= 1 && options.forcedDice <= 6 && p.id === 0) {
    for (let i = 0; i < diceCount; i++) dice.push(options.forcedDice);
  } else {
    for (let i = 0; i < diceCount; i++) dice.push(Math.floor(Math.random() * 6) + 1);
  }
  s.lastDice = dice;
  const steps = dice.reduce((a, b) => a + b, 0);

  const winter = seasonOf(s.turnNumber) === '冬';
  const path = monopolyPath(p.position, dice, s.roadblocks, winter);
  const cur = path.at(-1)!;
  const passedStart = path.includes(0);
  const block = s.roadblocks.indexOf(cur);
  const hitBlock = block >= 0;
  const slid = winter && !hitBlock && path.length > steps;
  if (hitBlock) s.roadblocks.splice(block, 1);
  p.position = cur;

  if (passedStart) {
    const stipend = seasonOf(s.turnNumber) === '秋' ? 4000 : 2000;
    const bonus = sanctuaryCount(s, p.id) * 500;
    p.cash += stipend + bonus;
    addLog(
      s,
      `💰 ${p.name} 经过起点，领取经费 +¥${stipend.toLocaleString('zh-CN')}${bonus > 0 ? ` · 保护区生态分红 +¥${bonus.toLocaleString('zh-CN')}` : ''}！`,
    );
  }
  if (hitBlock) {
    s.lastVfx = { kind: 'capture', title: '路障截停!', sub: `停在【${MONOPOLY_TILES[cur].shortName}】` };
    addLog(s, `🚧 ${p.name} 撞上路障，被迫停在【${MONOPOLY_TILES[cur].shortName}】`);
  } else if (slid) {
    addLog(s, `🎲 ${p.name} 掷出 ${dice.join('+')} (${steps}步)，❄️ 冬季冰滑至【${MONOPOLY_TILES[cur].shortName}】`);
  } else {
    addLog(s, `🎲 ${p.name} 掷出 ${dice.join('+')} (${steps}步) →【${MONOPOLY_TILES[cur].shortName}】`);
  }

  return resolveLandingTile(s, Boolean(options.godMode));
}

export function buyCurrentProperty(input: MonopolyState): MonopolyState {
  if (input.turnPhase !== 'await_buy') return input;
  const s = cloneState(input);
  const p = s.players[s.currentPlayer];
  const tile = MONOPOLY_TILES[p.position];
  const price = tile.price ?? 0;
  if (p.cash >= price && s.properties[tile.index].owner === null) {
    p.cash -= price;
    s.properties[tile.index].owner = p.id;
    addLog(s, `🐦 ${p.name} 认护【${tile.name}】(-¥${price})`);
    if (ownsFullDistrict(s, p.id, tile.district)) {
      s.lastVfx = { kind: 'burst', title: '栖息地连片', sub: '该色块协作费×2!' };
    }
  }
  return advanceTurn(s);
}

export function upgradeCurrentProperty(input: MonopolyState): MonopolyState {
  if (input.turnPhase !== 'await_upgrade') return input;
  const s = cloneState(input);
  const p = s.players[s.currentPlayer];
  const tile = MONOPOLY_TILES[p.position];
  const prop = s.properties[tile.index];
  const cost = upgradeCostOf(s, tile.index);
  if (prop.owner === p.id && prop.level < 3 && p.cash >= cost) {
    p.cash -= cost;
    prop.level = (prop.level + 1) as 0 | 1 | 2 | 3;
    const label = prop.level === 1 ? '巡护站' : prop.level === 2 ? '救护站' : '保护区';
    addLog(s, `🏗️ ${p.name} 将【${tile.shortName}】升级为 ${label}!`);
    s.lastVfx = { kind: 'burst', title: label, sub: `协作费升至 ¥${computeTileRent(s, tile.index)}` };
  }
  return advanceTurn(s);
}

export function airportFlyTo(input: MonopolyState, tileIndex: number, godMode = false): MonopolyState {
  if (input.turnPhase !== 'await_airport' || !Number.isInteger(tileIndex) || !MONOPOLY_TILES[tileIndex] || MONOPOLY_TILES[tileIndex].kind==='airport') return input;
  const s = cloneState(input);
  const p = s.players[s.currentPlayer];
  p.position = tileIndex;
  addLog(s, `🚤 ${p.name} 抵达【${MONOPOLY_TILES[tileIndex].name}】!`);
  return resolveLandingTile(s, godMode);
}

export function buyShopItem(input: MonopolyState, item: MonopolyItemType): MonopolyState {
  if (input.turnPhase !== 'await_shop') return input;
  const s = cloneState(input);
  const p = s.players[s.currentPlayer];
  const meta = MONOPOLY_ITEMS[item];
  if (p.cash >= meta.price) {
    p.cash -= meta.price;
    p.items[item] += 1;
    addLog(s, `🛍️ ${p.name} 购入 ${meta.icon}${meta.name}`);
  }
  return s;
}

export function useMonopolyItem(
  input: MonopolyState,
  item: MonopolyItemType,
  param?: number,
): MonopolyState {
  const s = cloneState(input);
  const p = s.players[s.currentPlayer];
  const placing = (item==='roadblock' && s.turnPhase==='await_roadblock_target')
    || (item==='demolish' && s.turnPhase==='await_demolish_target');
  if (p.items[item] <= 0 || (s.turnPhase !== 'pre_roll' && !placing)) return input;
  if (param!==undefined && (!Number.isInteger(param)||param<0||param>=MONOPOLY_TILES.length)) return input;
  if ((item==='remote_dice'&&p.pendingRemoteDice) || (item==='rent_free'&&p.rentFreeShield)
    || (item==='double_dice'&&p.doubleDiceReady)) return input;
  s.lastVfx=null;

  if (item === 'remote_dice') {
    if (param && param >= 1 && param <= 6) {
      p.items.remote_dice -= 1;
      p.pendingRemoteDice = param;
      addLog(s, `🎯 ${p.name} 启用遥控骰子，已锁定 ${param} 点！`);
    }
    return s;
  }
  if (item === 'rent_free') {
    p.items.rent_free -= 1;
    p.rentFreeShield = true;
    addLog(s, `🛡️ ${p.name} 激活援助卡！`);
    return s;
  }
  if (item === 'double_dice') {
    p.items.double_dice -= 1;
    p.doubleDiceReady = true;
    addLog(s, `⚡ ${p.name} 使用双倍骰子，本回合双骰冲刺！`);
    return s;
  }
  if (item === 'equalize') {
    p.items.equalize -= 1;
    const alive = s.players.filter((x) => !x.bankrupt);
    const avg = Math.round(alive.reduce((a, b) => a + b.cash, 0) / alive.length);
    alive.forEach((x) => {
      x.cash = avg;
    });
    s.lastVfx = { kind: 'burst', title: '互助卡!', sub: `全员现金平分为 ¥${avg}` };
    addLog(s, `⚖️ ${p.name} 使用互助卡！全员现金平均为 ¥${avg}`);
    return s;
  }
  if (item === 'roadblock') {
    if (param !== undefined && param >= 0 && param < 32) {
      if (s.roadblocks.includes(param)) return input;
      p.items.roadblock -= 1;
      s.roadblocks.push(param);
      s.turnPhase = 'pre_roll';
      addLog(s, `🚧 ${p.name} 在【${MONOPOLY_TILES[param].shortName}】布下路障！`);
    } else {
      s.turnPhase = 'await_roadblock_target';
      addLog(s, `🚧 请点击棋盘上任意格子放置路障`);
    }
    return s;
  }
  if (item === 'demolish') {
    if (param!==undefined && (s.properties[param]?.owner==null || s.properties[param].owner===p.id)) return input;
    if (param!==undefined) {
      const prop = s.properties[param];
      p.items.demolish -= 1;
      if (prop.level > 0) {
        prop.level = (prop.level - 1) as 0 | 1 | 2 | 3;
        addLog(s, `📋 ${p.name} 复查后，【${MONOPOLY_TILES[param].shortName}】降了一级`);
      } else {
        prop.owner = null;
        prop.mortgaged = false;
        addLog(s, `📋 ${p.name} 复查后，【${MONOPOLY_TILES[param].shortName}】恢复待认护状态`);
      }
      s.turnPhase = 'pre_roll';
      s.lastVfx = { kind: 'card_slap', title: '复查完成', sub: MONOPOLY_TILES[param].shortName };
      if(s.lake)checkGameEnd(s);
    } else {
      s.turnPhase = 'await_demolish_target';
      addLog(s, `📋 请选择要复查的对手站点`);
    }
    return s;
  }
  return s;
}

export function grantAllMonopolyItems(input: MonopolyState): MonopolyState {
  const s = cloneState(input);
  const p = s.players[0];
  p.items.remote_dice += 2;
  p.items.roadblock += 2;
  p.items.rent_free += 2;
  p.items.demolish += 2;
  p.items.equalize += 1;
  p.items.double_dice += 2;
  p.cash += 10000;
  addLog(s, `⚡ 修改器生效：已补满全套道具卡并 +¥10,000！`);
  return s;
}
