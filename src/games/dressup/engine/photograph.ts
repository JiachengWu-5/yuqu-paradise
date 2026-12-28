import { registerPlugin } from '@capacitor/core';
import { isNativeAndroid } from '../../../platform/nativeBridge';
import { backdrop, companions, sprite, type Shot } from './studio';

import type { Garments } from './wardrobe';
import { makeLayers, view } from './layers';

const Album = registerPlugin<{ save: (opts:{ data:string })=>Promise<void> }>('StudioAlbum');

async function loadLayer(url:string) {
  const img=new Image();
  img.src=url;
  await img.decode();
  return img;
}

// Render a clean portrait from the same layers as the stage. No screenshot or UI in the export.
export async function savePrint(shot:Shot, doll?:SVGSVGElement|null, wear?:Garments) {
  const width=1080, height=1440;
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  const ctx=canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const body = doll ? 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(doll)) : sprite(shot);
  const layers=wear?makeLayers(shot.model,wear):[];
  const [scene,...art]=await Promise.all([loadLayer(backdrop(shot.scene)),...(wear?layers.map(l=>loadLayer(l.src)):[loadLayer(body)])]);
  const model=art[0];
  const size=Math.max(width/scene.width,height/scene.height);
  ctx.drawImage(scene, (width-size*scene.width)/2,(height-size*scene.height)/2,scene.width*size,scene.height*size);
  ctx.fillStyle='rgba(255,243,218,.08)';ctx.fillRect(0,0,width,height);
  const h=height*.92, w=h*(wear?view.w/view.h:doll?320/525:model.width/model.height);
  const ground=ctx.createRadialGradient(0,0,0,0,0,270);
  ground.addColorStop(0,'rgba(65,32,31,.42)');ground.addColorStop(1,'rgba(65,32,31,0)');
  ctx.save();ctx.translate(width/2,height*.956);ctx.scale(1,.13);ctx.fillStyle=ground;ctx.fillRect(-270,-270,540,540);ctx.restore();
  ctx.save();ctx.shadowColor='#521a1e30';ctx.shadowOffsetY=8;ctx.shadowBlur=14;
  if(wear) {
    ctx.translate((width-w)/2,(height-h)/2);
    ctx.scale(w/view.w,h/view.h);
    layers.forEach(({x,y,w,h,mirror,clip,filter},i)=>{
      ctx.save();
      if(mirror) {ctx.translate(2*x+w,0);ctx.scale(-1,1);}
      if(filter) ctx.filter=filter;
      if(clip) ctx.clip(new Path2D(clip));
      ctx.drawImage(art[i],x,y,w,h);ctx.restore();
      ctx.shadowColor='transparent';
    });
  } else ctx.drawImage(model,(width-w)/2,(height-h)/2,w,h);
  ctx.restore();
  if (shot.fx===6) {
    const sheet=await loadLayer('./art/birdside.webp');
    for(const {id,x,y,size,left,frame} of companions) {
      const w=size*width;
      ctx.save();ctx.translate(x*width,y*height);
      if(left)ctx.scale(-1,1);
      ctx.drawImage(sheet,frame*196,id*196,196,196,-w/2,-w/2,w,w);
      ctx.restore();
    }
  } else if (shot.fx===5) {
    const sun=ctx.createRadialGradient(0,0,10,0,0,height);
    sun.addColorStop(0,'#ffda75bd');sun.addColorStop(.55,'#ffad5b2b');sun.addColorStop(1,'#ff5a4720');
    ctx.fillStyle=sun;ctx.fillRect(0,0,width,height);
  } else if (shot.fx) {
    for(let i=0;i<48;i++) {
      const x=(i*277+47)%width,y=(i*i*29+65)%height;
      if (Math.abs(x-width*.5)<width*.22 && y<height*.7) continue;
      const r=5+(i*7)%18;
      ctx.save();ctx.translate(x,y);ctx.beginPath();
      if(shot.fx===1) {
        ctx.ellipse(0,0,r,r*.48,i*1.23,0,Math.PI*2);ctx.fillStyle=i%2?'#fff5f4cf':'#ffafc1ca';
      } else if(shot.fx===2) {
        for (let j=0;j<8;++j) { const d=j%2?r*.29:r*1.6;ctx.lineTo(Math.cos(j*Math.PI/4)*d,Math.sin(j*Math.PI/4)*d); }
        ctx.fillStyle='#fff5ba';ctx.shadowColor='#ffdf6e';ctx.shadowBlur=17;
      } else if(shot.fx===3) {
        ctx.arc(0,0,r*.45,0,Math.PI*2);ctx.fillStyle='#fffffff0';ctx.shadowColor='white';ctx.shadowBlur=5;
      } else {
        ctx.arc(0,0,r*1.7,0,Math.PI*2);ctx.strokeStyle='#fffaff9f';ctx.lineWidth=3;ctx.stroke();
        ctx.fillStyle='#bae9ff42';ctx.fill();ctx.beginPath();ctx.arc(-r*.6,-r*.8,r*.25,0,Math.PI*2);ctx.fillStyle='white';
      }
      ctx.fill();ctx.restore();
    }
  }
  const url=canvas.toDataURL('image/jpeg',.95);
  if (isNativeAndroid()) return Album.save({data:url.split(',')[1]});
  const a=document.createElement('a');a.href=url;a.download='羽趣乐园-'+Date.now()+'.jpg';a.click();
}
