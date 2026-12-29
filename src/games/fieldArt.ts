import type { ArkMapDef } from './arkbirds/engine';
import type { MeadowStage } from './meadow/engine';

type Ctx = CanvasRenderingContext2D;
const circle = Math.PI * 2;
function pill(c: Ctx, x: number, y: number, w: number, h: number, r: number, color: string) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}
function spot(c: Ctx, x: number, y: number, w: number, h: number, color: string, a = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, a, 0, circle);
  c.fill();
}
function blade(c: Ctx, x: number, y: number, r: number, color: string, a: number) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(-r * 0.5, -r * 0.55, 0, -r);
  c.quadraticCurveTo(r * 0.42, -r * 0.48, 0, 0);
  c.fillStyle = color;
  c.fill();
  c.restore();
}
function marsh(c: Ctx, x: number, y: number, w: number, h: number, key: number) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = key % 2 ? '#0c8f99c7' : '#42b3b6c7';
  c.fillRect(x, y, w, h);
  c.strokeStyle = '#d7fffd94';
  c.lineWidth = 1.9;
  for (let i = 0; i < 3; i++) {
    const tx = x + w * (0.12 + 0.23 * i),
      ty = y + h * (0.23 + ((i + key) % 3) * 0.29);
    c.beginPath();
    c.moveTo(tx, ty);
    c.quadraticCurveTo(tx + w * 0.14, ty - 6, tx + w * 0.26, ty);
    c.stroke();
  }
  if (key % 4 === 0) {
    spot(c, x + w * 0.28, y + h * 0.63, 12, 7, '#11594d99', -0.5);
    spot(c, x + w * 0.28, y + h * 0.6, 12, 7, '#86c664', -0.5);
    spot(c, x + w * 0.18, y + h * 0.43, 7, 4, '#9ad177', 0.45);
  }
  c.restore();
}
function gate(c: Ctx, x: number, y: number, home: boolean) {
  c.save();
  c.translate(x, y);
  const shade = home ? '#0a536d' : '#8c3e2c',
    tone = home ? '#2383a7' : '#c44a35';
  spot(c, 0, 22, 35, 10, '#42342274');
  c.beginPath();
  c.moveTo(-29, -26);
  c.lineTo(29, -26);
  c.lineTo(29, 14);
  c.quadraticCurveTo(22, 30, 0, 35);
  c.quadraticCurveTo(-22, 30, -29, 14);
  c.closePath();
  c.lineWidth = 4;
  c.strokeStyle = shade;
  c.stroke();
  c.fillStyle = tone;
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = '#fff4c5';
  c.stroke();
  if (home) {
    c.beginPath();
    c.moveTo(-18, -1);
    c.lineTo(0, -16);
    c.lineTo(18, -1);
    c.lineTo(13, -1);
    c.lineTo(13, 17);
    c.lineTo(-13, 17);
    c.lineTo(-13, -1);
    c.closePath();
    c.fillStyle = '#fff4da';
    c.fill();
    spot(c, 0, 3, 5, 5, shade);
  } else {
    c.beginPath();
    for (const m of [-10, 6]) {
      c.moveTo(m - 5, -13);
      c.lineTo(m + 7, 0);
      c.lineTo(m - 5, 13);
    }
    c.strokeStyle = '#fff5d5';
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.lineWidth = 6;
    c.stroke();
  }
  c.restore();
}
function lookout(c: Ctx, x: number, y: number) {
  c.save();
  c.translate(x + 40, y + 40);
  spot(c, 0, 23, 39, 15, '#28352161');
  pill(c, -34, -32, 68, 66, 12, '#58412e');
  pill(c, -34, -34, 68, 63, 11, '#926736');
  pill(c, -33, -35, 66, 57, 10, '#f6d397');
  for (let i = 0; i < 4; i++) {
    pill(c, -31, -33 + i * 13.5, 62, 13, 3, i % 2 ? '#d99f59' : '#e4af69');
    pill(c, -30, -33 + i * 13.5, 60, 1.5, 1, '#ffeac1c4');
  }
  for (const i of [-26, 26]) for (const j of [-28, 14]) spot(c, i, j, 2, 2, '#76472d');
  c.lineWidth = 4.5;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = '#8b512c';
  for (const z of [-9, 1]) {
    c.beginPath();
    c.moveTo(-10, z + 4);
    c.lineTo(0, z - 3);
    c.lineTo(10, z + 4);
    c.stroke();
  }
  c.restore();
}
function highlands(c: Ctx, map: ArkMapDef) {
  const colors = ['#123a5622', '#15678929', '#48572728', '#e09e412d', '#4527554d'];
  c.fillStyle = colors[map.index] ?? colors[0];
  c.fillRect(0, 0, 800, 480);
  for (const [r, line] of map.grid.entries())
    for (const [col, t] of [...line].entries()) {
      const x = col * 80,
        y = r * 80,
        n = r * 10 + col;
      if (t === '#') {
        c.fillStyle = '#133b2b20';
        c.fillRect(x, y, 80, 80);
        if ((n + map.index) % 3 !== 1) {
          const cx = x + 26 + ((n * 13) % 30),
            cy = y + 44 + ((n * 47) % 20);
          spot(c, cx, cy - 2, 21, 7, '#24432c48');
          for (let k = -2; k <= 2; k++)
            blade(
              c,
              cx,
              cy,
              15 + ((n * (k + 3)) % 16),
              ['#315e41', '#497e50', '#70a55a', '#54823c', '#7fa653'][k + 2],
              k * 0.61,
            );
          if (n % 3 === 0)
            for (const k of [-5, 5, 1]) spot(c, cx + k, cy - 14 + ((k * 5) % 4), 3, 3, '#fff2b2');
        }
      } else if (t === '~') {
        marsh(c, x, y, 80, 80, n);
      } else if (t !== 'H') {
        c.fillStyle = (r + col) % 2 ? '#f1d599df' : '#ffe5b1dc';
        c.fillRect(x, y, 80, 80);
        c.strokeStyle = '#a57b4888';
        c.lineWidth = 2;
        c.strokeRect(x + 1, y + 1, 78, 78);
        for (let k = 0; k < 10; k++)
          spot(
            c,
            x + 7 + ((n + k * 29) % 66),
            y + 9 + ((n * 7 + k * 19) % 62),
            1.7 + (k % 2),
            1.7,
            k % 2 ? '#ffefc2b3' : '#a86b3936',
          );
      }
    }
  for (const path of map.paths) {
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    for (const [i, [col, row]] of path.entries()) {
      if (i === 0) c.moveTo(col * 80 + 40, row * 80 + 40);
      else c.lineTo(col * 80 + 40, row * 80 + 40);
    }
    c.lineWidth = 19;
    c.strokeStyle = '#b47c3835';
    c.stroke();
    c.setLineDash([2, 12]);
    c.lineWidth = 4;
    c.strokeStyle = '#89552c79';
    c.stroke();
    c.restore();
  }
  for (const [r, line] of map.grid.entries())
    for (const [col, t] of [...line].entries()) {
      if (t === 'H') lookout(c, col * 80, r * 80);
      if (t === 'R' || t === 'B') gate(c, col * 80 + 40, r * 80 + 40, t === 'B');
    }
}
function lawn(c: Ctx, map: MeadowStage, width: number, height: number) {
  const dx = width / 9,
    dy = height / map.rows;
  c.fillStyle = {
    day: '#0b694d2e',
    night: '#163f71ad',
    pool: '#11775344',
    fog: '#0a644d65',
    boss: '#a95b3e35',
  }[map.env];
  c.fillRect(0, 0, width, height);
  for (let r = 0; r < map.rows; r++) {
    const water = map.waterRows.includes(r);
    for (let col = 0; col < 9; col++) {
      const x = col * dx,
        y = r * dy;
      if (water) marsh(c, x, y, dx, dy, col + 2 * r);
      else {
        c.fillStyle = (r + col) % 2 ? '#24603832' : '#fff9b51a';
        c.fillRect(x, y, dx, dy);
      }
      c.strokeStyle = water ? '#c1f4ed80' : '#f5ffce55';
      c.lineWidth = 1.6;
      c.strokeRect(x + 1, y + 1, dx - 2, dy - 2);
      if (!water) {
        c.beginPath();
        c.moveTo(x + 3, y + dy - 2);
        c.lineTo(x + dx - 3, y + dy - 2);
        c.strokeStyle = '#414f2230';
        c.stroke();
      }
    }
  }
}
// Static terrain is drawn only when a stage changes or a new bitmap finishes loading.
export function terrainCache() {
  let key: MeadowStage | ArkMapDef | undefined, layer: HTMLCanvasElement | undefined;
  return (
    ctx: Ctx,
    map: MeadowStage | ArkMapDef,
    img: HTMLImageElement | undefined,
    w: number,
    h: number,
  ) => {
    if (!img?.naturalWidth || !img.complete) {
      ctx.fillStyle = '#669067';
      ctx.fillRect(0, 0, w, h);
      return;
    }
    if (map !== key || !layer) {
      key = map;
      layer = document.createElement('canvas');
      layer.width = w * 1.5;
      layer.height = h * 1.5;
      const c = layer.getContext('2d')!;
      c.scale(1.5, 1.5);
      c.drawImage(img, 0, 0, w, h);
      if ('grid' in map) highlands(c, map);
      else lawn(c, map, w, h);
    }
    ctx.drawImage(layer, 0, 0, w, h);
  };
}

