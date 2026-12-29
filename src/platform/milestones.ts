import { loadJson, saveJson, isPlainObject } from './save';
export const featKey = 'yuqu.feats.1';
export const feats = ['guardian', 'clean', 'lake', 'penguin', 'assembly', 'ultimate', 'expedition'] as const;
export type Feat = (typeof feats)[number];
export function validFeats(v: unknown): v is Partial<Record<Feat, boolean>> {
  return (
    isPlainObject(v) &&
    Object.entries(v).every(([k, val]) => feats.includes(k as Feat) && typeof val === 'boolean')
  );
}
export const readFeats = () => loadJson<Partial<Record<Feat, boolean>>>(featKey, {}, validFeats);
export function feat(key: Feat) {
  const f = readFeats();
  if (!f[key]) saveJson(featKey, { ...f, [key]: true });
}
