import type { XqBoard, XqPiece, XqPieceType, XqPos, XqSide } from './types';

export const XQ_ROWS = 10;
export const XQ_COLS = 9;

const RED_LABELS: Record<XqPieceType, string> = {
  king: '帅',
  advisor: '仕',
  elephant: '相',
  horse: '马',
  chariot: '车',
  cannon: '炮',
  soldier: '兵',
};

const BLACK_LABELS: Record<XqPieceType, string> = {
  king: '将',
  advisor: '士',
  elephant: '象',
  horse: '馬',
  chariot: '車',
  cannon: '砲',
  soldier: '卒',
};

const RED_NUMS = ['九', '八', '七', '六', '五', '四', '三', '二', '一'];
const BLACK_NUMS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function pieceLabel(piece: XqPiece): string {
  return piece.side === 'red' ? RED_LABELS[piece.type] : BLACK_LABELS[piece.type];
}

export function createEmptyBoard(): XqBoard {
  return Array.from({ length: XQ_ROWS }, () => Array<XqPiece | null>(XQ_COLS).fill(null));
}

export function cloneBoard(board: XqBoard): XqBoard {
  return board.map((row) => row.slice());
}

export function createInitialBoard(): XqBoard {
  const b = createEmptyBoard();
  const put = (r: number, c: number, side: XqSide, type: XqPieceType, idx: number) => {
    b[r][c] = { id: `${side[0]}-${type}-${idx}`, side, type };
  };

  // Black back rank (row 0)
  const back: XqPieceType[] = [
    'chariot',
    'horse',
    'elephant',
    'advisor',
    'king',
    'advisor',
    'elephant',
    'horse',
    'chariot',
  ];
  back.forEach((type, c) => {
    put(0, c, 'black', type, c);
    put(9, c, 'red', type, c);
  });

  // Cannons
  put(2, 1, 'black', 'cannon', 0);
  put(2, 7, 'black', 'cannon', 1);
  put(7, 1, 'red', 'cannon', 0);
  put(7, 7, 'red', 'cannon', 1);

  // Soldiers
  for (let i = 0; i < 5; i++) {
    put(3, i * 2, 'black', 'soldier', i);
    put(6, i * 2, 'red', 'soldier', i);
  }

  return b;
}

export function findKingPos(board: XqBoard, side: XqSide): XqPos | null {
  for (let r = 0; r < XQ_ROWS; r++) {
    for (let c = 0; c < XQ_COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.type === 'king') {
        return { r, c };
      }
    }
  }
  return null;
}

export function formatNotation(from: XqPos, to: XqPos, piece: XqPiece): string {
  const isRed = piece.side === 'red';
  const name = pieceLabel(piece);
  const colLabel = isRed ? RED_NUMS : BLACK_NUMS;
  const fromFile = colLabel[from.c];
  const toFile = colLabel[to.c];

  if (from.r === to.r) {
    return `${name}${fromFile}平${toFile}`;
  }
  const advancing = isRed ? to.r < from.r : to.r > from.r;
  const verb = advancing ? '进' : '退';
  const straightMover =
    piece.type === 'king' ||
    piece.type === 'chariot' ||
    piece.type === 'cannon' ||
    piece.type === 'soldier';
  if (straightMover) {
    const dist = Math.abs(to.r - from.r);
    const stepStr = isRed ? ['一', '二', '三', '四', '五', '六', '七', '八', '九'][dist - 1] : String(dist);
    return `${name}${fromFile}${verb}${stepStr}`;
  }
  return `${name}${fromFile}${verb}${toFile}`;
}
