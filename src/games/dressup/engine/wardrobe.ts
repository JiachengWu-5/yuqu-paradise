import { STYLING_CHALLENGES, STAGE_BACKDROPS, type SeasonTag, type StylingScoreResult } from './dressupEngine';
import { briefs, type Shot } from './studio';

export const clothes = {
  top: [
    { name:'铃兰白茶', season:'spring' },
    { name:'莓果罗纹', season:'winter' },
    { name:'海盐泡芙', season:'summer' },
    { name:'雾紫雪纺', season:'party' },
    { name:'焦糖毛衣', season:'autumn' },
    { name:'墨色绮梦', season:'party' },
    { name:'巡护衬衫', season:'autumn' },
  ],
  skirt: [
    { name:'薄荷百褶', season:'spring' },
    { name:'冬日格纹', season:'winter' },
    { name:'蓝莓牛仔', season:'autumn' },
    { name:'落樱千层', season:'spring' },
    { name:'星夜长裙', season:'party' },
    { name:'栀子花期', season:'summer' },
    { name:'晴空长裤', season:'autumn' },
    { name:'亚麻假日', season:'summer' },
    { name:'黑金西裤', season:'winter' },
    { name:'山野工装裤', season:'autumn' },
  ],
  shoe: [
    { name:'漆皮舞鞋', season:'spring' },
    { name:'栗茸雪靴', season:'winter' },
    { name:'云朵白鞋', season:'summer' },
    { name:'莓果短靴', season:'autumn' },
    { name:'香槟之夜', season:'party' },
    { name:'蝴蝶足尖', season:'party' },
    { name:'山径登山靴', season:'autumn' },
  ],
  hat: [
    { name:'春日草帽', season:'spring' },
    { name:'初雪绒帽', season:'winter' },
    { name:'绛红贝雷', season:'autumn' },
    { name:'月桂星冠', season:'party' },
    { name:'蓝色发带', season:'summer' },
    { name:'小苍兰', season:'spring' },
    { name:'星标棒球帽', season:'summer' },
    { name:'夜色玫瑰', season:'party' },
    { name:'林野遮阳帽', season:'autumn' },
  ],
  bag: [
    { name:'云朵挎包', season:'spring' },
    { name:'焦糖方包', season:'autumn' },
    { name:'假日野餐', season:'summer' },
    { name:'冬日心意', season:'winter' },
    { name:'午夜星河', season:'party' },
    { name:'水晶舞会', season:'party' },
    { name:'观鸟望远镜', season:'autumn' },
    { name:'随行相机', season:'autumn' },
  ],
} as const;
export type Part = keyof typeof clothes;
export const parts = Object.keys(clothes) as Part[];
export const labels = { top:'上衣', skirt:'下装', shoe:'鞋履', hat:'帽饰', bag:'手袋' };
export const seasons:Record<SeasonTag,string>={ spring:'春日', summer:'盛夏', autumn:'秋日', winter:'暖冬', party:'晚宴' };
export const dyes=[
  {name:'原色',color:'conic-gradient(#ef788a,#ead069,#9bdeb3,#7dc3f0,#c3a6ea,#ef788a)',filter:'none'},
  ...([['蔷薇','#ec8797',300],['暖阳','#f3c16b',0],['青竹','#81c494',88],
    ['海蓝','#75b7e9',169],['紫藤','#b196ed',221]] as const).map(([name,color,deg])=>({
      name,color,filter:'grayscale(1) brightness(.83) sepia(.82) saturate(2.6) hue-rotate('+deg+'deg)',
    })),
  {name:'墨灰',color:'#47455a',filter:'grayscale(1) brightness(.56) contrast(1.15)'},
];
export type Garments = Record<Part,number> & {dye?:Partial<Record<Part,number>>};
export const defaultClothes:Garments={top:6,skirt:6,shoe:6,hat:8,bag:6};
const outdoors:Record<Part,number[]>={top:[4,6],skirt:[6,7,9],shoe:[2,3,6],hat:[0,6,8],bag:[6,7]};
export function suitable(part:Part,index:number,job:number){
  const quest=STYLING_CHALLENGES[job];
  return quest.id==='wetland_watch'?outdoors[part].includes(index):quest.targetSeasons.includes(clothes[part][index]?.season);
}
export function isGarments(data:unknown):data is Garments {
  return !!data && typeof data==='object' && parts.every(key=>{
    const n=(data as Garments)[key];
    const tone=(data as Garments).dye?.[key]??0;
    return Number.isInteger(tone)&&tone>=0&&tone<dyes.length&&Number.isInteger(n)&&n<clothes[key].length&&n>=((key==='hat'||key==='bag')?-1:0);
  });
}
export function itemSrc(key:Part|'model', index:number) {
  return './art/wardrobe/'+key+'-'+index+'.webp';
}
export function randomClothes():Garments {
  const next={...defaultClothes};
  parts.forEach(p=>{next[p]=Math.floor(Math.random()*clothes[p].length);});
  return next;
}

export function rateClothes(wear:Garments, shot:Shot, i:number, perfect=false):StylingScoreResult & {matches:boolean[]} {
  const quest=STYLING_CHALLENGES[i];
  const matches=parts.map(p=>suitable(p,wear[p],i));
  matches.push(quest.preferredBackdrops.includes(STAGE_BACKDROPS[shot.scene].id),shot.fx===briefs[i].fx);
  const weights=[15,15,10,6,6,9,4];
  const score=perfect?100:matches.reduce((n,ok,k)=>n+(ok?weights[k]:0),35);
  const grade=score>=95?'SSS':score>=85?'S':score>=75?'A':'B';
  const rejects=[...parts.map(p=>labels[p]),'布景','光效'].filter((_,k)=>!matches[k]);
  const critique=perfect?'已启用满分评分':score===100?'全套搭配完美契合主题！':
    '再搭配一下'+rejects.slice(0,3).join('、')+'，会更符合这次的委托。';
  const coins=Math.round(quest.rewardCoins*({SSS:1.6,S:1.25,A:1,B:.35}[grade]));
  return {matches,score,grade,critique,coins};
}
