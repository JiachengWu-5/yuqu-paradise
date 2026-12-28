import {execFileSync} from 'node:child_process';
const [, , kit, pair]=process.argv;
if (!kit||!pair) throw new Error('Pass the transparent equipment sheet followed by the two field backgrounds.');
function pack(src,output,x,y,w,h,scale=''){
  execFileSync('ffmpeg',['-v','error','-y','-i',src,'-vf','crop='+[w,h,x,y].join(':')+':exact=1'+scale,'-quality','89','public/art/'+output+'.webp']);
}
const items=[
  ['top-6',52,12,410,491],['skirt-9',678,10,180,492],['hat-8',1026,92,500,318],
  ['shoe-6',125,521,265,494],['bag-6',560,544,415,465],['bag-7',1059,546,434,450],
];
for(const [name,x,y,w,h] of items)pack(kit,'wardrobe/'+name,x,y,w,h);
for(const [i,scene] of ['wetlands','birdtrail'].entries())pack(pair,scene,1+i*768,0,766,1024,',scale=720:960:flags=lanczos');
