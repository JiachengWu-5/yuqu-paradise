import { saveJson } from '../../platform/save';
import type { AppSettings } from '../../platform/types';
import { clamp } from '../arcade/core';
import { habitats, findHabitat, speciesNames } from '../birds/species';
import { invalidatePhotoCache } from '../birds/photos';

type Difficulty = AppSettings['difficulty'];
export const height = 600;
export const settings = {
  easy: { label: '新手', film: 12, goal: 3, pan: 0.64, hold: 0.38 },
  medium: { label: '进阶', film: 10, goal: 4, pan: 1, hold: 0.48 },
  hard: { label: '大师', film: 8, goal: 5, pan: 1.4, hold: 0.52 },
};
export type Point = { x: number; y: number };
export type Subject = Point & {
  id: number;
  size: number;
  left: boolean;
  flight: boolean;
  special: boolean;
  slot: number;
};
export type Frame = {
  width: number;
  spot: number;
  ids: number[];
  light: number;
  driftX: number;
  driftY: number;
  flightTime: number;
  flyer: number;
  shinySlot?: number;
};
export interface Photo {
  frame: Frame;
  aim: Point;
  bird: number;
  slot: number;
  focus: number;
  alignment: number;
  stars: number;
  points: number;
  moment: '鸣唱' | '展翅' | '停驻';
  date: number;
  poseGrade?: 1 | 2 | 3;
  shiny?: boolean;
}

export function poseGradeOf(moment: Photo['moment']): 1 | 2 | 3 {
  return moment === '鸣唱' ? 3 : moment === '展翅' ? 2 : 1;
}
export type Collection = Photo[];
export type Plan = {
  spot: number;
  difficulty: Difficulty;
  targets: number[];
  groups: number[][];
  flyers: number[];
  shinySlots?: number[];
};
export type Tour = {
  plan: Plan;
  index: number;
  film: number;
  score: number;
  streak: number;
  excellent: number;
  shots: number;
};
const shuffle = <T>(array: T[], random: () => number) => {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};
export function startTour(bird: number, difficulty: Difficulty, random = Math.random): Tour {
  const spot = findHabitat(bird);
  const site = habitats[spot];
  const { goal, film } = settings[difficulty];
  const others = shuffle(
    site.birds.filter((id) => id !== bird),
    random,
  );
  const targets = [bird, ...others.slice(0, goal - 1)];
  const rest = others.slice(goal - 1);
  const groups = targets.map((target, i) =>
    shuffle([target, rest[(2 * i) % rest.length], rest[(2 * i + 1) % rest.length]], random),
  );
  const flyers = groups.map(group=>{
    const candidates=site.birds.filter(n=>!group.includes(n));
    return candidates[Math.floor(random()*candidates.length)];
  });
  const shinySlots = targets.map(() => (random() < 0.08 ? Math.floor(random() * 4) : -1));
  return {
    plan: { spot, difficulty, targets, groups, flyers, shinySlots },
    index: 0,
    film,
    score: 0,
    streak: 0,
    excellent: 0,
    shots: 0,
  };
}
export function ended(t: Tour) {
  return !t.film || t.index === t.plan.targets.length;
}
export function successful(t: Tour) {
  return t.index === t.plan.targets.length;
}
export function reward(t: Tour) {
  return Math.floor(t.score / 32) + (successful(t) ? 120 + 12 * t.film : 0);
}
export function frameAt(t: Tour, width: number, time: number, calm = false): Frame {
  const { index: i, plan: p } = t;
  const angle = time * settings[p.difficulty].pan * (calm ? 0.57 : 1);
  const shinySlot = p.shinySlots?.[i];
  const frame: Frame = {
    width,
    spot: p.spot,
    ids: p.groups[i],
    flyer: p.flyers[i],
    // One natural behaviour at a time. Each perched subject has a turn.
    light: (Math.floor(angle / 1.34) + 1) % 4,
    driftX: Math.sin(angle * 1.18 + i * 1.52) * 0.058 + Math.sin(angle * 0.39) * 0.016,
    driftY: Math.sin(angle * 0.95) * 11,
    flightTime: (angle * 0.18 + 0.096) % 1,
  };
  if (shinySlot !== undefined && shinySlot >= 0) frame.shinySlot = shinySlot;
  return frame;
}
export function subjects(frame: Frame): Subject[] {
  const { width: w, ids, driftX: dx, driftY: dy, light, flightTime: t, flyer } = frame;
  const out: Subject[] = ids.map((id, i) => {
    const size = Math.min(w * 0.206, 222) * (i === 1 ? 1.12 : 0.91);
    const slotY = [239, 399, 286][i] + (((id * 13) % 49) - 24);
    return {
      id,
      x: w * ([0.196, 0.502, 0.806][i] + dx),
      y: slotY + dy,
      size,
      left: i === 2 || (i === 1 && id % 2 === 0),
      flight: false,
      special: i === light,
      slot: i,
    };
  });
  const reverse = flyer%2===1;
  const x = (reverse ? 1 - t : t) * (w + 320) - 160;
  const size = Math.min(w * 0.157, 164);
  const y = 116 + Math.sin(t * 12.56) * 29 + (flyer === 0 ? 12 : 0);
  out.push({ id: flyer, x, y, size, left: reverse, flight: true, special: true, slot: 3 });
  return out;
}

