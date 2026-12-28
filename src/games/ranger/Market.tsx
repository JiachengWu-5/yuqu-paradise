import { useState } from 'react';
import { Coins, Heart, Feather, Sparkles } from 'lucide-react';
import { BirdIcon } from '../birds/BirdIcon';
import { RelicIcon, relicCardPreview } from './Relics';
import { cardInfo, empowered, keepsakes, speciesOf, upgradeChanges } from './cards';
import { canRelease, deckStyle, type Run, type Action } from './engine';
import { Explain } from './EffectHelp';
export function Market({ run, move }: { run: Run; move: (a: Action) => void }) {
  const [slot, select] = useState(-1);
  const [target, choose] = useState(-1);
  const sale = run.shop[slot];
  const buying = sale && !sale.sold && run.gold >= sale.price;
  const service = buying && (sale.type === 'train' || sale.type === 'remove');
  const picked = service && run.pack[target];
  function change(i: number) {
    select(i);
    choose(-1);
  }
  return (
    <div className="rg-market">
      <div className="rg-shopline">
        <b>
          <Heart />
          {run.hp}/{run.max}　{deckStyle(run).label}
        </b>
        <span>
          {service ? (
            '选择一张鸟牌'
          ) : buying ? (
            '确认购买后扣除金币'
          ) : run.route ? (
            <>
              {run.route.cart && (
                <>
                  <button
                    className="btn-chip"
                    disabled={run.gold < 10}
                    onClick={() => move({ type: 'seeds' })}
                  >
                    鸟食 +1行动 10金
                  </button>
                  <button className="btn-chip" disabled={run.gold < 10} onClick={() => move({ type: 'hut' })}>
                    鸟屋 +10盾 10金
                  </button>
                </>
              )}
              <button
                className="btn-chip"
                disabled={run.gold < 15 || run.route.refreshed}
                onClick={() => {
                  change(-1);
                  move({ type: 'refresh' });
                }}
              >
                {run.route.refreshed ? '已换货' : '换货 · 15金'}
              </button>
            </>
          ) : (
            '每件限购一次'
          )}
        </span>
      </div>
      {service ? (
        <div className="rg-shop-cards">
          {run.pack.map((card, i) => (
            <button
              key={i}
              aria-pressed={target === i}
              disabled={sale.type === 'train' ? card.plus : !canRelease(run, i)}
              onClick={() => choose(i)}
            >
              <BirdIcon id={speciesOf(card.bird)} />
              <b>{cardInfo(card).name}</b>
              <small>{cardInfo(card).cost} 费</small>
            </button>
          ))}
        </div>
      ) : (
        <div className="rg-shop-items">
          {run.shop.map((item, i) => {
            const meta = item.type === 'card' ? empowered(item.card, run.gear) : null;
            const [title, desc, icon] =
              item.type === 'card' && meta
                ? [meta.name, meta.cost + ' 费 · ' + meta.desc, <BirdIcon id={speciesOf(meta.bird)} />]
                : item.type === 'relic'
                  ? [keepsakes[item.id].name, keepsakes[item.id].text, <RelicIcon id={item.id} />]
                  : item.type === 'heal'
                    ? ['野果补给', '恢复 12 点体力', <Heart />]
                    : item.type === 'train'
                      ? ['强化', '选择一张牌永久强化', <Sparkles />]
                      : ['放归', '从牌组移除一张牌', <Feather />];
            const disabled =
              item.sold ||
              item.price > run.gold ||
              (item.type === 'heal' && run.hp === run.max) ||
              (item.type === 'train' && run.pack.every((c) => c.plus)) ||
              (item.type === 'remove' && !run.pack.some((_, j) => canRelease(run, j)));
            return (
              <button
                key={i}
                data-kind={item.type}
                aria-pressed={slot === i}
                disabled={disabled}
                onClick={() => change(i)}
              >
                <div>
                  {icon}
                  <b>{title}</b>
                </div>
                <small>
                  <Explain text={String(desc)} />
                </small>
                <strong>
                  <Coins />
                  {item.sold ? '售罄' : (i === 1 ? '特价 ' : '') + item.price}
                </strong>
              </button>
            );
          })}
        </div>
      )}
      <div className="rg-shopline">
        {buying ? (
          <>
            <button className="btn" onClick={() => change(-1)}>
              取消
            </button>
            <span>
              {picked ? (
                <Explain
                  text={
                    cardInfo(picked).name +
                    ' · ' +
                    (sale.type === 'train'
                      ? upgradeChanges(picked.bird, run.gear).join(' · ')
                      : cardInfo(picked).desc)
                  }
                />
              ) : service ? (
                '灰色牌不可选'
              ) : sale.type === 'card' ? (
                '招募 ' + cardInfo(sale.card).name
              ) : sale.type === 'relic' ? (
                (() => {
                  const p = relicCardPreview(run, sale.id);
                  if (!p) return '获得 ' + keepsakes[sale.id].name;
                  return (
                    '获得 ' +
                    keepsakes[sale.id].name +
                    ' · ' +
                    (p.ownedCount ? '牌组已有×' + p.ownedCount : '牌组暂无此鸟') +
                    '（' +
                    p.name +
                    ' ' +
                    p.cost +
                    '费：' +
                    p.desc +
                    '）'
                  );
                })()
              ) : (
                '恢复 ' + Math.min(12, run.max - run.hp) + ' 点体力'
              )}
            </span>
            <button
              className="btn btn-gold"
              disabled={service && !picked}
              onClick={() => {
                move({ type: 'buy', slot, target });
                change(-1);
              }}
            >
              确认 · {sale.price} 金币
            </button>
          </>
        ) : (
          <span>{run.note}</span>
        )}
      </div>
    </div>
  );
}
