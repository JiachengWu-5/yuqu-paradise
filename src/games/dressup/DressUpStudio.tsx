import {observe} from '../birds/journal';
import { useEffect, useRef, useState } from 'react';
import { BookHeart, Camera, Check, ChevronRight, Heart, Sparkles, Star, X } from 'lucide-react';
import {
  createDefaultLook, deleteLookbookEntry, evaluateLook, loadLookbook, saveLookbookEntry,
  STAGE_BACKDROPS as scenes, STYLING_CHALLENGES as jobs,
  type DressUpLook, type SavedLookEntry, type StylingScoreResult,
} from './engine/dressupEngine';
import {
  briefs, briefLabels, filters, initialShot, isShot, judge, loadPhotos, randomShot,
  read, write, type Shot, type Photo,
} from './engine/studio';
import { defaultClothes, isGarments, randomClothes, rateClothes, seasons, type Garments } from './engine/wardrobe';
import { savePrint } from './engine/photograph';
import { Album } from './ui/Album';
import { FashionStage } from './ui/FashionStage';
import { MixWardrobe, Inspiration, surpriseDoll } from './ui/MixWardrobe';
import { modes, Wardrobe, WardrobeTabs, type Section, type StudioMode } from './ui/Wardrobe';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { soundEngine } from '../../platform/soundEngine';
import { GameTools, Tool, type NavProps } from '../../ui/Tools';
import { Celebration } from '../../ui/VfxOverlay';
import './studio.css';

export interface DressUpStudioProps extends NavProps {
  balance:number;
  onGameReward:(won:boolean,score:number,deltaCoins:number)=>void;
}

