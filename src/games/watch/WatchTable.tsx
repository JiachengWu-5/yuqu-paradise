import { useRestart } from '../../ui/Restart';
import { useEffect, useRef, useState } from 'react';
import {
  Aperture,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Images,
  MapPin,
  Pause,
  Play,
  Settings,
  Trophy,
  X,
} from 'lucide-react';
import { Back, Tool } from '../../ui/Tools';
import { MiniResult } from '../../ui/MiniResult';
import { useBackground } from '../../ui/useBackground';
import { guide } from '../../ui/gameGuide';
import { soundEngine } from '../../platform/soundEngine';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import type { AppSettings } from '../../platform/types';
import type { Sprites } from '../arcade/core';
import { BirdIcon } from '../birds/BirdIcon';
import { habitats, speciesNames, findHabitat, landscape } from '../birds/species';
import { observe } from '../birds/journal';
import { FieldCamera } from './FieldCamera';
import { Album, Rating } from './Album';
import { preview, sceneImages, printPhoto } from './scene';
import {
  settings,
  readPhotos,
  collect,
  storePhotos,
  startTour,
  commit,
  ended,
  successful,
  reward,
  type Tour,
  type Photo,
} from './engine';
import './watch.css';

type Props = {
  settings: AppSettings;
  paused: boolean;
  best: number;
  focusBird?: number;
  onGameReward: (won: boolean, score: number, delta: number) => void;
  onExitToLobby: () => void;
  onOpenSettings: () => void;
};
type Response = {
  photo: Photo | null;
  assets: Sprites;
  next: Tour;
  gain: number;
  note: string;
  hit: boolean;
};
type Panel = 'album' | 'help' | 'pause' | null;

