import { useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from 'react';
import { ChevronLeft, ChevronRight, Maximize, Minimize, Shuffle, Undo2 } from 'lucide-react';
import { Back, Tool } from '../../../ui/Tools';
import { LayeredLook } from './LayeredLook';
import type { Garments } from '../engine/wardrobe';
import { PaperDollCanvas } from './PaperDollCanvas';
import type { DressUpLook } from '../engine/dressupEngine';
import { backdrop, companions, models, outfits, poses, sprite, type Shot } from '../engine/studio';

export function Particles({fx}:{fx:number}) {
  if (!fx) return null;
  if (fx===6) return <div className="fashion-fx fx-6" aria-hidden>
    {companions.map(({id,x,y,size,left,frame})=>
      <span className="photo-flight" key={id} style={{left:x*100+'%',top:y*100+'%',width:size*100+'%',
        '--direction':left?-1:1,'--delay':-id*.35+'s','--frame':frame/13*100+'%','--row':id*50+'%'} as CSSProperties}>
        <span/>
      </span>)}
  </div>;
  return <div className={'fashion-fx fx-'+fx} aria-hidden>
    {fx!==5 && Array.from({length:fx===3?28:14},(_,i)=><i key={i} style={{
      left:(i*29+5)%98+'%', top:(i*43+15)%91+'%', animationDelay:-(i*.63)+'s',
      animationDuration:(3+i%4*.9)+'s','--size':(.72+i%5*.19)+'em',
    } as CSSProperties}/>)}
  </div>;
}

export function FashionStage({shot, doll, wear, onChangePose, onRandom, onBack, onUndo, stage, flash, notice}:{
  shot:Shot; doll?:DressUpLook; wear?:Garments; onChangePose:(delta:number)=>void; onRandom:()=>void;
  onBack:()=>void; onUndo?:()=>void; stage:RefObject<HTMLDivElement|null>; flash:number; notice:string;
}) {
  const [zoom,setZoom]=useState(false);
  const [offset,setOffset]=useState(0);
  const start=useRef<{x:number;y:number;offset:number;id:number}|null>(null);
  function toggle(){setZoom(!zoom);setOffset(0);}
  function drag(e:PointerEvent<HTMLDivElement>) {
    const last=start.current;
    if(zoom && last && last.id===e.pointerId)
      setOffset(Math.max(0,Math.min(145,last.offset+(last.y-e.clientY)*100/e.currentTarget.clientHeight)));
  }
  function end(e:PointerEvent<HTMLDivElement>){
    const last=start.current;
    if(!last||last.id!==e.pointerId) return;
    start.current=null;
    const dx=e.clientX-last.x,dy=e.clientY-last.y;
    if(Math.abs(dx)>35 && Math.abs(dx)>Math.abs(dy)*1.4 && !doll) onChangePose(dx>0?-1:1);
    else if(Math.hypot(dx,dy)<8) toggle();
  }
  const src=sprite(shot);
  return <section className="fashion-stage" data-scene={shot.scene} style={{backgroundImage:'url('+backdrop(shot.scene)+')'}}>
    <div className={'fashion-lens'+(zoom?' zoom':'')} ref={stage} onPointerDown={e=>{
      if (!e.isPrimary) return;
      start.current={x:e.clientX,y:e.clientY,offset,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId);
    }} onPointerMove={drag} onPointerUp={end} onPointerCancel={()=>{start.current=null;}}>
      {!zoom&&<div className="fashion-ground"/>}
      <div className="fashion-person" style={{transform:zoom?'translateY(-'+offset+'%) scale(2.62)':'none'}}>
        {wear?<LayeredLook wear={wear} model={shot.model}/>:doll?<PaperDollCanvas look={doll}/>:<img src={src} draggable={false} alt={[models[shot.model],outfits[shot.suit].name,poses[shot.pose]].join(' · ')}/>}
      </div>
      <Particles fx={shot.fx}/>
    </div>
    {flash>0&&<div className="fashion-flash" key={flash}/>}
    <div className="fashion-stage-tools top"><Back onClick={onBack}/>
      <button type="button" className="game-tool" aria-label={zoom?'看全身':'放大细节'}
        onPointerUp={e=>{if(e.button===0) toggle();}} onClick={e=>{if(e.detail===0) toggle();}}>
        {zoom?<Minimize/>:<Maximize/>}</button></div>
    {!doll&&<div className="fashion-stage-tools middle">
      <Tool label={wear?'上一位人物':'上个姿势'} icon={ChevronLeft} onClick={()=>onChangePose(-1)}/>
      <Tool label={wear?'下一位人物':'下个姿势'} icon={ChevronRight} onClick={()=>onChangePose(1)}/></div>}
    <div className="fashion-stage-tools bottom">
      <Tool label="撤销" icon={Undo2} disabled={!onUndo} onClick={()=>onUndo?.()}/>
      <Tool label="随机搭配" icon={Shuffle} onClick={onRandom}/></div>
    {notice&&<div role="status" className="fashion-toast">{notice}</div>}
  </section>;
}
