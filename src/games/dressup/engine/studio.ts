import {
  STAGE_BACKDROPS as scenes, STYLING_CHALLENGES as jobs,
  type SeasonTag, type StylingScoreResult,
} from './dressupEngine';

import { isGarments, type Garments } from './wardrobe';

export const models = ['沐棠', '清禾', '夏梨'];
export const poses = ['自信叉腰', '侧目回眸', '轻盈俏步'];
export const filters = ['自然光', '落樱', '星芒', '初雪', '泡泡', '夕照', '伴飞'];
export const outfits: { name:string; season:SeasonTag; tint:string }[] = [
  { name:'薄荷花园', season:'spring', tint:'#c6e8d6' },
  { name:'月光缎影', season:'party', tint:'#cbdcf6' },
  { name:'桃花来信', season:'spring', tint:'#f9cbd5' },
  { name:'岛屿微风', season:'summer', tint:'#d7e1bf' },
  { name:'栗色机车', season:'autumn', tint:'#e5baba' },
  { name:'暖绒拿铁', season:'winter', tint:'#f1d2b4' },
  { name:'冬日莓果', season:'winter', tint:'#f8bbbd' },
  { name:'街角书店', season:'autumn', tint:'#b9d8ed' },
  { name:'深蓝波点', season:'summer', tint:'#ced1e4' },
  { name:'紫藤舞曲', season:'party', tint:'#e5d2f4' },
];

export type Shot = { model:number; suit:number; pose:number; scene:number; fx:number };
export type Photo = Shot & { id:number; wear?:Garments };
export const initialShot: Shot = { model:0, suit:0, pose:0, scene:6, fx:0 };

export const library = [models, outfits, poses, scenes, filters] as const;
export const controls = ['model','suit','pose','scene','fx'] as const;
export function isShot(data: unknown): data is Shot {
  return !!data && typeof data === 'object' && controls.every((key,i) => {
    const n = (data as Shot)[key];
    return Number.isInteger(n) && n >= 0 && n < library[i].length;
  });
}
export function sprite({model,suit,pose}: Shot) {
  return './art/looks/' + 'abc'[model] + '-' + suit + '-' + pose + '.webp';
}
export function backdrop(i:number) { return './art/' + scenes[i].id + '.webp'; }
export function randomShot():Shot {
  const [model,suit,pose,scene,fx] = library.map(items=>Math.floor(Math.random()*items.length));
  return {model,suit,pose,scene,fx};
}

export const briefs = [
  { pose:2, fx:1, season:'春日轻裙', tip:'轻快地踮起脚，拍下花瓣落下的一刻。' },
  { pose:0, fx:2, season:'晚宴礼服', tip:'用自信的站姿，在闪耀的灯光下亮相。' },
  { pose:1, fx:5, season:'秋日外套', tip:'在傍晚的街头，回头看一眼镜头。' },
  { pose:0, fx:3, season:'冬日暖装', tip:'雪花扬起时，一手叉腰，看向镜头。' },
  { pose:2, fx:4, season:'夏日轻装', tip:'让海风吹起泡泡，抬脚定格假日。' },
  { pose:1, fx:6, season:'秋日外套', tip:'站在栈道上轻轻回眸，记录身旁飞过的鸟儿。' },
];

export const companions=[
  {id:0,x:.14,y:.25,size:.17,left:false,frame:3},
  {id:1,x:.8,y:.2,size:.153,left:true,frame:7},
  {id:2,x:.87,y:.7,size:.14,left:true,frame:5},
];
export const briefLabels = (i:number) => {
  const {pose,fx,season}=briefs[i];
  return [season,scenes.find(s=>s.id===jobs[i].preferredBackdrops[0])!.name,poses[pose],filters[fx]];
};
export function judge(shot:Shot, i:number, perfect=false): StylingScoreResult & {matches:boolean[]} {
  const job = jobs[i], brief = briefs[i];
  const matches = [
    job.targetSeasons.includes(outfits[shot.suit].season),
    job.preferredBackdrops.includes(scenes[shot.scene].id),
    brief.pose===shot.pose,
    brief.fx===shot.fx,
  ];
  const weights=[28,15,10,7];
  const score = perfect ? 100 : matches.reduce((sum,match,k)=>sum+(match?weights[k]:0),40);
  const grade = score>=95?'SSS':score>=85?'S':score>=75?'A':'B';
  const missing=briefLabels(i).filter((_,k)=>!matches[k]);
  const critique=perfect?'已启用满分评分':!missing.length?'服装、场景和动作都契合委托，完美定格！':'再试试「'+missing.join('」「')+'」';
  const coins=Math.round(job.rewardCoins*({SSS:1.6,S:1.25,A:1,B:.35}[grade]));
  return {score,grade,critique,coins,matches};
}

const key = 'qingyi.studio.v3.';
export function read<T>(name:string, fallback:T):T {
  try {return JSON.parse(localStorage.getItem(key+name) || 'null') ?? fallback;} catch {return fallback;}
}
export function write(name:string, value:unknown) {
  try {localStorage.setItem(key+name,JSON.stringify(value));return true;} catch {return false;}
}
export function loadPhotos():Photo[] {
  const list=read<Photo[]>('photos',[]);
  return Array.isArray(list)?list.filter(item=>isShot(item)&&Number.isSafeInteger(item.id)&&(!item.wear||isGarments(item.wear))).slice(0,60):[];
}
