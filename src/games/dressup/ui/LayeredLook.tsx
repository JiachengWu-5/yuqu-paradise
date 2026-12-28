import { useId, useMemo, useRef, useState } from 'react';
import { makeLayers, view, type Layer } from '../engine/layers';
import type { Garments } from '../engine/wardrobe';
import { models } from '../engine/studio';

type Look = { id:string; model:number; layers:Layer[] };

// Every outfit has its own clips. Reveal it in one paint when even the last
// hair, shoe or neckline is ready. Reconciliation keeps the previous group
// alive until then, including on a cold WebView cache.
function Outfit({look,visible,commit,fail}:{
  look:Look;visible:boolean;commit:(look:Look)=>void;fail:(id:string)=>void;
}){
  const ns=useId().replace(/:/g,'');
  const loaded=useRef(new Set<number>());
  const {layers}=look;
  function ready(i:number){
    loaded.current.add(i);
    if(!visible&&loaded.current.size===layers.length)commit(look);
  }
  return <g className="fashion-outfit" visibility={visible?'visible':'hidden'} data-model={look.model}>
    <defs>{layers.map(({clip},i)=>clip&&<clipPath key={i} id={ns+i}><path d={clip}/></clipPath>)}</defs>
    {layers.map(({src,x,y,w,h,mirror,clip,filter},i)=>
      <image key={i} style={{filter}} href={src} clipPath={clip?'url(#'+ns+i+')':undefined}
        x={x} y={y} width={w} height={h} preserveAspectRatio="none"
        transform={mirror?'translate('+(x*2+w)+',0) scale(-1,1)':undefined}
        onLoad={()=>ready(i)} onError={()=>fail(look.id)}/>)}
  </g>;
}

export function LayeredLook({model,wear}:{model:number;wear:Garments}) {
  const [shown,setShown]=useState<Look|null>(null);
  const [error,setError]=useState('');
  const next=useMemo(()=>({id:JSON.stringify([model,wear]),model,layers:makeLayers(model,wear)}),[model,wear]);
  const pending=shown?.id!==next.id;
  const outfits=shown&&pending?[shown,next]:[next];
  return <svg className="fashion-layered" viewBox={'0 0 '+view.w+' '+view.h}
    aria-label={models[shown?.model??model]+'的搭配'} role="img" aria-busy={pending&&error!==next.id}>
    {outfits.map(look=><Outfit key={look.id} look={look} visible={look.id===shown?.id}
      commit={look=>{setShown(look);setError('')}} fail={setError}/>)}
    {pending&&(!shown||error===next.id)&&<text className="fashion-loading" x="380" y={shown?1110:620} textAnchor="middle">
      {error===next.id?'造型未加载，请重新选择':'正在搭配…'}
    </text>}
  </svg>;
}
