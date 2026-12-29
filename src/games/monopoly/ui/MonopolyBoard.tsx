import type { CSSProperties } from 'react';
import {
  Banknote,
  Trees,
  CircleHelp,
  Coins,
  Dices,
  Flag,
  Gift,
  Hotel,
  MapPin,
  Sailboat,
  Receipt,
  Sparkles,
  Store,
  TrafficCone,
  X,
} from 'lucide-react';
import { BirdIcon } from '../../birds/BirdIcon';
import { speciesNames } from '../../birds/species';
import { Avatar } from '../../../ui/Tools';
import { DiceTray } from '../../../ui/DiceTable';
import { MONOPOLY_TILES, tileToGridPos, type BoardTile } from '../engine/boardData';
import {
  computeTileRent,
  isIceTile,
  SEASON_RULES,
  upgradeCostOf,
  type MonopolyState,
} from '../engine/monopolyEngine';

const Icons = {
  start: Flag,
  property: Trees,
  chance: CircleHelp,
  destiny: Sparkles,
  tax: Receipt,
  jail: Hotel,
  jackpot: Coins,
  airport: Sailboat,
  shop: Store,
};
const Features = {
  start: '经过领 2,000，停留再领 500',
  property: '',
  chance: '抽取一张机会卡',
  destiny: '抽取一张野外事件卡',
  tax: '缴纳湿地基金',
  jail: '途经休息站不用停留',
  jackpot: '领取全部湿地基金',
  airport: '乘船前往任意其他格',
  shop: '购买道具，本局可用',
};
export const levels = ['认护点', '巡护站', '救护站', '保护区'];
export const playerColors = ['#ffc856', '#ff6b74', '#61c1ff', '#67e5af'];
export const cash = (amount: number) => '¥' + amount.toLocaleString('en-US');
export const plain = (s: string) => s.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
export const targeting = (s: MonopolyState) =>
  s.turnPhase === 'await_airport' ||
  s.turnPhase === 'await_roadblock_target' ||
  s.turnPhase === 'await_demolish_target';

function allowed(state: MonopolyState, t: BoardTile) {
  if (state.turnPhase === 'await_airport') return t.kind !== 'airport';
  if (state.turnPhase === 'await_roadblock_target') return !state.roadblocks.includes(t.index);
  if (state.turnPhase === 'await_demolish_target')
    return state.properties[t.index]?.owner != null && state.properties[t.index].owner !== 0;
  return true;
}

function Details({ state, tile, onClose }: { state: MonopolyState; tile: BoardTile; onClose: () => void }) {
  const prop = state.properties[tile.index];
  const Icon = Icons[tile.kind];
  return (
    <div className="city-details">
      <button type="button" data-dismiss className="game-tool" aria-label="关闭地块详情" onClick={onClose}>
        <X />
      </button>
      {tile.bird != null ? (
        <div className="city-bird">
          <BirdIcon id={tile.bird} />
          {speciesNames[tile.bird]}
        </div>
      ) : (
        <Icon color={tile.color} />
      )}
      <strong>{tile.name}</strong>
      {prop ? (
        <>
          <span>
            {prop.owner == null
              ? '等待认护'
              : state.players[prop.owner].name + ' · ' + (prop.mortgaged ? '已抵押' : levels[prop.level])}
          </span>
          <b>
            认护 {cash(tile.price!)} · 升级 {cash(upgradeCostOf(state, tile.index))}
            {(state.season ?? '春') === '春' ? '（春八折）' : ''}
          </b>
          <span>
            {prop.owner != null
              ? '当前协作费 ' + cash(computeTileRent(state, tile.index))
              : '初始协作费 ' + cash(tile.rents![0])}
          </span>
          <small>同色连片后协作费翻倍</small>
        </>
      ) : (
        <span>
          {Features[tile.kind]} {tile.taxAmount && cash(tile.taxAmount)}
        </span>
      )}
    </div>
  );
}

