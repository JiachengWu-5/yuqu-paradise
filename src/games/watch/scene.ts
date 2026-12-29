import { birdFlight } from '../birds/flight';
import { habitats, landscape, speciesNames } from '../birds/species';
import { clamp, type Paint, type Sprites } from '../arcade/core';
import { height, subjects, type Frame, type Photo, type Point, type Subject, aimAt } from './engine';

// Foot anchors in each portrait, independent of the feather/tail bounding box.
const foot = [
  89, 83, 91, 86, 86, 89, 93, 87, 80, 78, 83, 90, 89, 92, 90, 86, 83, 77, 94, 93, 92, 95, 91, 93, 91, 91,
  89, 89, 93, 93, 95, 93, 94, 90, 92, 83, 80, 83, 82, 85, 85, 86, 93, 92, 92, 81, 81, 86, 93, 92, 77, 70,
  95, 97, 95, 94, 94, 87, 93, 94, 94, 95, 91, 95, 95, 94, 98, 98, 98, 97, 90, 91,
];
const rock = (spot: number) => [0, 1, 1, 1, 2, 2][spot];
async function decode(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
export async function sceneImages(spot: number, ids: number[],flyers:number[]=[]) {
  const assets: Sprites = new Map();
  const branch = habitats[spot].branch;
  const names = new Set(['birdside', ...flyers.map(i=>'profile-'+Math.floor(i/12)), ...ids.map((id) => 'birds-' + Math.floor(id / 6))]);
  const files = [...names].map((n) => [n, './art/' + n + '.webp']);
  files.push(
    ['view', landscape(spot)],
    ['limb', './art/watch/limb-' + branch + '.webp'],
    ['rock', './art/watch/rock-' + rock(spot) + '.webp'],
  );
  await Promise.all(
    files.map(async ([name, path]) => {
      assets.set(name, await decode(path));
    }),
  );
  return assets;
}
function background(c: Paint, img: HTMLImageElement, w: number, h: number, dx: number, dy: number) {
  const r = Math.max((w + 2) / img.width, (h + 2) / img.height) * 1.08;
  c.drawImage(
    img,
    (w - img.width * r) * 0.5 + dx,
    (h - img.height * r) * 0.5 + dy,
    img.width * r,
    img.height * r,
  );
}
function tree(spot: number, id: number) {
  return (
    ([1, 2, 3].includes(spot) && ![18, 23, 42].includes(id)) ||
    [0, 3, 7, 11, 19, 58, 62, 63, 65].includes(id)
  );
}
function support(c: Paint, assets: Sprites, b: Subject, w: number, h: number, spot: number) {
  const { x, y, size, id, left, slot } = b;
  const landing = y + size * (foot[id] / 100 - 0.54);
  c.save();
  c.translate(x, landing);
  const branch = slot !== 1 && tree(spot, id);
  if (left) c.scale(-1, 1);
  if (branch) {
    const side = habitats[spot].branch;
    const width = Math.max(size * 2.58, (left ? w - x : x) * 1.93);
    const hh = (width * 230) / 1080;
    c.drawImage(assets.get('limb')!, -width * 0.6, -hh * [0.71, 0.666, 0.6][side], width, hh);
  } else {
    const style = rock(spot);
    const width = Math.max(w * 0.64, size * 2.36);
    const support = assets.get('rock')!;
    const lip = [0.51, 0.41, 0.37][style];
    // Keep the uneven base of a rock below the bottom edge even when
    // the viewfinder pans past a raised perch at the side.
    const hh = Math.max(width * 0.19, (h - landing + Math.min(h * 0.17, 110)) / (1 - lip));
    c.drawImage(support, -width * (slot === 1 ? 0.5 : 0.656), -hh * lip, width, hh);
  }
  const shadow = c.createRadialGradient(0, 0, 0, 0, 0, size * 0.24);
  shadow.addColorStop(0, '#271b0de0');
  shadow.addColorStop(1, '#24150300');
  c.scale(1, 0.16);
  c.fillStyle = shadow;
  c.fillRect(-size * 0.24, -size * 0.24, size * 0.48, size * 0.48);
  c.restore();
}
function portrait(c: Paint, assets: Sprites, b: Subject) {
  const { id, x, y, size, left } = b;
  c.save();
  c.translate(x, y);
  if (left) c.scale(-1, 1);
  c.drawImage(
    assets.get('birds-' + Math.floor(id / 6))!,
    (id % 3) * 288,
    (Math.floor(id / 3) % 2) * 288,
    288,
    288,
    -size / 2,
    -size / 2,
    size,
    size,
  );
  c.restore();
}

export function preview(canvas: HTMLCanvasElement, assets: Sprites, spot: number, id: number) {
  const c = canvas.getContext('2d')!;
  const w = canvas.width,
    h = canvas.height;
  background(c, assets.get('view')!, w, h, 0, 0);
  const b = {
    x: w * 0.49,
    y: h * 0.47,
    slot: 0,
    id,
    left: false,
    size: Math.min(w * 0.72, h * 0.64),
    flight: false,
    special: false,
  };
  support(c, assets, b, w, h, spot);
  portrait(c, assets, b);
}
function drawShinyAura(c: Paint, x: number, y: number, size: number, time: number) {
  c.save();
  const r = size * 0.62;
  const glow = c.createRadialGradient(x, y, size * 0.14, x, y, r);
  glow.addColorStop(0, 'rgba(255, 224, 102, 0.52)');
  glow.addColorStop(0.55, 'rgba(255, 200, 64, 0.2)');
  glow.addColorStop(1, 'rgba(255, 200, 64, 0)');
  c.fillStyle = glow;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fff3b0';
  c.strokeStyle = '#99600b';
  c.lineWidth = 2;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    const angle = time * 1.4 + i * ((Math.PI * 2) / 3);
    const sx = x + Math.cos(angle) * size * 0.44;
    const sy = y + Math.sin(angle) * size * 0.38 - size * 0.08;
    c.font = `bold ${Math.round(Math.max(15, size * 0.12))}px sans-serif`;
    c.strokeText('✦', sx, sy);
    c.fillText('✦', sx, sy);
  }
  c.restore();
}

