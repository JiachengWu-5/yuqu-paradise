import { advise } from './adviser';
self.onmessage = (event: MessageEvent<{ fen: string; level: number }>) => {
  self.postMessage(advise(event.data.fen, event.data.level));
};