type State = {shot:Shot; wear:Garments; doll:DressUpLook; mode:StudioMode};
const firstTab:Record<StudioMode,Section>={mix:'top',photo:'suit',classic:'manual'};
function loadDraft():State {
  const shot=read('draft',initialShot),wear=read('lastWear',defaultClothes);
  return {shot:isShot(shot)?shot:initialShot,wear:isGarments(wear)?wear:defaultClothes,
    doll:{...createDefaultLook(),...read('lastDoll',{})},mode:'mix'};
}
export function DressUpStudio(props:DressUpStudioProps) {
  const {settings,onExitToLobby,onGameReward}=props;
  const [look,setLook]=useState(loadDraft);
  const {mode,shot,wear,doll}=look;
  const [tab,setTab]=useState<Section>('top');
  const [undo,setUndo]=useState<State[]>([]);
  const [drawer,setDrawer]=useState<'album'|'quests'|'result'|null>(null);
  const [score,setScore]=useState<StylingScoreResult|null>(null);
  const [photos,setPhotos]=useState(loadPhotos);
  const [book,setBook]=useState(loadLookbook);
  const [job,setJob]=useState(()=>{
    const last=read<string>('job','wetland_watch');
    return Math.max(0,jobs.findIndex(j=>j.id===last));
  });
  const [flash,setFlash]=useState(0);
  const [records,setRecords]=useState<Record<string,number>>(()=>read('records',{}));
  const [notice,setNotice]=useState('');
  const timer=useRef(0);
  const stage=useRef<HTMLDivElement>(null);
  const busy=useRef(false);
  const classic=mode==='classic',mix=mode==='mix';
  const current=jobs[job],season=current.targetSeasons[0];
  const shown=classic?{...shot,fx:0,scene:Math.max(0,scenes.findIndex(s=>s.id===doll.backdrop))}:shot;
  const key=mode+current.id;
  const preview=mix?rateClothes(wear,shot,job):judge(shot,job);

  useEffect(()=>()=>window.clearTimeout(timer.current),[]);
  useEffect(()=>{
    write('draft',shot); write('lastWear',wear); write('lastDoll',doll);
  },[shot,wear,doll]);
  function info(text:string) {
    setNotice(text);window.clearTimeout(timer.current);
    timer.current=window.setTimeout(()=>setNotice(''),1750);
  }
  function act() {
    soundEngine.playSelectTick();
    triggerHapticPattern('tap',settings.hapticsEnabled,settings.powerMode);
  }
  function update(change:Partial<State>,remember=true) {
    if(change.mode && change.mode!==mode) setTab(firstTab[change.mode]);
    if(remember) setUndo(prev=>[look,...prev.slice(0,29)]);
    setLook({...look,...change});act();
  }
  function pickShot(next:Shot) {
    if(classic) update({doll:{...doll,backdrop:scenes[next.scene].id}});
    else {update({shot:next});if(next.fx===6&&shot.fx!==6)soundEngine.playArcadeEffect('bird',1);}
  }
  function shuffle() {
    if(classic) update({doll:surpriseDoll(doll)});
    else if(mix) update({wear:randomClothes()});
    else update({shot:randomShot()});
    soundEngine.playCombo();
  }
  function snap() {
    const id=Date.now();
    if(classic) {
      const {score,grade}=evaluateLook(doll,current);
      if(book.length>=18) {info('手绘相册已满，请先删除旧作品');return;}
      setBook(saveLookbookEntry({id:'LK-'+id,timestamp:id,score,grade,label:'手绘 · '+grade,look:doll}));
    } else {
      if(photos.length>=60) {info('相册已满，请先删除旧作品');return;}
      const next=[{...shot,id,wear:mix?wear:undefined},...photos];
      if(!write('photos',next)) {info('保存失败，请检查剩余空间');return;}
      setPhotos(next);
    }
    if(shown.scene===6)observe('dressup',0);
    if(shown.scene===7)observe('dressup',1);
    if(shown.fx===6)observe('dressup',0,1,2);
    setFlash(id);
    soundEngine.playShutter();triggerHapticPattern('combo',settings.hapticsEnabled,settings.powerMode);
    info('已收藏到「我的作品」');
  }
  async function exportCurrent() {
    if (busy.current) return;
    busy.current=true;
    try {
      await savePrint(shown,classic?stage.current?.querySelector('svg'):null,mix?wear:undefined);
      soundEngine.playShutter();info('已导出高清照片');
    } catch (e) {info((e as {code?:string}).code==='OLDER_ANDROID'?'导出需 Android 10 及以上':'导出失败，请检查可用空间');}
    finally {busy.current=false;}
  }
  function openPhoto(item:Photo|SavedLookEntry) {
    if ('look' in item) update({mode:'classic',doll:item.look});
    else {
      const {model,suit,pose,scene,fx}=item;
      update({mode:item.wear?'mix':'photo',wear:item.wear??wear,shot:{model,suit,pose,scene,fx}});
    }
    setDrawer(null);
  }
  function remove(item:Photo|SavedLookEntry) {
    if('look' in item) setBook(deleteLookbookEntry(item.id));
    else {
      const next=photos.filter(p=>p.id!==item.id);
      if(write('photos',next)) setPhotos(next);
    }
  }
  function submit() {
    const perfect=settings.cheats.dressupPerfectScore;
    const ev=classic?evaluateLook(doll,current,perfect):mix?rateClothes(wear,shot,job,perfect):judge(shot,job,perfect);
    const record=records[key]||0;
    const coins=(record>=ev.score?0:ev.coins)*settings.cheats.multiplierBoost;
    if (ev.score>record) {
      const next={...records,[key]:ev.score};
      setRecords(next);write('records',next);
      onGameReward(ev.score>=75,ev.score,coins);
    }
    setDrawer('result');setScore({...ev,coins});
    if(ev.score>=95) soundEngine.playHuFanfare();else soundEngine.playCombo();
    triggerHapticPattern(ev.score>=95?'hu_win':'combo',settings.hapticsEnabled,settings.powerMode);
  }
  const chooseJob=(i:number)=>{act();setJob(i);write('job',jobs[i].id);setDrawer(null);};
  const note=(i:number)=>classic?jobs[i].desc:mix&&jobs[i].id==='wetland_watch'?'户外长裤 · 望远镜或相机 · 栈道或林间 · 伴飞':mix?
    seasons[jobs[i].targetSeasons[0]]+'单品 · '+briefLabels(i)[1]+' · '+filters[briefs[i].fx]:briefLabels(i).join(' · ');
  return <div className="fashion safe-area">
    <FashionStage key={mode} shot={shown} doll={classic?doll:undefined} wear={mix?wear:undefined} stage={stage} flash={flash} notice={notice}
      onBack={onExitToLobby} onRandom={shuffle}
      onUndo={undo.length?()=>{update(undo[0],false);setUndo(undo.slice(1));}:undefined}
      onChangePose={d=>pickShot(mix?{...shot,model:(shot.model+3+d)%3}:{...shot,pose:(shot.pose+3+d)%3})}/>
    <section className="fashion-desk">
      <header className="fashion-top">
        <div className="fashion-modes">{(Object.keys(modes) as StudioMode[]).map(k=>
          <button type="button" key={k} onClick={()=>mode!==k&&update({mode:k})} aria-pressed={k===mode}>{modes[k]}</button>)}</div>
        <div className="fashion-profile"><Tool label="我的作品" icon={BookHeart} onClick={()=>setDrawer('album')}/><GameTools {...props}/></div>
      </header>
      <WardrobeTabs selected={tab} mode={mode} choose={k=>{setTab(k);soundEngine.playSelectTick();}}/>
      <div className="fashion-content" key={tab}>
        {tab==='manual'?<MixWardrobe look={doll} change={d=>update({doll:d})}/>:
        tab==='inspiration'?<Inspiration look={doll} change={d=>update({doll:d})}/>:
        <Wardrobe section={tab} shot={shown} wear={mix?wear:undefined} onWear={w=>update({wear:w})}
          onChange={pickShot} job={job}/>}
      </div>
      <footer className="fashion-bottom">
        <button className="fashion-brief" onClick={()=>{act();setDrawer('quests');}}>
          <span><Heart fill="currentColor"/>{current.name}<ChevronRight/></span>
          <small>{classic?'选择委托':(mix&&current.id==='wetland_watch'?'户外':seasons[season])+' · 符合 '+preview.matches.filter(Boolean).length+' / '+preview.matches.length+' 项'}</small>
        </button>
        <button className="fashion-btn" onClick={snap}><Camera/>拍照</button>
        <button className="fashion-btn primary" onClick={submit}><Sparkles/>评分</button>
      </footer>
      {drawer==='album'&&<Album photos={photos} previous={book} close={()=>setDrawer(null)}
        apply={openPhoto} remove={remove} exportCurrent={exportCurrent}/>}
      {drawer==='quests'&&<div className="fashion-sheet" role="dialog" aria-label="造型委托">
        <header><strong>造型委托</strong><small>首次评分与刷新纪录可获积分</small>
          <button className="fashion-x" aria-label="关闭" onClick={()=>setDrawer(null)}><X/></button></header>
        <div className="fashion-quests">{jobs.map((q,i)=>
          <button key={q.id} aria-pressed={i===job} onClick={()=>chooseJob(i)}>
            <img alt="" src={'./art/'+q.preferredBackdrops[0]+'.webp'}/>
            <span><b>{q.name}</b><small>{note(i)}</small></span>
            <b>{records[mode+q.id]?records[mode+q.id]+' 分':i===job?<Check/>:<ChevronRight/>}</b>
          </button>)}</div>
      </div>}
      {drawer==='result'&&score&&<div className="fashion-sheet" role="dialog" aria-label="评分结果">
        <header><strong>{current.name}</strong><button className="fashion-x" aria-label="关闭" onClick={()=>setDrawer(null)}><X/></button></header>
        {score.score>=95&&<Celebration won/>}
        <div className="fashion-rating">
          <strong>{score.grade}</strong>
          <span>{score.score} 分</span>
          <b><Star fill="currentColor"/>{score.coins?'+'+score.coins+' 积分':records[key]===100?'满分奖励已领取':'最佳 '+records[key]+' 分 · 刷新可再获奖'}</b>
          <p>{score.critique}</p><small>{note(job)}</small>
        </div>
        <div className="fashion-actions"><button className="fashion-btn" onClick={()=>setDrawer(null)}>继续搭配</button>
          <button className="fashion-btn primary" onClick={()=>chooseJob((job+1)%jobs.length)}>下一委托<ChevronRight/></button></div>
      </div>}
    </section>
  </div>;
}
