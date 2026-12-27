import { chooseXiangqiAiMoveWithInfo, type XiangqiAiOptions } from './ai';
import type { XqBoard, XqSide } from './types';

interface WorkerRequest {
  reqId: number;
  board: XqBoard;
  difficulty: 'easy' | 'medium' | 'hard';
  side: XqSide;
  options: XiangqiAiOptions;
}

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { reqId, board, difficulty, side, options } = e.data;
  const result = chooseXiangqiAiMoveWithInfo({ board, difficulty }, side, options);
  self.postMessage({ reqId, result });
};
