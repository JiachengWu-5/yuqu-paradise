import { ArrowLeftRight, ArrowUpDown, Bomb } from 'lucide-react';
import type { M3Special } from '../engine/match3Engine';

export const gemNames=['红宝石','蓝水晶','绿翡翠','金星石','紫方晶','琥珀心','青月滴','彩虹球'];
export const gemColors=['#ff4853','#4e9bff','#54fa9b','#ffdd4c','#cf83ff','#ff8838','#59ffff','#fff5dc'];
export function GemIcon({kind,special='none'}:{kind:number;special?:M3Special}) {
  const index=special==='rainbow'?7:kind;
  const Symbol=special==='row'?ArrowLeftRight:special==='col'?ArrowUpDown:special==='bomb'?Bomb:null;
  return <span className={'gem gem-'+special}>
    <img alt="" draggable={false} src={'./art/gem-'+index+'.webp'}/>
    {Symbol&&<Symbol strokeWidth={3.6}/>}
  </span>;
}