export function MonopolyBoard({
  state,
  dice,
  toss,
  position,
  onClickTile,
  inspect,
  onClose,
  ms,
}: {
  state: MonopolyState;
  dice: (number | null)[];
  toss: boolean;
  position: number | null;
  onClickTile: (id: number) => void;
  inspect: number | null;
  onClose: () => void;
  ms: number;
}) {
  const seat = state.currentPlayer;
  const pawns = state.players
    .filter((p) => !p.bankrupt)
    .map((p) => ({ id: p.id, at: p.id === seat && position != null ? position : p.position }));
  const select = targeting(state);
  const focus = position ?? state.players[seat].position;
  const current = MONOPOLY_TILES[focus];
  const event = toss
    ? state.players[seat].name + '掷骰中…'
    : position != null
      ? current.name
      : plain(state.lastEvent);
  const active = state.activeCard;
  return (
    <main className="dice-board city-board" aria-label="湿地大亨棋盘">
      <div className="city-grid">
        {MONOPOLY_TILES.map((tile) => {
          const idx = tile.index;
          const { row, col } = tileToGridPos(idx);
          const prop = state.properties[idx];
          const owner = prop?.owner;
          const Icon = Icons[tile.kind];
          const target = allowed(state, tile);
          const titled = owner != null;
          const tokens = pawns.filter((p) => p.at === idx);
          const pass =
            tile.kind === 'tax'
              ? '-' + tile.taxAmount
              : titled
                ? prop.mortgaged
                  ? '押'
                  : computeTileRent(state, idx)
                : tile.price;
          return (
            <button
              type="button"
              key={idx}
              disabled={!target}
              aria-label={tile.name}
              title={tile.name}
              onClick={() => onClickTile(idx)}
              className="city-tile"
              data-owned={titled}
              data-choice={select && target}
              data-focus={focus === idx || inspect === idx}
              data-special={!prop}
              data-ice={(state.season ?? '春') === '冬' && isIceTile(idx)}
              data-occupied={!!tokens.length}
              style={
                {
                  gridRow: row,
                  gridColumn: col,
                  '--tile': tile.color,
                  '--owner': titled ? playerColors[owner] : 'transparent',
                } as CSSProperties
              }
            >
              <b>{tile.shortName}</b>
              {prop ? (
                <em>
                  {titled && <i />}
                  {pass}
                </em>
              ) : (
                <Icon />
              )}
              {titled && prop.level > 0 && <span>{'▮'.repeat(prop.level)}</span>}
              {state.roadblocks.includes(idx) && <TrafficCone className="city-block" />}
            </button>
          );
        })}
        <div className="city-center">
          <div className="city-round">
            <span>
              <Dices />第 {Math.min(state.maxTurns, state.turnNumber)} / {state.maxTurns} 回合 ·{' '}
              {state.season ?? '春'}·{SEASON_RULES[state.season ?? '春']}
            </span>
            <span>
              <Gift />
              基金 {cash(state.jackpot)}
            </span>
          </div>
          {active ? (
            <div className="city-card">
              {active.kind === 'chance' ? <Banknote /> : <Sparkles />}
              <span>{active.kind === 'chance' ? '机会' : '事件'}</span>
              <strong>{active.card.title}</strong>
              <b>{plain(active.card.desc)}</b>
            </div>
          ) : (
            <>
              <DiceTray dice={dice} toss={toss} />
              {current.bird != null && !toss && position == null && (
                <div className="city-visitor" key={focus}>
                  <BirdIcon id={current.bird} />
                  <small>{speciesNames[current.bird]}</small>
                </div>
              )}
              <div className="city-message">
                <span>
                  <MapPin />
                  {MONOPOLY_TILES[state.players[0].position].name}
                </span>
                <b key={event}>{event}</b>
              </div>
            </>
          )}
          {inspect !== null && <Details tile={MONOPOLY_TILES[inspect]} state={state} onClose={onClose} />}
        </div>
        {pawns.map(({ id, at }) => {
          const { row, col } = tileToGridPos(at);
          const group = pawns.filter((p) => p.at === at);
          const slot = group.findIndex((p) => p.id === id);
          const crowded = group.length > 1;
          const x = col - 0.5 + (crowded ? ((slot % 2) - 0.5) * 0.43 : 0);
          const y = row - 0.5 + (group.length > 2 ? (Math.floor(slot / 2) - 0.5) * 0.41 + 0.04 : 0.16);
          return (
            <div
              key={id}
              className="city-pawn"
              data-multi={crowded}
              data-moving={id === seat}
              style={
                {
                  left: (x / 9) * 100 + '%',
                  top: (y / 9) * 100 + '%',
                  transitionDuration: ms + 'ms',
                  '--tone': playerColors[id],
                } as CSSProperties
              }
            >
              {state.lake&&id===1?<i className="lake-dev" aria-label="开发商"/>:<Avatar seat={id} bird={state.players[id].bird}/>}
            </div>
          );
        })}
      </div>
    </main>
  );
}
