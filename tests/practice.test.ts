import { describe, expect, it } from 'vitest';
import { findKingPos } from '../src/games/xiangqi/engine/board';
import { generateLegalMoves, isInCheck } from '../src/games/xiangqi/engine/rules';
import { findWaitingTiles } from '../src/games/mahjong/engine/hu';
import { fromFen, code, played, longest, type Proof, type Ancient } from '../src/games/practice/mates';
import { begin, step, makeEndgame, cards } from '../src/games/practice/finish';
import { totals, validStudy } from '../src/games/practice/progress';
import source from '../src/games/practice/ancient.json';
import deals from '../src/games/practice/deals.json';
import listens from '../src/games/practice/listens.json';

it('ships 65 distinct playable stages', () => {
  expect(new Set(deals.map((p) => p.hands.join('/'))).size).toBe(totals.doudizhu);
  expect(new Set(source.map((p) => p.fen)).size).toBe(totals.xiangqi);
  expect(new Set(listens.map((p) => p.kinds.join(','))).size).toBe(totals.mahjong);
  const book = { doudizhu: deals.map(() => 3), xiangqi: source.map(() => 1), mahjong: listens.map(() => 0) };
  expect(validStudy(book)).toBe(true);
  book.doudizhu[0] = -1;
  expect(validStudy(book)).toBe(false);
});
describe('古谱每一分支都能连将杀', () => {
  function verify(b: ReturnType<typeof fromFen>, tree: Proof, n: number) {
    expect(findKingPos(b, 'black')).toBeTruthy();
    expect(findKingPos(b, 'red')).toBeTruthy();
    expect(isInCheck(b, 'black')).toBe(false);
    expect(n).toBeGreaterThan(0);
    expect(Object.keys(tree).length).toBeGreaterThan(0);
    const legal = generateLegalMoves(b, 'red');
    for (const [red, answers] of Object.entries(tree)) {
      const move = legal.find((m) => code(m) === red);
      expect(move).toBeTruthy();
      const after = played(b, move!);
      expect(isInCheck(after, 'black')).toBe(true);
      const defences = generateLegalMoves(after, 'black');
      expect(defences.map(code).sort()).toEqual(Object.keys(answers).sort());
      for (const reply of defences) verify(played(after, reply), answers[code(reply)], n - 1);
    }
  }
  for (const p of source as unknown as Ancient[])
    it(p.name, () => {
      expect(longest(p.proof)).toBe(p.n);
      verify(fromFen(p.fen), p.proof, p.n);
    });
});
describe('智斗鸟贼明牌残局', () => {
  for (const d of deals)
    it(d.name, () => {
      const all = cards(d.hands.join(''));
      expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
      const s = begin(d),
        solver = makeEndgame();
      expect(solver.wins({ ...s, left: s.left - 1 })).toBe(false);
      const starts = solver.winning(s);
      expect(starts.length).toBeGreaterThan(0);
      expect(starts.length).toBeLessThan(solver.moves(s).length);
      for (const first of starts) {
        let b = step(s, first),
          count = 0;
        while (b.left && b.hands.every(Boolean)) {
          const m = b.turn ? solver.reply(b) : solver.winning(b)[0];
          expect(m).toBeTruthy();
          b = step(b, m);
          expect(++count).toBeLessThan(40);
        }
        expect(b.hands[0]).toBe('');
      }
    });
});
describe('听牌答案精确覆盖正式牌桌的和牌种类', () => {
  for (const p of listens)
    it(p.name, () => {
      expect(p.kinds).toHaveLength(13);
      for (const k of p.kinds) {
        expect(k >= 0 && k < 34).toBe(true);
        expect(p.kinds.filter((t) => t === k).length).toBeLessThanOrEqual(4);
      }
      const actual = findWaitingTiles(
        p.kinds.map((kind, i) => ({ kind, id: String(i) })),
        [],
      );
      expect(p.wait.length).toBeGreaterThan(0);
      expect(p.wait).toEqual(actual.map((w) => w.kind));
    });
});
