import type { CSSProperties } from 'react';

export function birdStyle(id: number): CSSProperties {
  return {
    backgroundImage: 'url("./art/birds-' + Math.floor(id / 6) + '.webp")',
    backgroundPosition: (id % 3) * 50 + '% ' + (Math.floor(id / 3) % 2) * 100 + '%',
    backgroundSize: '300% 200%',
    backgroundRepeat: 'no-repeat',
  };
}

export function BirdIcon({ id }: { id: number }) {
  return (
    <i
      aria-hidden
      className="bird-icon"
      style={{ display: 'block', flex: 'none', aspectRatio: '1', ...birdStyle(id) }}
    />
  );
}
