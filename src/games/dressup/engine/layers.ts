import { dyes, itemSrc, type Part, type Garments } from './wardrobe';

export type Layer = { src:string; x:number; y:number; w:number; h:number; mirror?:boolean; clip?:string; filter?:string };
export const view = { w:760,h:1240 };

// Space is measured relative to the original pose library's shared waist
// and shoulder lines. All assets use these coordinates at every zoom level.
// Body images are full, unbroken portraits. Use each one's centre, shoulders,
// fingers and heels as anchors. All three share a neck at 186 and a waist at 428.
const bodies = [
  [195,14,389,1166,190,308,79],
  [192,35,385,1145,191,308,81],
  [193,36,386,1144,191,308,81],
];
const tops = [
  [0,192,368,278], [0,193,340,273], [0,202,347,267],
  [0,204,387,267], [0,199,350,272], [0,197,355,276],[0,192,348,279],
];
// Follow each garment's front collar down from the shared neck. This hides
// the back lining behind the intact neck in both the SVG and the photo export.
const necklines=[
  'M0 0 H353 V243 Q375 250 380 277 Q385 250 407 243 V0',
  'M0 0 H353 V244 Q380 252 407 244 V0',
  'M0 0 H353 V245 Q353 253 338 259 Q342 283 380 312 Q418 283 422 259 Q407 253 407 245 V0',
  'M0 0 H353 V244 Q353 256 334 261 Q352 295 380 314 Q408 295 426 261 Q407 256 407 244 V0',
  'M0 0 H353 V244 Q353 253 339 257 Q347 266 380 275 Q413 266 421 257 Q407 253 407 244 V0',
  'M0 0 H353 V248 Q354 254 370 262 Q380 268 380 277 Q380 268 390 262 Q406 254 407 248 V0',
  'M0 0 H353 V242 Q353 254 363 259 Q378 266 383 276 Q387 266 399 259 Q407 254 407 242 V0',
];
const skirts = [
  [-6,427,495,382], [0,427,465,542], [0,427,490,450],
  [0,427,478,385], [0,427,661,680], [0,427,552,503],
  [0,425,276,635],[0,425,275,637],[0,425,276,642],[0,425,292,646],
];
const shoes = [
  [74,92],[90,153],[80,102],[86,143],[82,139],[79,87],[85,146],
];
const hats = [
  [0,2,190,101],[0,-14,152,116],[0,9,160,84],
  [0,19,122,70],[0,39,114,73],[0,35,143,67],
  [0,7,148,105],[0,0,196,101],[0,9,223,103],
];
const bags = [
  [123,131],[144,139],[158,139],[131,139],[122,132],[127,126],[108,114],[119,113],
];
export function makeLayers(model:number, wear:Garments):Layer[] {
  const center=view.w/2, y0=40;
  const [left,y,w,h,footX1,footX2,hand]=bodies[model];
  const result:Layer[]=[{src:itemSrc('model',model),x:center-left,y:y+y0,w,h}];
  // Fitted trousers replace the opaque cycling shorts. Keep both arms and
  // heels visible without allowing the original knee contour to poke through.
  if(wear.skirt>=6)result[0].clip='M0 0 H760 V1240 H0 Z M251 584 V775 H157 V1078 H603 V775 H509 V584 Z';
  const add=(src:string,[x,y,w,h]:number[])=>result.push({src,x:center+x-w/2,y:y0+y,w,h});
  const [sw,sh]=shoes[wear.shoe];
  for(const [i,fx] of [footX1,footX2].entries()) {
    const x=center+fx-250-sw/2,y=y0+1180-sh;
    const clip=(wear.shoe===0||wear.shoe===5)
      ? 'M'+(x-2)+' '+(y+2)+' h'+(sw*.23)+' q'+(sw*.29)+' '+(wear.shoe===0?45:77)+' '+(sw*.6)+' 0 h'+(sw*.24)+' v'+sh+' h-100 Z'
      :undefined;
    result.push({src:itemSrc('shoe',wear.shoe),x,y,w:sw,h:sh,mirror:i===1,clip});
  }
  add(itemSrc('top',wear.top),tops[wear.top]);
  // Keep each blouse tucked behind the high waistband.
  result[result.length-1].clip=necklines[wear.top]+' H760 V397 H478 Q460 444 457 488 H303 Q300 444 282 397 H0 Z';
  add(itemSrc('skirt',wear.skirt),skirts[wear.skirt]);
  if(wear.hat>=0) add(itemSrc('hat',wear.hat),hats[wear.hat]);
  if(wear.bag>=0) {
    const [bw,bh]=bags[wear.bag];
    add(itemSrc('bag',wear.bag),[hand-250,620,bw,bh]);
    // Slip the near half of the handles behind the fingers.
    result[result.length-1].clip='M0 0 H760 V1240 H0 Z M197 643 L194 672 L211 680 L216 643 Z';
  }
  const keys:Part[]=['shoe','shoe','top','skirt'];
  if(wear.hat>=0) keys.push('hat');
  if(wear.bag>=0) keys.push('bag');
  keys.forEach((k,i)=>{result[i+1].filter=dyes[wear.dye?.[k]??0].filter;});
  return result;
}
