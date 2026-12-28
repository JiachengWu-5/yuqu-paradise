import { Check, CircleSlash, Heart, Sparkles } from 'lucide-react';
import { STAGE_BACKDROPS as scenes } from '../engine/dressupEngine';
import { models, outfits, poses, filters, sprite, backdrop, type Shot } from '../engine/studio';
import { dyes, labels, parts, clothes, seasons, suitable, type Part, type Garments } from '../engine/wardrobe';
import { itemSrc } from '../engine/wardrobe';
import { LayeredLook } from './LayeredLook';
import { Particles } from './FashionStage';

export type Section = keyof Shot|Part|'manual'|'inspiration';
export type StudioMode = 'mix'|'photo'|'classic';
export const modes:Record<StudioMode,string>={mix:'自由搭配',photo:'套装写真',classic:'手绘馆'};
const sections:Record<Section,string> = {
  ...labels,model:'人物',suit:'套装',pose:'姿势',scene:'布景',fx:'光效',manual:'单品',inspiration:'灵感',
};
const options:Record<StudioMode,Section[]>={
  mix:[...parts,'model','scene','fx'],
  photo:['suit','model','pose','scene','fx'],
  classic:['manual','inspiration','scene'],
};

export function WardrobeTabs({mode,selected,choose}:{mode:StudioMode; selected:Section; choose:(key:Section)=>void}) {
  return <nav className="fashion-tabs" aria-label="换装分类">
    {options[mode].map(k=><button type="button" key={k} onClick={()=>choose(k)} aria-pressed={selected===k}>{sections[k]}</button>)}
  </nav>;
}

export function Wardrobe({section,shot,wear,onChange,onWear,job}:{
  section:Section;shot:Shot;wear?:Garments;onChange:(shot:Shot)=>void;onWear:(wear:Garments)=>void;job:number;
}) {
  if (wear && section in clothes) {
    const key=section as Part,optional=key==='bag'||key==='hat';
    return <div className="fashion-picker">
      <div className={'fashion-grid section-'+section}>
        {clothes[key].map((item,i)=>{
          const active=wear[key]===i,target=suitable(key,i,job);
          return <button type="button" className="look-card" key={key+i} aria-pressed={active}
            aria-label={item.name} onClick={()=>onWear({...wear,[key]:active&&optional?-1:i,dye:{...wear.dye,[key]:0}})}>
            <div className="look-picture fashion-item">
              <img src={itemSrc(key,i)} alt=""/>
              {key==='shoe'&&<img src={itemSrc('shoe',i)} alt=""/>}
            </div>
            <span>{item.name}</span>{active&&<Check/>}
            <small data-target={target}>{target&&<Heart fill="currentColor"/>}{seasons[item.season]}</small>
          </button>;
        })}
      </div>
      <div className="fashion-dye">
        <small>染色</small>
        {dyes.map(({name,color},i)=><button type="button" key={name} aria-label={'染色 · '+name}
          aria-pressed={i===(wear.dye?.[key]??0)} disabled={wear[key]<0}
          onClick={()=>onWear({...wear,dye:{...wear.dye,[key]:i}})}><i style={{background:color}}/></button>)}
        {key==='skirt'&&<button className="remove-item" onClick={()=>{
          const choices=clothes.skirt.map((o,i)=>o.season===clothes.top[wear.top].season?i:-1).filter(i=>i>=0);
          const i=choices[(choices.indexOf(wear.skirt)+1)%choices.length];
          onWear({...wear,skirt:i,dye:{...wear.dye,skirt:0}});
        }}><Sparkles/>搭配上衣</button>}
        {optional&&<button type="button" className="remove-item" disabled={wear[key]===-1} onClick={()=>onWear({...wear,[key]:-1})}><CircleSlash/>取下{labels[key]}</button>}
      </div>
    </div>;
  }
  if (section==='manual'||section==='inspiration'||!(section in shot)) return null;
  const key=section as keyof Shot;
  const choices={model:models,pose:poses,suit:outfits.map(o=>o.name),scene:scenes.map(s=>s.name),fx:filters}[key];
  return <div className={'fashion-grid grid-'+key}>
    {choices.map((label,i)=>{
      const next={...shot,[key]:i},selected=shot[key]===i;
      return <button key={i} type="button" aria-label={label} aria-pressed={selected}
        className="look-card" onClick={()=>onChange(next)}>
        <div className="look-picture" style={{backgroundColor:outfits[next.suit].tint,
          backgroundImage:key==='scene'||key==='fx'?'url('+backdrop(next.scene)+')':undefined}}>
          {key==='model'&&wear?<LayeredLook wear={wear} model={i}/>:key==='scene'?null:key==='fx'?<>
            <Particles fx={i}/>{i!==6&&<Sparkles/>}</>:<img src={sprite(key==='suit'?{...next,pose:0}:next)} alt=""/>}
        </div>
        <span>{label}</span>{selected&&<Check/>}
      </button>;
    })}
  </div>;
}
