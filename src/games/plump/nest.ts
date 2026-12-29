import {
  PLUMP_H as H,
  PLUMP_W as W,
  DANGER_Y,
  DROP_Y,
  PLUMP_TIERS as tiers,
  GRACE_SECONDS,
  type PlumpState,
  type PlumpMode,
  type PlumpBall,
} from './physics';

export const plumage = './art/plump-birds.webp';
type Paint = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
function oval(c: Paint, x: number, y: number, w: number, h: number, color: string, spin = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, spin, 0, tau);
  c.fill();
}
function sparkle(c: Paint, x: number, y: number, size: number, color: string) {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, -size);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(0, 0, size * 0.84, 0);
    c.rotate(Math.PI / 2);
  }
  c.fill();
  c.restore();
}
function scenery(mode: PlumpMode) {
  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const c = canvas.getContext('2d')!;
  c.scale(2, 2);
  const pond = mode === 'lotus',
    autumn = mode === 'frenzy';
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, autumn ? '#ffce90' : pond ? '#a5e2e7' : '#acdfdc');
  sky.addColorStop(0.48, autumn ? '#ffecb6' : '#fff6d4');
  sky.addColorStop(0.8, autumn ? '#ffe4a6' : '#ede7af');
  sky.addColorStop(1, pond ? '#64c1c8' : autumn ? '#e3965c' : '#aacc89');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  const sun = c.createRadialGradient(263, 135, 0, 263, 135, 147);
  sun.addColorStop(0, '#fffdded4');
  sun.addColorStop(1, '#fff7d900');
  c.fillStyle = sun;
  c.fillRect(0, 0, W, 330);
  oval(c, 263, 135, 34, 34, '#fffef5a6');
  // A soft skyline leaves the vertical flight lane clear.
  for (const [x, y, scale] of [
    [-6, 175, 1],
    [292, 204, 0.9],
    [45, 254, 0.61],
    [190, 104, 0.48],
  ]) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.globalAlpha = 0.44;
    c.fillStyle = '#fffef1';
    c.beginPath();
    c.moveTo(-55, 0);
    c.bezierCurveTo(-45, -10, -25, -10, -21, -9);
    c.bezierCurveTo(-16, -42, 28, -48, 41, -15);
    c.bezierCurveTo(55, -19, 69, -7, 71, -6);
    c.quadraticCurveTo(104, -3, 107, 0);
    c.lineTo(-55, 0);
    c.fill();
    c.restore();
  }
  for (let j = 0; j < 3; j++) {
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x < W + 5; x += 4) {
      const y = 319 + j * 49 + Math.cos(x / 56 + j * 3.6) * 25 + Math.sin(x / 22 + j * 1.7) * 6;
      c.lineTo(x, y);
    }
    c.lineTo(W, H);
    c.closePath();
    c.fillStyle = (
      autumn ? ['#e9ae6040', '#d57b4630', '#c7533738'] : ['#87b39833', '#69a38235', '#5998764a']
    )[j];
    c.fill();
  }
  // Painted grass and a woven lower edge behind the pile.
  if (!pond) {
    for (let i = 0; i < 130; i++) {
      const x = ((i * 59) % 376) - 8,
        y = 478 + ((i * 37) % 58);
      oval(
        c,
        x,
        y,
        3 + (i % 5),
        18 + (i % 21),
        (autumn ? ['#d1694357', '#e1924d72', '#f4c65fa8'] : ['#679655a8', '#9fb55790', '#cdd675c9'])[i % 3],
        Math.sin(i * 5) * 0.72,
      );
    }
    for (let i = 0; i < 96; i++) {
      const x = ((i * 63) % 432) - 34,
        y = H - (i % 21);
      c.strokeStyle = ['#ae6b36', '#edb955', '#ca8d52', '#ffdc7b', '#ce8a43'][i % 5];
      c.lineWidth = 3 + (i % 3);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 28, y + 8, x + 80, y - 6 + (i % 4) * 3);
      c.stroke();
    }
  } else {
    c.fillStyle = '#45b1c099';
    c.fillRect(0, 365, W, H - 365);
    for (let i = 0; i < 24; i++)
      oval(c, (i * 71) % W, 371 + ((i * 19) % 148), 13 + (i % 9), 1.2, '#b5f8e598');
  }
  for (let k = 0; k < 2; k++) {
    c.save();
    if (k) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    for (let i = 0; i < 11; i++) {
      const x = 58 - i * 7,
        y = i * i * 0.74 - 9 + (k ? 6 : 0);
      oval(
        c,
        x,
        y,
        6 + (i % 3),
        14 + (i % 7),
        (autumn ? ['#da743d', '#eba943', '#cc8254'] : ['#4c956c', '#82ac53', '#789e46'])[i % 3],
        -0.8 + i * 0.09,
      );
      oval(c, x + 2, y, 1.7, 9, '#f4e89755', -0.8 + i * 0.09);
    }
    c.restore();
  }
  for (let i = 0; i < 51; i++) oval(c, (i * 109) % W, (i * 113) % H, 1 + (i % 3), 1 + (i % 3), '#fffdec75');
  return canvas;
}

