import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STAGE_BACKDROPS as scenes, STYLING_CHALLENGES as jobs } from '../src/games/dressup/engine/dressupEngine';
import { backdrop, briefs, initialShot, isShot, judge, models, outfits, poses, sprite } from '../src/games/dressup/engine/studio';
import { clothes, defaultClothes, isGarments, parts, rateClothes, suitable } from '../src/games/dressup/engine/wardrobe';
import { makeLayers, view } from '../src/games/dressup/engine/layers';

describe('离线造型棚',()=>{
  it('每个模特的每套写真都有三个完整站姿和可选布景',()=>{
    const files=new Set<string>();
    models.forEach((_,model)=>outfits.forEach((_,suit)=>poses.forEach((_,pose)=>{
      files.add(sprite({...initialShot,model,suit,pose}));
    })));
    expect(files.size).toBe(90);
    scenes.forEach((_,i)=>files.add(backdrop(i)));
    for(const file of files) expect(existsSync(join('public',file)),file).toBe(true);
  });
  it('搭配单件时只替换选中图层，三位人物的衣物都在画面内',()=>{
    const files=new Set<string>();
    models.forEach((_,m)=>{
      const original=makeLayers(m,defaultClothes);
      parts.forEach(k=>clothes[k].forEach((_,i)=>{
        const next=makeLayers(m,{...defaultClothes,[k]:i});
        expect(next.filter((l,n)=>original[n].src!==l.src).length).toBe(defaultClothes[k]===i?0:k==='shoe'?2:1);
        for(const {x,y,w,h,src} of next) {
          files.add(src);
          expect(Math.min(x,y,view.w-x-w,view.h-y-h)).toBeGreaterThanOrEqual(0);
        }
      }));
    });
    expect(files.size).toBe(44);
    for(const file of files) expect(existsSync(join('public',file)),file).toBe(true);
  });
  it('不打开修改器也能完成全部委托',()=>{
    jobs.forEach((q,i)=>{
      const scene=scenes.findIndex(s=>s.id===q.preferredBackdrops[0]);
      const {fx,pose}=briefs[i];
      const ok=(o:{season:string})=>o.season===q.targetSeasons[0];
      const shot={...initialShot,pose,scene,fx,suit:outfits.findIndex(ok)};
      const wear={...defaultClothes};
      for(const k of parts) wear[k]=clothes[k].findIndex((_,id)=>suitable(k,id,i));
      expect(isGarments(wear)&&isShot(shot)).toBe(true);
      expect(rateClothes(wear,shot,i).score).toBe(100);
      expect(judge(shot,i).score).toBe(100);
    });
  });
  it('忽略损坏的进度，允许卸下帽饰与手袋',()=>{
    expect(isShot({...initialShot,suit:900})).toBe(false);
    expect(isGarments({...defaultClothes,hat:-1,bag:-1})).toBe(true);
    expect(isGarments({...defaultClothes,skirt:-1})).toBe(false);
    expect(isGarments({...defaultClothes,dye:{hat:30}})).toBe(false);
  });
});
