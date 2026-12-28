import {
  ClipboardCheck,
  Check,
  Dices,
  MapPin,
  Sailboat,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Target,
  TrafficCone,
  Zap,
} from 'lucide-react';
import { MONOPOLY_ITEMS, MONOPOLY_TILES, type MonopolyItemType } from '../engine/boardData';
import {
  advanceTurn,
  buyCurrentProperty,
  buyShopItem,
  computeTileRent,
  upgradeCurrentProperty,
  useMonopolyItem,
  type MonopolyState,
} from '../engine/monopolyEngine';
import { cash, levels, targeting } from './MonopolyBoard';
import { DiceSvg } from '../../../ui/DiceSvg';
import { soundEngine } from '../../../platform/soundEngine';
import type { AppSettings } from '../../../platform/types';
import { useState } from 'react';

const items = Object.keys(MONOPOLY_ITEMS) as MonopolyItemType[];
const icons = {
  remote_dice: Target,
  roadblock: TrafficCone,
  rent_free: ShieldCheck,
  demolish: ClipboardCheck,
  equalize: Scale,
  double_dice: Zap,
};

export function CityActions({
  state,
  busy,
  roll,
  settings,
  apply,
}: {
  state: MonopolyState;
  busy: boolean;
  roll: () => void;
  settings: AppSettings;
  apply: (s: MonopolyState) => void;
}) {
  const [remote, setRemote] = useState(false);
  const player = state.players[0],
    phase = state.turnPhase;
  const tile = MONOPOLY_TILES[player.position],
    prop = state.properties[player.position];
  const myTurn = state.currentPlayer === 0 && !busy;
  const skip = () => apply(advanceTurn(state));
  const buy = phase === 'await_buy';
  const shop = phase === 'await_shop';
  const airport = phase === 'await_airport';
  const ready = player.pendingRemoteDice || settings.cheats.diceControl;
  if (myTurn && (buy || phase === 'await_upgrade')) {
    const next = buy ? buyCurrentProperty(state) : upgradeCurrentProperty(state);
    return (
      <div className="dice-panel dice-action city-deal">
        <MapPin style={{ color: tile.color }} />
        <strong>{tile.name}</strong>
        <span className="dice-info">
          {buy ? '认护费用' : '升级为' + levels[prop.level + 1]}{' '}
          {cash(buy ? tile.price! : tile.upgradeCost!)}
        </span>
        <b>
          协作费 {buy ? '' : cash(computeTileRent(state, tile.index)) + ' → '}
          {cash(computeTileRent(next, tile.index))}
        </b>
        <button
          type="button"
          className="btn btn-gold"
          onClick={() => {
            soundEngine.playCoin();
            apply(next);
          }}
        >
          {buy ? '认护湿地' : '升级站点'}
        </button>
        <button type="button" className="btn-chip" onClick={skip}>
          {buy ? '放弃' : '跳过'}
        </button>
      </div>
    );
  }
  if (myTurn && phase === 'await_card_ack')
    return (
      <div className="dice-panel dice-action">
        <strong>{state.activeCard?.card.title}</strong>
        <button type="button" className="btn btn-gold" onClick={skip}>
          <Check />
          收下卡片
        </button>
      </div>
    );
  if (myTurn && targeting(state))
    return (
      <div className="dice-panel dice-action city-deal">
        {airport ? <Sailboat /> : phase === 'await_roadblock_target' ? <TrafficCone /> : <ClipboardCheck />}
        <strong>
          {airport ? '巡护快艇' : phase === 'await_roadblock_target' ? '放置路障' : '站点复查'}
        </strong>
        <span className="dice-info">
          {phase === 'await_demolish_target' ? '点亮起的对手站点，降一级或取消认护' : '点击棋盘上的目标格'}
        </span>
        <button
          type="button"
          className="btn"
          onClick={() =>
            airport
              ? skip()
              : apply({ ...state, turnPhase: 'pre_roll', lastEvent: '已取消道具，轮到你掷骰子' })
          }
        >
          {airport ? '留在码头' : '取消'}
        </button>
      </div>
    );
  if (myTurn && remote) {
    return (
      <div className="dice-panel dice-action">
        <strong>遥控骰子</strong>
        <span className="dice-info">指定本次点数</span>
        <div className="city-select">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <button
              type="button"
              key={n}
              aria-label={'锁定 ' + n + ' 点'}
              onClick={() => {
                setRemote(false);
                apply(useMonopolyItem(state, 'remote_dice', n));
              }}
            >
              <DiceSvg value={n} size={32} />
            </button>
          ))}
        </div>
        <button type="button" data-dismiss className="btn-chip" onClick={() => setRemote(false)}>
          取消
        </button>
      </div>
    );
  }
  const anyOpponent = Object.values(state.properties).some((p) => p.owner != null && p.owner !== 0);
  return (
    <div className="dice-panel dice-action city-controls">
      {shop ? (
        <strong>
          <ShoppingBag />
          道具商店
        </strong>
      ) : (
        <>
          <strong>{myTurn ? '轮到你了' : state.players[state.currentPlayer].name + '行动中'}</strong>
          <button
            type="button"
            disabled={!myTurn || phase !== 'pre_roll'}
            className="btn btn-gold"
            onClick={roll}
          >
            <Dices />
            {!myTurn
              ? '等待中'
              : player.jailTurns
                ? '休养一回合'
                : (player.doubleDiceReady ? '双骰' : '掷骰子') + (ready ? ' · ' + ready + ' 点' : '')}
          </button>
        </>
      )}
      <div className="city-items" data-shop={shop}>
        {items.map((item) => {
          const meta = MONOPOLY_ITEMS[item],
            count = player.items[item];
          const Icon = icons[item];
          const active =
            (item === 'rent_free' && player.rentFreeShield) ||
            (item === 'remote_dice' && player.pendingRemoteDice > 0) ||
            (item === 'double_dice' && player.doubleDiceReady);
          return (
            <button
              type="button"
              key={item}
              data-active={!shop && active}
              aria-label={(shop ? '购买' : '使用') + meta.name}
              title={meta.desc}
              disabled={
                !myTurn ||
                (shop
                  ? player.cash < meta.price
                  : count < 1 || active || player.jailTurns > 0 || (item === 'demolish' && !anyOpponent))
              }
              onClick={() => {
                if (shop) {
                  soundEngine.playCoin();
                  apply(buyShopItem(state, item));
                  return;
                }
                soundEngine.playCombo();
                if (item === 'remote_dice') setRemote(true);
                else apply(useMonopolyItem(state, item));
              }}
            >
              <Icon />
              <span>{meta.name}</span>
              <em>{shop ? '¥' + meta.price : active ? '已启用' : '×' + count}</em>
            </button>
          );
        })}
      </div>
      {shop && (
        <button type="button" className="btn btn-gold" onClick={skip}>
          离开商店
        </button>
      )}
    </div>
  );
}