export function landing(s: PlumpState) {
  const radius = tiers[s.currentLevel - 1].radius;
  let y = H - radius,
    target: PlumpBall | undefined;
  for (const b of s.balls) {
    if (b.merging) continue;
    const dx = b.x - s.dropX,
      sum = tiers[b.level - 1].radius + radius;
    if (Math.abs(dx) >= sum) continue;
    const contact = b.y - Math.sqrt(sum * sum - dx * dx);
    if (contact < y) {
      target = b;
      y = contact;
    }
  }
  return { y: Math.max(DROP_Y, y), match: target?.level === s.currentLevel ? target : undefined };
}

export function nestRenderer() {
  const image = new Image();
  image.src = plumage;
  let mode: PlumpMode | undefined, sky: HTMLCanvasElement;
  const sprite = (c: Paint, level: number, r: number) => {
    if (image.complete && image.naturalWidth) {
      const i = level - 1,
        w = image.naturalWidth / 4,
        h = image.naturalHeight / 3;
      c.drawImage(image, (i % 4) * w, Math.floor(i / 4) * h, w, h, -r, -r, 2 * r, 2 * r);
    } else {
      const t = tiers[level - 1];
      oval(c, 0, 0, r, r, t.rim);
      oval(c, 0, r * 0.13, r * 0.78, r * 0.75, t.fill);
      for (const k of [-1, 1]) oval(c, k * r * 0.35, -r * 0.16, r * 0.09, r * 0.12, '#252026');
      oval(c, 0, r * 0.06, r * 0.13, r * 0.09, '#ef951a');
    }
  };
  function bird(c: Paint, t: number, x: number, y: number, level: number, shiny: boolean, ball?: PlumpBall) {
    const r = tiers[level - 1].radius;
    c.save();
    c.translate(x, y);
    if (shiny) {
      const shine = c.createRadialGradient(0, 0, r * 0.75, 0, 0, r * 1.42);
      shine.addColorStop(0, '#fff26fff');
      shine.addColorStop(0.42, '#ffbc19ed');
      shine.addColorStop(1, '#ffb51900');
      c.fillStyle = shine;
      c.fillRect(-r * 1.45, -r * 1.45, r * 2.9, r * 2.9);
    }
    if (ball) {
      const squash = ball.squash,
        scale = ball.scale;
      oval(c, 0, 0.71 * r, 0.79 * r, 0.33 * r, '#42271435');
      c.rotate(Math.sin(ball.angle) * 0.48 + Math.min(0.25, Math.max(-0.25, ball.vx * 0.0013)));
      c.scale((1 + squash) * scale, (1 - squash) * scale);
      if (ball.age < 0.46 && ball.vy > 140) {
        const dy = Math.min(1, ball.vy / 680);
        for (const k of [-1, 1]) {
          oval(c, k * 0.72 * r, -r * 1.1, 1.8, dy * 15, '#fffdebcb');
          oval(c, k * 0.45 * r, -r * 1.4, 1.1, dy * 6, '#fffdf093');
        }
      }
    } else {
      c.translate(0, 1.9 * Math.sin(t * 3.8));
      c.rotate(0.055 * Math.sin(t * 2.5));
    }
    sprite(c, level, r * 1.05);
    if (shiny)
      for (let i = 0; i < 3; i++) {
        const a = t * 1.6 + (tau * i) / 3;
        sparkle(c, r * Math.sin(a), r * Math.cos(a), 5 + Math.sin(a * 4) * 2, '#fffad5');
      }
    c.restore();
  }
  return (c: Paint, s: PlumpState, t: number, dragging: boolean) => {
    if (mode !== s.mode) {
      mode = s.mode;
      sky = scenery(mode);
    }
    c.save();
    c.drawImage(sky, 0, 0, W, H);
    if (mode === 'lotus') {
      c.beginPath();
      for (let x = 0; x <= W; x += 4) c.lineTo(x, 365 + Math.sin(t * 2 + x * 0.072) * 2);
      c.strokeStyle = '#fbffffc2';
      c.lineWidth = 3;
      c.stroke();
    }
    const danger = s.dangerTimer > 0;
    c.save();
    if (danger) {
      c.fillStyle = 'rgba(235,70,37,' + (0.21 + Math.cos(12 * t) * 0.08) + ')';
      c.fillRect(0, 0, W, DANGER_Y);
    }
    c.setLineDash([6, 7]);
    c.strokeStyle = danger ? '#d63635' : '#3d7a6f70';
    c.lineWidth = danger ? 3 : 1.8;
    c.beginPath();
    c.moveTo(0, DANGER_Y);
    c.lineTo(W, DANGER_Y);
    c.stroke();
    c.restore();
    const { y, match } = landing(s),
      x = s.dropX,
      r = tiers[s.currentLevel - 1].radius;
    const ready = !s.gameOver && s.dropCooldown <= 0 && !s.releaseMode;
    if (ready && y > DROP_Y + r) {
      const glow = c.createLinearGradient(0, DROP_Y, 0, y);
      glow.addColorStop(0, match ? '#ffea6eb3' : '#fffceb71');
      glow.addColorStop(1, match ? '#ffd8565c' : '#fffff009');
      c.fillStyle = glow;
      c.fillRect(x - r, DROP_Y, 2 * r, y - DROP_Y);
      c.save();
      c.lineCap = 'round';
      c.setLineDash([2, 11]);
      c.lineDashOffset = -t * 29;
      c.strokeStyle = match ? '#b96b15' : '#285d5999';
      c.lineWidth = dragging ? 3.8 : 2.7;
      c.beginPath();
      c.moveTo(x, DROP_Y + r);
      c.lineTo(x, Math.max(DROP_Y + r, y - r));
      c.stroke();
      c.restore();
      if (y > DROP_Y + 2 * r) {
        c.save();
        c.translate(x, y);
        c.globalAlpha = dragging ? 0.45 : 0.26;
        sprite(c, s.currentLevel, r);
        c.globalAlpha = 1;
        c.beginPath();
        c.moveTo(-r * 0.76, r * 0.53);
        c.quadraticCurveTo(0, r * 1.26, r * 0.76, r * 0.53);
        c.strokeStyle = match ? '#ea7b20' : '#286d64c9';
        c.lineWidth = 3;
        c.lineCap = 'round';
        c.stroke();
        c.restore();
      }
    }
    for (const b of s.balls) {
      const size = tiers[b.level - 1].radius;
      const merge = ready && b === match;
      if (merge || (s.releaseMode && b.level <= 4)) {
        const light = c.createRadialGradient(b.x, b.y, size * 0.7, b.x, b.y, size * 1.45);
        light.addColorStop(0, merge ? '#ffeb68' : '#23faba');
        light.addColorStop(1, '#ffffff00');
        c.fillStyle = light;
        c.fillRect(b.x - size * 1.5, b.y - size * 1.5, size * 3, size * 3);
      }
      bird(c, t, b.x, b.y, b.level, b.shiny, b);
      if (merge) {
        for (const k of [-1, 1])
          sparkle(c, b.x + k * size * 0.88, b.y - size * 0.68, 6 + 2 * Math.sin(6 * t + k), '#fffcc1');
      } else if (s.releaseMode && b.level <= 4) {
        c.strokeStyle = '#00745b';
        c.lineWidth = 2.5;
        c.setLineDash([6, 4]);
        c.beginPath();
        c.arc(b.x, b.y, size + 3, 0, tau);
        c.stroke();
        c.setLineDash([]);
      }
    }
    if (ready) bird(c, t, x, DROP_Y, s.currentLevel, s.currentShiny);
    if (danger) {
      const dx = x < W / 2 ? W - 42 : 42;
      c.fillStyle = '#aa3224';
      c.beginPath();
      c.roundRect(dx - 36, DANGER_Y - 36, 72, 30, 15);
      c.fill();
      c.font = 'bold 19px sans-serif';
      c.textAlign = 'center';
      c.fillStyle = '#fff2ca';
      c.fillText(Math.max(0, GRACE_SECONDS - s.dangerTimer).toFixed(1) + ' 秒', dx, DANGER_Y - 14);
    }
    for (const [i, p] of s.particles.entries()) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.globalAlpha = Math.min(1, (1 - p.life / p.maxLife) * 1.6);
      if (i % 3 === 0) sparkle(c, 0, 0, p.size * 1.8, '#fff5a4');
      else {
        oval(c, 0, 0, p.size * 1.65, p.size * 0.63, p.color);
        c.strokeStyle = '#fffcda';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-p.size * 2, 0);
        c.lineTo(p.size * 1.13, 0);
        c.stroke();
      }
      c.restore();
    }
    c.textAlign = 'center';
    for (const f of s.floats) {
      const phase = f.life / f.maxLife;
      const spread = Math.min(1, phase * 2);
      if (phase < 0.5) {
        c.globalAlpha = 1 - spread;
        c.strokeStyle = f.big ? '#ffc83b' : '#fffedf';
        c.lineWidth = 5 * (1 - spread) + 1;
        c.beginPath();
        c.arc(f.x, f.y + 16, 16 + (f.big ? 92 : 60) * Math.sqrt(spread), 0, tau);
        c.stroke();
      }
      c.font = '900 ' + (f.big ? 30 : 23) + 'px sans-serif';
      const half = c.measureText(f.text).width * 0.5 + 4,
        tx = Math.max(half, Math.min(W - half, f.x)),
        ty = Math.max(29, f.y - 15);
      c.globalAlpha = Math.min(1, 2.4 * (1 - phase));
      c.lineJoin = 'round';
      c.lineWidth = 5;
      c.strokeStyle = '#523427';
      c.strokeText(f.text, tx, ty);
      c.fillStyle = f.color;
      c.fillText(f.text, tx, ty);
    }
    c.restore();
  };
}