export function paintWorld(
  c: Paint,
  assets: Sprites,
  f: Frame,
  time = 0,
  forceShinySlot?: number,
) {
  const { width: w, spot } = f;
  const shinySlot = forceShinySlot ?? f.shinySlot;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  background(c, assets.get('view')!, w, height, f.driftX * w * 0.39, f.driftY * 0.4);
  const birds = subjects(f);
  for (const i of [0, 2, 1]) {
    const b = birds[i];
    support(c, assets, b, w, height, spot);
    if (shinySlot === i) drawShinyAura(c, b.x, b.y, b.size, time);
    portrait(c, assets, b);
  }
  const flying = birds[3];
  if (shinySlot === 3) drawShinyAura(c, flying.x, flying.y, flying.size, time);
  birdFlight(c, assets, flying.id, flying.x, flying.y, flying.size, f.flightTime * 4.6, flying.left);
}
function corners(
  c: Paint,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string,
  line: number,
) {
  c.lineWidth = line;
  c.strokeStyle = color;
  c.lineCap = 'round';
  c.beginPath();
  for (const vx of [-1, 1])
    for (const vy of [-1, 1]) {
      const a = x + (vx * w) / 2,
        b = y + (vy * h) / 2;
      c.moveTo(a - len * vx, b);
      c.lineTo(a, b);
      c.lineTo(a, b - len * vy);
    }
  c.stroke();
}
function ring(c: Paint, x: number, y: number, r: number, p: number, color: string, width: number) {
  c.beginPath();
  c.arc(x, y, r, -Math.PI * 0.5, Math.PI * (-0.5 + 2 * p));
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
export function viewfinder(c: Paint, f: Frame, aim: Point | null, focus: number, time: number) {
  const w = f.width;
  c.save();
  corners(c, w / 2, height / 2, w - 54, height - 50, 42, '#fffdfaab', 3);
  const lit = subjects(f)[f.light];
  if (!lit.flight) {
    const x = lit.x + (lit.left ? -1 : 1) * lit.size * 0.39,
      y = lit.y - lit.size * 0.42;
    const pulse = (time * 1.9) % 1;
    ring(c, x, y, 18 + 17 * pulse, 1, 'rgba(255,243,143,' + (1 - pulse) + ')', 3.5);
    c.fillStyle = '#59401ae0';
    c.beginPath();
    c.arc(x, y, 21, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffef97';
    c.font = 'bold 33px sans-serif';
    c.textAlign = 'center';
    c.fillText('♫', x, y + 11);
  }
  if (aim) {
    const { subject } = aimAt(f, aim);
    const isShiny = Boolean(subject && f.shinySlot === subject.slot);
    const color = subject ? (isShiny ? '#ffd54f' : focus >= 1 ? '#ffe972' : '#80ffbe') : '#fffdfa';
    const { x, y } = aim;
    const side = subject ? subject.size * 1.06 : 159;
    c.shadowColor = '#081619cc';
    c.shadowBlur = 4;
    corners(c, x, y, side * 1.29, side, side * 0.17, color, 4);
    ring(c, x, y, side * 0.45, 1, '#ffffff72', 2.5);
    ring(c, x, y, side * 0.45, focus, color, 6);
    if (subject) {
      const tag =
        (isShiny ? '✦异色 · ' : '') +
        speciesNames[subject.id] +
        ' · ' +
        (focus >= 1 ? '精准' : Math.floor(focus * 100) + '%');
      c.font = 'bold 22px sans-serif';
      c.textAlign = 'center';
      c.fillStyle = color;
      c.strokeStyle = '#173824';
      c.lineWidth = 5;
      c.lineJoin = 'round';
      const tx = clamp(x, 131, w - 131),
        ty = y > side * 0.5 + 50 ? y - side * 0.5 - 14 : y + side * 0.5 + 36;
      c.strokeText(tag, tx, ty);
      c.fillText(tag, tx, ty);
    }
  }
  c.restore();
}
export function photoCrop(p: Photo) {
  const b = subjects(p.frame)[p.slot];
  const h = b.size * (b.flight ? 1.64 : 1.33),
    w = h * 1.5;
  const x = clamp(
    b.x + (p.aim.x - b.x) * 0.52 + (b.left ? -1 : 1) * w * 0.067 - w / 2,
    0,
    p.frame.width - w,
  );
  const y = clamp(b.y + (p.aim.y - b.y) * 0.43 - h * 0.5, 0, height - h);
  return { x, y, w, h };
}
export function printPhoto(canvas: HTMLCanvasElement, assets: Sprites, p: Photo) {
  const c = canvas.getContext('2d')!;
  const { x, y, w, h } = photoCrop(p);
  c.save();
  c.scale(canvas.width / w, canvas.height / h);
  c.translate(-x, -y);
  paintWorld(c, assets, p.frame, 0, p.shiny ? p.slot : undefined);
  c.restore();
}
