import { isPlainObject, loadJson, saveJson } from '../../platform/save';
export const studyIds = ['doudizhu', 'xiangqi', 'mahjong'] as const;
export type Study = (typeof studyIds)[number];
export const totals = { doudizhu: 20, xiangqi: 30, mahjong: 15 };
export const studyKey = 'yuqu.study.1';
export type Notebook = Record<Study, number[]>;
export function validStudy(v: unknown): v is Notebook {
  return (
    isPlainObject(v) &&
    studyIds.every((k) => {
      const grades = v[k];
      return (
        Array.isArray(grades) &&
        grades.length === totals[k] &&
        grades.every((n) => Number.isInteger(n) && n >= 0 && n <= 3)
      );
    })
  );
}
export function readStudy() {
  return loadJson<Notebook>(
    studyKey,
    { doudizhu: Array(20).fill(0), xiangqi: Array(30).fill(0), mahjong: Array(15).fill(0) },
    validStudy,
  );
}
export function markStudy(game: Study, index: number, stars: number) {
  const book = readStudy();
  if (index >= 0 && index < totals[game] && Number.isInteger(stars) && stars > 0 && stars <= 3) {
    book[game][index] = Math.max(stars, book[game][index]);
    saveJson(studyKey, book);
  }
  return book;
}