function Portrait({ id }: { id: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const spot = findHabitat(id);
  useEffect(() => {
    let active = true;
    const el = ref.current!;
    let art: Sprites | undefined;
    function paint() {
      if (!art || el.clientHeight <= 0) return;
      const d = Math.min(2, devicePixelRatio || 1);
      el.width = Math.round(el.clientWidth * d);
      el.height = Math.round(el.clientHeight * d);
      preview(el, art, spot, id);
    }
    const observer = new ResizeObserver(paint);
    observer.observe(el);
    void sceneImages(spot, [id])
      .then((images) => {
        if (active) {
          art = images;
          paint();
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [id, spot]);
  return (
    <canvas
      ref={ref}
      aria-label={speciesNames[id]}
      style={{ backgroundImage: 'url(' + landscape(spot) + ')' }}
    />
  );
}
function Receipt({ value: v }: { value: Response }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const p = v.photo;
  useEffect(() => {
    if (p && canvas.current) printPhoto(canvas.current, v.assets, p);
  }, [v, p]);
  return (
    <div className="wt-receipt" data-hit={v.hit} role="status">
      {p && <canvas width={540} height={360} ref={canvas} />}
      <div>
        {p ? (
          <>
            <b>
              {speciesNames[p.bird]} <em>+{v.gain}</em>
            </b>
            <Rating n={p.stars} />
            <strong>
              {p.moment} · 姿{p.poseGrade ?? 1}
              {p.shiny ? ' · ✦异色' : ''} · {v.hit ? '目标达成' : '拍到同伴'}
            </strong>
            {v.hit && (
              <small>
                照片 {p.points} 分 · 任务 +{v.gain - p.points}
              </small>
            )}
            <small>{v.note}</small>
          </>
        ) : (
          <>
            <b>没拍到</b>
            <small>对准鸟儿再松手</small>
          </>
        )}
      </div>
    </div>
  );
}
export function WatchTable({
  focusBird,
  settings: prefs,
  paused,
  best,
  onGameReward,
  onOpenSettings,
  onExitToLobby,
}: Props) {
  const [selected, setSelected] = useState(focusBird ?? 0);
  const [photos, album] = useState(readPhotos);
  const [tour, begin] = useState<Tour | null>(null);
  const [receipt, feedback] = useState<Response | null>(null);
  const [panel, open] = useState<Panel>(null);
  const background = useBackground();
  const replay = useRestart();
  const stopped = !!panel || paused || background || replay.asking;
  const guard = useRef(false);
  const spot = findHabitat(selected);
  const site = habitats[spot];
  const spec = settings[prefs.difficulty];
  const target = tour?.plan.targets[tour.index];
  const won = !!tour && successful(tour);
  const complete = !!tour && ended(tour);
  const bonus = tour ? reward(tour) * prefs.cheats.multiplierBoost : 0;
  const choose = (id: number) => {
    setSelected(id);
    soundEngine.playSelectTick();
    triggerHapticPattern('tap', prefs.hapticsEnabled, prefs.powerMode);
  };
  const walk = (direction: number) => {
    const list = site.birds;
    choose(list[(list.indexOf(selected) + list.length + direction) % list.length]);
  };
  function depart() {
    soundEngine.resumeIfNeeded();
    soundEngine.playArcadeEffect('bird', selected % 3);
    guard.current = false;
    begin(startTour(selected, prefs.difficulty));
  }
  function home() {
    feedback(null);
    begin(null);
    open(null);
    guard.current = false;
  }
  function snap(photo: Photo | null, assets: Sprites) {
    if (!tour || guard.current || stopped || receipt || ended(tour)) return;
    guard.current = true;
    const next = commit(tour, photo),
      hit = next.index !== tour.index;
    let note = '';
    soundEngine.playShutter();
    if (photo) {
      observe('watch', photo.bird);
      if(hit)soundEngine.discover('answer',photo.bird);
      const kept = collect(photos, photo);
      if (kept !== photos) {
        album(kept);
        note = storePhotos(kept)
          ? kept.length > photos.length
            ? '已收入相册'
            : '刷新最佳照片'
          : '暂存本局 · 存储不足';
      } else note = '已留存更高分照片';
      if (photo.stars === 5) soundEngine.playCombo();
      else if (hit) soundEngine.playCoin();
    } else soundEngine.playPass();
    triggerHapticPattern(hit ? 'capture' : 'tap', prefs.hapticsEnabled, prefs.powerMode);
    feedback({ photo, assets, next, gain: next.score - tour.score, note, hit });
    if (ended(next))
      onGameReward(successful(next), next.score, reward(next) * prefs.cheats.multiplierBoost);
  }
  useEffect(() => {
    if (!receipt || stopped) return;
    const handle = window.setTimeout(
      () => {
        begin(receipt.next);
        feedback(null);
        guard.current = false;
        if (ended(receipt.next)) {
          if (successful(receipt.next)) soundEngine.playCombo();
          else soundEngine.playArcadeEffect('drop');
        }
      },
      receipt.photo ? 1320 : 650,
    );
    return () => clearTimeout(handle);
  }, [receipt, stopped]);
  const collected = (id: number) => photos.find((p) => p.bird === id);
  const record = collected(selected);
  const goBack = () => (tour && !complete ? open('pause') : onExitToLobby());
  return (
    <div className="wt safe-area">
      {replay.sheet(() => { home(); depart(); }, '从头开始本次拍摄，保留已存入相册的照片。')}
      <header className="wt-top">
        <Back onClick={goBack} />
        {tour && !complete && !receipt && replay.button}
        <h1>
          <Aperture />
          林间快门
        </h1>
        {tour ? (
          <>
            <b className="wt-number">
              {tour.index} / {tour.plan.targets.length}
            </b>
            <span className="wt-film">
              <Film />
              {tour.film} 张
            </span>
            <strong>{(receipt?.next.score ?? tour.score).toLocaleString()} 分</strong>
          </>
        ) : (
          <strong>
            <Trophy />
            最佳 {best.toLocaleString()}
          </strong>
        )}
        <Tool icon={Images} label="观鸟相册" text={!tour} onClick={() => open('album')} />
        <Tool icon={BookOpen} label="玩法" onClick={() => open('help')} />
        <Tool icon={Settings} label="设置" onClick={onOpenSettings} />
        {tour && <Tool icon={Pause} label="暂停" onClick={() => open('pause')} />}
      </header>
      {!tour ? (
        <main className="wt-trip">
          <section className="wt-poster">
            <Portrait id={selected} />
            <div className="wt-location">
              <MapPin />
              {site.name}
            </div>
            <div className="wt-arrows">
              <Tool icon={ChevronLeft} label="上一只" onClick={() => walk(-1)} />
              <Tool icon={ChevronRight} label="下一只" onClick={() => walk(1)} />
            </div>
            <div className="wt-species">
              <b key={selected}>{speciesNames[selected]}</b>
              {record ? <Rating n={record.stars} /> : <small>待拍摄</small>}
            </div>
          </section>
          <section className="wt-desk">
            <div className="wt-headline">
              <b>选择观鸟地</b>
              <span>
                已拍摄 {photos.length} / {speciesNames.length}
              </span>
            </div>
            <nav className="wt-sites" aria-label="观鸟地">
              {habitats.map(({ name, birds }, i) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={i === spot}
                  aria-label={name}
                  style={{
                    backgroundImage:
                      'linear-gradient(0deg,#03241de6,transparent 90%),url(' + landscape(i) + ')',
                  }}
                  onClick={() => choose(birds.find((id) => !collected(id)) ?? birds[0])}
                >
                  <span>{name}</span>
                  <small>{birds.filter((id) => collected(id)).length}/12</small>
                </button>
              ))}
            </nav>
            <div className="wt-headline">
              <b>先拍哪一只</b>
              <span>长按对焦，松手拍照</span>
            </div>
            <div className="wt-birds">
              {site.birds.map((id) => (
                <button
                  key={id}
                  onClick={() => choose(id)}
                  aria-label={speciesNames[id]}
                  aria-pressed={id === selected}
                >
                  <BirdIcon id={id} />
                  {collected(id) && <Check />}
                </button>
              ))}
            </div>
            <footer>
              <span>
                <b>
                  {spec.label} · {spec.film} 张底片
                </b>
                <small>拍下 {spec.goal} 种目标鸟</small>
              </span>
              <button className="wt-gold" onClick={depart}>
                <Camera />
                开始追踪
              </button>
            </footer>
          </section>
        </main>
      ) : (
        !complete && (
          <main className="wt-live">
            <FieldCamera tour={tour} blocked={stopped || !!receipt} prefs={prefs} snap={snap} />
            <div className="wt-task">
              <BirdIcon id={target!} />
              <div>
                <small>本次目标</small>
                <b>{speciesNames[target!]}</b>
              </div>
            </div>
            <div className="wt-hint">
              {!tour.shots ? '轻点抓拍，按住对焦后松手' : '对准 ♪ 鸣唱或展翅瞬间有加分'}
            </div>
            {receipt && <Receipt value={receipt} />}
          </main>
        )
      )}
      {tour && complete && (
        <MiniResult
          won={won}
          best={best}
          title={won ? '观鸟任务完成' : '底片用完啦'}
          score={tour.score}
          coins={bonus}
          summary={site.name + ' · 拍到 ' + tour.index + ' 种目标鸟 · 五星 ' + tour.excellent + ' 张'}
          onExit={onExitToLobby}
          onReplay={home}
          action="回观鸟站"
        />
      )}
      {panel === 'album' && <Album photos={photos} close={() => open(null)} />}
      {(panel === 'pause' || panel === 'help') && (
        <div className="modal-backdrop" role="dialog" aria-modal aria-label="观鸟指南">
          <div className="modal-card">
            <div className="modal-header">
              <h2 className="modal-title">{panel === 'help' ? '观鸟指南' : '已暂停'}</h2>
              <button data-dismiss className="game-tool" aria-label="关闭" onClick={() => open(null)}>
                <X />
              </button>
            </div>
            <div className="modal-body wt-rules">
              {panel === 'help'
                ? guide.watch.rules.map((line) => <p key={line}>{line}</p>)
                : '照片已保存。现在结束，本局不计战绩。'}
            </div>
            <div className="modal-footer">
              {panel === 'pause' && (
                <>
                  <button className="btn" onClick={onExitToLobby}>
                    返回大厅
                  </button>
                  <button className="btn" onClick={home}>
                    换地点
                  </button>
                </>
              )}
              <button className="btn btn-gold" onClick={() => open(null)}>
                <Play />
                {panel === 'help' ? '知道了' : '继续'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
