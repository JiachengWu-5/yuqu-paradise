import {
  Bird,
  Binoculars,
  ChevronsUp,
  Crosshair,
  Feather,
  Flower2,
  Gem,
  HeartPulse,
  House,
  Megaphone,
  Radar,
  ShieldOff,
  ShieldPlus,
  Snowflake,
  Sparkles,
  Split,
  Sprout,
  Sun,
  Telescope,
  Tornado,
  Trees,
  UsersRound,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { BirdIcon } from '../birds/BirdIcon';
import type { Perk } from './gear';

type Crest = [LucideIcon, 'moss' | 'lake' | 'sun' | 'berry' | 'indigo'] | number;
const marks: Record<Perk, Crest> = {
  far: [Binoculars, 'lake'],
  scope: [Telescope, 'indigo'],
  close: [House, 'sun'],
  wingbeat: [Wind, 'lake'],
  feathers: [Feather, 'indigo'],
  falcon: [Tornado, 'berry'],
  keeper: [Sprout, 'moss'],
  spring: [Flower2, 'berry'],
  flock: [Bird, 'sun'],
  winter: 0,
  hymn: 1,
  mimic: 2,
  split: [Split, 'moss'],
  arc: [Zap, 'indigo'],
  ice: [Snowflake, 'lake'],
  splinter: [Gem, 'lake'],
  boom: [Sun, 'sun'],
  pierce: [Trees, 'moss'],
  crit: [Crosshair, 'berry'],
  nova: [Sparkles, 'sun'],
  elite: [ShieldOff, 'berry'],
  charge: [Megaphone, 'sun'],
  rescue: [UsersRound, 'lake'],
  barrier: [ShieldPlus, 'moss'],
  veteran: [ChevronsUp, 'berry'],
  pulse: [Radar, 'indigo'],
  revive: [HeartPulse, 'moss'],
};

export function PerkMark({ id }: { id: Perk }) {
  const art = marks[id];
  if (typeof art === 'number') return <BirdIcon id={art} />;
  const [Icon, tint] = art;
  return (
    <span className="sq-medal" data-hue={tint} aria-hidden>
      <Icon strokeWidth={2.15} />
    </span>
  );
}
export function PerkDescription({ text }: { text: string }) {
  const end = text.indexOf('。');
  const main = end < 0 ? text : text.slice(0, end);
  if (!main.includes('→')) return <p>{text}</p>;
  return (
    <p>
      <mark>{main}</mark>
      {end < 0 ? '' : text.slice(end)}
    </p>
  );
}