export function perch(c: Ctx, x: number, y: number, size: number, accent: string) {
  spot(c, x + 1, y + 4, size * 0.41, size * 0.12, '#1a382c68');
  spot(c, x, y, size * 0.37, size * 0.12, '#694527');
  spot(c, x, y - 3, size * 0.37, size * 0.12, '#fff6d4');
  spot(c, x, y - 3, size * 0.33, size * 0.09, accent);
}
export function intruder(
  c: Ctx,
  img: HTMLImageElement | null,
  id: number,
  x: number,
  y: number,
  size: number,
  time: number,
  right = false,
) {
  c.save();
  const gait = id === 4 ? Math.sin(time * 5) * 0.05 : id === 7 ? 0 : Math.sin(time * 12 + x * 0.04) * 0.026;
  spot(c, x, y + size * 0.44, size * 0.41, size * 0.084, '#3c271c4a');
  c.translate(x, y + gait * size);
  if (right) c.scale(-1, 1);
  if (!img?.naturalWidth || !img.complete) {
    spot(c, 0, 0, size * 0.28, size * 0.35, '#9c422a');
  } else {
    const w = img.naturalWidth / 4,
      h = img.naturalHeight / 2;
    c.drawImage(
      img,
      (id % 4) * w + 1,
      Math.floor(id / 4) * h + 1,
      w - 2,
      h - 2,
      -size / 2,
      -size / 2,
      size,
      size,
    );
  }
  c.restore();
}
export function lifeBar(c: Ctx, x: number, y: number, width: number, fraction: number, color: string) {
  pill(c, x - width / 2 - 1, y - 1, width + 2, 7, 4, '#1b302be8');
  const amount = width * Math.min(1, Math.max(0, fraction));
  if (amount >= 1) pill(c, x - width / 2, y, amount, 5, 2.5, color);
}
export function lightCell(c: Ctx, x: number, y: number, w: number, h: number, valid: boolean) {
  if (valid) {
    pill(c, x + 3, y + 3, w - 6, h - 6, 9, '#24ec983f');
    c.lineWidth = 4;
    c.strokeStyle = '#0d795b';
    c.stroke();
    c.lineWidth = 1.4;
    c.strokeStyle = '#dbffca';
    c.stroke();
  } else {
    c.fillStyle = '#142c375c';
    c.fillRect(x, y, w, h);
  }
}
