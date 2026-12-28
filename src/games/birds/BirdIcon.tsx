import type { CSSProperties } from 'react';
import { photographedBirds } from './photos';

export function birdStyle(id: number): CSSProperties {
  return {
    backgroundImage: 'url("./art/birds-' + Math.floor(id / 6) + '.webp")',
    backgroundPosition: (id % 3) * 50 + '% ' + (Math.floor(id / 3) % 2) * 100 + '%',
    backgroundSize: '300% 200%',
    backgroundRepeat: 'no-repeat',
  };
}

export function BirdIcon({ id, photoBadge = true }: { id: number; photoBadge?: boolean }) {
  const shot = photoBadge && photographedBirds().has(id);
  return (
    <i
      aria-hidden
      className="bird-icon"
      data-shot={shot || undefined}
      style={{ display: 'block', flex: 'none', aspectRatio: '1', ...birdStyle(id) }}
    />
  );
}
