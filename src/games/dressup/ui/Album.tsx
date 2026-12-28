import { Camera, Download, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { STAGE_BACKDROPS, type SavedLookEntry } from '../engine/dressupEngine';
import { type Photo, backdrop, sprite, outfits } from '../engine/studio';
import { clothes } from '../engine/wardrobe';
import { PaperDollCanvas } from './PaperDollCanvas';
import { Particles } from './FashionStage';
import { LayeredLook } from './LayeredLook';
import { isNativeAndroid } from '../../../platform/nativeBridge';

export function Album({photos,previous,close,apply,remove,exportCurrent}:{photos:Photo[];previous:SavedLookEntry[];
  close:()=>void;apply:(item:Photo|SavedLookEntry)=>void;remove:(item:Photo|SavedLookEntry)=>void;
  exportCurrent:()=>void;
}) {
  const [pending,setPending]=useState<number|string|null>(null);
  const list=[...photos,...previous].sort((a,b)=>('look' in b?b.timestamp:b.id)-('look' in a?a.timestamp:a.id));
  return <div className="fashion-sheet fashion-album" role="dialog" aria-label="我的作品">
    <header><strong>我的作品</strong><button className="album-print" onClick={exportCurrent}>
      <Download/>{isNativeAndroid()?'当前造型存入手机':'导出当前造型'}</button>
      <button className="fashion-x" aria-label="关闭" onClick={close}><X/></button></header>
    {list.length===0 ? <div className="fashion-empty"><Camera/><strong>还没有作品</strong>搭配好后，点「拍照」把造型留在这里。</div> :
      <div className="album-list">
        {list.map(item=>{
          const legacy='look' in item;
          const scene=legacy?STAGE_BACKDROPS.findIndex(s=>s.id===item.look.backdrop):item.scene;
          return <div key={item.id} className="album-record">
            <button type="button" onClick={()=>apply(item)} className="look-card">
              <div className="look-picture" style={{backgroundImage:'url('+backdrop(Math.max(0,scene))+')'}}>
                {legacy?<PaperDollCanvas look={item.look}/>:item.wear?
                  <LayeredLook model={item.model} wear={item.wear}/>:<img src={sprite(item)} alt=""/>}
                {!legacy&&<Particles fx={item.fx}/>}
              </div>
              <span>{legacy?item.label:item.wear?clothes.top[item.wear.top].name:outfits[item.suit].name}</span>
            </button>
            {pending===item.id?<div className="album-confirm"><button onClick={()=>{remove(item);setPending(null);}}>确认删除</button>
              <button onClick={()=>setPending(null)}>取消</button></div>:
              <button type="button" className="album-delete" aria-label="删除作品" onClick={()=>setPending(item.id)}><Trash2/></button>}
          </div>;
        })}
      </div>}
    <small>点击作品即可重新搭配。手机相册导出支持 Android 10 及更新版本。</small>
  </div>;
}