export function aimAt(f: Frame, aim: Point) {
  let subject: Subject | undefined,
    offset = Infinity;
  for (const bird of subjects(f)) {
    if (bird.x < bird.size * 0.44 || bird.x > f.width - bird.size * 0.44) continue;
    const distance = Math.hypot(bird.x - aim.x, bird.y - aim.y) / bird.size;
    if (distance < offset && distance < 0.6) {
      subject = bird;
      offset = distance;
    }
  }
  return { subject, alignment: subject ? clamp(1 - offset / 0.6, 0, 1) : 0 };
}

// The physical shutter uses the same projection and tolerance as the reticle.
export function capture(f: Frame, aim: Point, focus: number, date = Date.now(), random = Math.random): Photo | null {
  const { subject, alignment } = aimAt(f, aim);
  if (!subject) return null;
  const sharp = clamp(focus, 0, 1);
  const moment = subject.flight ? '展翅' : subject.special ? '鸣唱' : '停驻';
  const poseGrade = poseGradeOf(moment);
  const shiny = f.shinySlot === subject.slot || random() < 0.01;
  const merit = alignment * 0.46 + sharp * 0.31 + (subject.flight ? 0.32 : subject.special ? 0.23 : 0);
  const stars = merit >= 0.83 ? 5 : merit >= 0.66 ? 4 : merit >= 0.43 ? 3 : merit >= 0.22 ? 2 : 1;
  return {
    bird: subject.id,
    slot: subject.slot,
    aim,
    frame: f,
    focus: sharp,
    alignment,
    stars,
    points: Math.round(
      75 +
        alignment * 240 +
        sharp * 200 +
        (subject.flight ? 275 : subject.special ? 190 : 0) +
        (poseGrade - 1) * 40 +
        (shiny ? 80 : 0),
    ),
    moment,
    date,
    poseGrade,
    shiny,
  };
}
export function commit(t: Tour, photo: Photo | null): Tour {
  if (ended(t)) return t;
  const hit = photo?.bird === t.plan.targets[t.index];
  const streak = hit ? t.streak + 1 : 0;
  const points = photo ? photo.points + (hit ? 200 + Math.min(4, t.streak) * 60 : 0) : 0;
  return {
    ...t,
    index: t.index + Number(hit),
    streak,
    shots: t.shots + 1,
    film: t.film - 1,
    score: t.score + points,
    excellent: t.excellent + Number(photo?.stars === 5),
  };
}

const key = 'yuqu.photos.v1';
const valid = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max;
export function isPhoto(p: Photo) {
  const f = p?.frame;
  return (
    !!f &&
    valid(f.spot, 0, habitats.length - 1) &&
    valid(f.flyer, 0, speciesNames.length-1) &&
    Array.isArray(f.ids) &&
    f.ids.length === 3 &&
    f.ids.every((id) => habitats[f.spot].birds.includes(id)) &&
    new Set(f.ids).size === 3 &&
    valid(f.width, 720, 2100) &&
    Number.isFinite(f.driftX) &&
    Math.abs(f.driftX) <= 0.08 &&
    Number.isFinite(f.driftY) &&
    Math.abs(f.driftY) <= 12 &&
    Number.isFinite(f.flightTime) &&
    f.flightTime >= 0 &&
    f.flightTime <= 1 &&
    valid(f.light, 0, 3) &&
    (f.shinySlot === undefined || valid(f.shinySlot, 0, 3)) &&
    valid(p.slot, 0, 3) &&
    valid(p.bird, 0, speciesNames.length - 1) &&
    subjects(f)[p.slot].id === p.bird &&
    !!p.aim &&
    Number.isFinite(p.aim.x) &&
    Number.isFinite(p.aim.y) &&
    p.aim.x >= 0 &&
    p.aim.x <= f.width &&
    p.aim.y >= 0 &&
    p.aim.y <= height &&
    Number.isFinite(p.focus) &&
    p.focus >= 0 &&
    p.focus <= 1 &&
    Number.isFinite(p.alignment) &&
    p.alignment >= 0 &&
    p.alignment <= 1 &&
    valid(p.stars, 1, 5) &&
    valid(p.points, 0, 1100) &&
    ['展翅', '鸣唱', '停驻'].includes(p.moment) &&
    valid(p.date, 0, 9e15) &&
    (p.poseGrade === undefined || p.poseGrade === 1 || p.poseGrade === 2 || p.poseGrade === 3) &&
    (p.shiny === undefined || typeof p.shiny === 'boolean')
  );
}
export function readPhotos(): Collection {
  try {
    const rows = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(rows)) return [];
    // Keep the newest best shot first if importing a journal with duplicates.
    const photos = rows.filter(isPhoto) as Photo[];
    return photos
      .reverse()
      .reduce(collect, [] as Collection)
      .sort((a, b) => b.date - a.date);
  } catch {
    return [];
  }
}
// A photo is a small scene description, so the album never stores megabytes
// of base64 and any best shot can be re-rendered at export resolution.
export function collect(photos: Collection, p: Photo): Collection {
  const old = photos.find((item) => item.bird === p.bird);
  if (old) {
    if (p.shiny && !old.shiny) return [p, ...photos.filter((item) => item.bird !== p.bird)];
    if (old.shiny && !p.shiny && p.points < old.points + 120) return photos;
    if (old.points >= p.points) return photos;
  }
  return [p, ...photos.filter((item) => item.bird !== p.bird)];
}
export function storePhotos(photos: Collection) {
  try {
    if (!saveJson(key, photos)) return false;
    invalidatePhotoCache();
    return true;
  } catch {
    return false;
  }
}
