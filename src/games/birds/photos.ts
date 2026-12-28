import { readPhotos } from '../watch/engine';

let cache: { stamp: string; ids: Set<number> } | null = null;

/** Birds with a saved 林间快门 photo. Cached against the album JSON payload. */
export function photographedBirds(): Set<number> {
  let stamp = '';
  try {
    stamp = localStorage.getItem('yuqu.photos.v1') ?? '';
  } catch {
    stamp = '';
  }
  if (cache && cache.stamp === stamp) return cache.ids;
  const ids = new Set(readPhotos().map((p) => p.bird));
  cache = { stamp, ids };
  return ids;
}

export function invalidatePhotoCache() {
  cache = null;
}
