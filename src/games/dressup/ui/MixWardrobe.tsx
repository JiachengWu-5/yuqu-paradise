import { useState } from 'react';
import { Check } from 'lucide-react';
import { DRESSUP_FACES, DRESSUP_OUTFITS } from '../engine/catalog';
import {
  ACCESSORIES, applyInspirationFromCatalog, BOTTOM_ITEMS, COAT_ITEMS, DRESS_ITEMS, EYE_COLORS,
  EYE_STYLES, HAIR_BACK_STYLES, HAIR_COLORS, HAIR_FRONT_STYLES, HANDBAGS, LIP_COLORS,
  SHOE_ITEMS, SKIN_TONES, SOCK_ITEMS, TOP_ITEMS, type DressUpLook,
} from '../engine/dressupEngine';
import { PaperDollCanvas } from './PaperDollCanvas';

const parts = [
  ['dress','连衣裙',DRESS_ITEMS],['top','上衣',TOP_ITEMS],['bottom','下装',BOTTOM_ITEMS],
  ['coat','外套',COAT_ITEMS],['socks','袜子',SOCK_ITEMS],['shoes','鞋履',SHOE_ITEMS],
  ['accessory','配饰',ACCESSORIES],['handbag','提包',HANDBAGS],
  ['hairBack','发型',HAIR_BACK_STYLES],['hairFront','刘海',HAIR_FRONT_STYLES],
  ['hairColor','发色',HAIR_COLORS],['skinTone','肤色',SKIN_TONES],['eyeStyle','眼型',EYE_STYLES],
  ['eyeColor','瞳色',EYE_COLORS],['lipColor','唇色',LIP_COLORS],
] as const;

export function surpriseDoll(look:DressUpLook):DressUpLook {
  const result={...look};
  for (const [key,,options] of parts)
    Object.assign(result,{[key]:options[Math.floor(Math.random()*options.length)].id});
  if (Math.random()<.55) result.dress='none';
  if (result.dress!=='none') result.coat='none';
  result.inspirationNote=undefined;
  return result;
}

type Props = { look:DressUpLook; change:(look:DressUpLook)=>void };
export function MixWardrobe({look,change}:Props) {
  const [part,setPart]=useState(0);
  const [key,,options]=parts[part];
  function preview(id:string) {
    const next={...look,[key]:id,inspirationNote:undefined};
    if(key==='top'||key==='bottom') next.dress='none';
    if(key==='dress' && id!=='none') next.coat='none';
    return next;
  }
  return <div className="mix-layout">
    <div className="mix-rail">{parts.map(([,title],i)=>
      <button key={title} aria-pressed={part===i} onClick={()=>setPart(i)}>{title}</button>)}</div>
    <div key={key} className={'mix-cards mix-'+key}>
      {options.map(item=>{
        const on=look[key]===item.id&&(!(key==='top'||key==='bottom')||look.dress==='none');
        const sample='hex' in item?item.hex:'base' in item?item.base:undefined;
        return <button key={item.id} className="look-card" aria-pressed={on} onClick={()=>change(preview(item.id))}>
          <div className="look-picture">
            {sample?<i className="mix-pearl" style={{backgroundColor:sample}}/>:<PaperDollCanvas look={preview(item.id)}/>}
          </div>
          <span>{item.name}</span>{on&&<Check/>}
        </button>;
      })}
    </div>
  </div>;
}

export function Inspiration({look,change}:Props) {
  const [kind,setKind]=useState(0);
  return <div className="mix-layout">
    <div className="mix-rail">{['时装','插画','妆发'].map((label,i)=>
      <button key={label} aria-pressed={kind===i} onClick={()=>setKind(i)}>{label}</button>)}</div>
    <div className="mix-cards" key={kind}>
      {kind===2 ? DRESSUP_FACES.map((face,i)=>
        <button className="look-card" key={face.id} onClick={()=>{
          const style=face.hair.includes('短')?'bob':face.hair.includes('卷')?'wavy':face.hair.includes('马尾')?'high_pony':'long_straight';
          change({...look,hairBack:style,hairFront:HAIR_FRONT_STYLES[i%4].id,
            hairColor:['espresso','linen','honey','espresso'][i%4],eyeStyle:EYE_STYLES[i%4].id,
            lipColor:LIP_COLORS[i%LIP_COLORS.length].id});
        }}>
          <div className="look-picture"><img src={face.src} loading="lazy" alt=""/></div><span>{face.name}</span>
        </button>) : DRESSUP_OUTFITS.filter(o=>o.kind===(kind?'anime':'real')).map(o=>
        <button key={o.id} className="look-card" onClick={()=>change(applyInspirationFromCatalog(o,look))}>
          <div className="look-picture"><img src={o.src} loading="lazy" alt=""/></div><span>{o.name}</span>
        </button>)}
    </div>
  </div>;
}
