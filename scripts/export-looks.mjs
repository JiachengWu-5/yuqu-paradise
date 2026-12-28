/** Split the transparent 3 × 2 character atlases. Requires ffmpeg + ffprobe on PATH.
 * node scripts/export-looks.mjs a0 path-to.png       (model a, sets 0/1)
 * Sprite cells are separated at the transparent gutters, not exactly the grid
 * midpoint. The bounding boxes preserve shoe tips and flyaway strands.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [id, file] = process.argv.slice(2);
const element = ['model','top','skirt','shoe','hat','bag','pants','slacks'].includes(id);
const rows = id==='model'||id==='slacks'?1:2;
if ((!element&&!/^[a-c][0-4]$/.test(id)) || !file) throw new Error('Usage: node scripts/export-looks.mjs [a-c][0-4] ATLAS.png');
const root = element ? 'public/art/wardrobe' : 'public/art/looks';
mkdirSync(root, { recursive: true });
const [w,h] = execFileSync('ffprobe', ['-v','error','-show_entries','stream=width,height','-of','csv=p=0',file], { encoding:'utf8' }).trim().split(',').map(Number);
const alpha = execFileSync('ffmpeg',['-v','error','-i',file,'-vf','alphaextract','-pix_fmt','gray','-f','rawvideo','-'], { maxBuffer: w*h*2 });
function extent(x0,y0,x1,y1) {
  const xs = new Uint32Array(w), ys = new Uint32Array(h);
  let left=w, right=0, top=h, bottom=0;
  for (let y=y0; y<y1; ++y) for (let x=x0; x<x1; ++x) {
    const a = alpha[x+w*y];
    if (a < 96) continue;
    xs[x]++; ys[y]++;
    left=Math.min(left,x); right=Math.max(right,x+1);
    top=Math.min(top,y); bottom=Math.max(bottom,y+1);
  }
  return {xs,ys,left,right,top,bottom};
}

function cut(proj, center) {
  let start, mid, max=0;
  const width = Math.floor(proj.length / 9);
  for (let i=Math.floor(center-width); i<center+width; ++i) {
    if (proj[i]) { start=undefined; continue; }
    start ??= i;
    if (i+1-start > max) { max=i+1-start; mid=Math.round((i+1+start)/2); }
  }
  if (mid===undefined) throw new Error('No transparent gap near ' + center + ' — check atlas');
  return mid;
}

const ys = rows===1?[0,h]:[0, cut(extent(0,0,w,h).ys, id==='pants'?h*.69:h/2), h];
for (let row=0; row<rows; ++row) {
  const {xs} = extent(0,ys[row],w,ys[row+1]);
  const splits = [0,cut(xs,w/3),cut(xs,2*w/3),w];
  for (let i=0; i<3; ++i) {
    const box=extent(splits[i],ys[row],splits[i+1],ys[row+1]);
    const left=Math.max(splits[i],box.left-4), top=Math.max(ys[row],box.top-4);
    const width=Math.min(splits[i+1],box.right+4)-left, height=Math.min(ys[row+1],box.bottom+4)-top;
    if (height<h*(element ? .04 : .36) || width<w*(element ? .04 : .09) || width>w*.4) throw new Error('Invalid cell: '+JSON.stringify({width,height}));
    const dest=id==='slacks'?'skirt-'+(i+6)+'.webp':id==='pants'? ['skirt-6','skirt-7','skirt-8','hat-0','hat-6','hat-7'][row*3+i]+'.webp' : element?id+'-'+(row*3+i)+'.webp':id[0]+'-'+(Number(id[1])*2+row)+'-'+i+'.webp';
    console.log(dest, width+'x'+height, '@', left,top);
    execFileSync('ffmpeg',['-v','error','-y','-i',file,'-vf','crop='+[width,height,left,top].join(':')+':exact=1','-c:v','libwebp','-quality',element?'91':'87','-compression_level','6',join(root,dest)]);
  }
}
