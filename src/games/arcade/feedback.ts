import { soundEngine } from '../../platform/soundEngine';
import { triggerHapticPattern, type HapticPattern } from '../../platform/nativeBridge';
import type { AppSettings } from '../../platform/types';
import type { Cue } from './core';

const limits: Record<Cue, number> = {
  discovery:500,flock:500,
  bird: 100,
  gate:230,
  flap: 68,
  fire: 72,
  hit: 65,
  pop: 59,
  boom: 175,
  boost: 145,
  hurt: 170,
  cash: 95,
  slice: 56,
  bounce: 64,
  brick: 54,
  drop: 58,
  perfect: 84,
  clear: 205,
};
const haptics: Partial<Record<Cue, HapticPattern>> = {
  bird: 'combo',
  gate:'bomb',
  flap: 'tap',
  hurt: 'capture',
  pop: 'tap',
  boom: 'bomb',
  boost: 'combo',
  slice: 'tap',
  brick: 'tap',
  drop: 'card_play',
  perfect: 'combo',
  clear: 'combo',
  bounce: 'tap',
  cash: 'tap',
};
export function makeFeedback(settings: () => AppSettings) {
  const last: Partial<Record<Cue, number>> = {};
  let vibration = -1000;
  return (cue: Cue, power = 1) => {
    const now = performance.now();
    const { hapticsEnabled, powerMode } = settings();
    if (now - (last[cue] ?? -1000) < limits[cue] * (powerMode === 'standard' ? 1 : 1.45)) return;
    last[cue] = now;
    switch (cue) {
      case 'discovery':soundEngine.discover('rescue',power);break;
      case 'flock':soundEngine.discover('fly',power);break;
      case 'gate':
        soundEngine.playGateBreak(power);
        break;
      case 'bird':
      case 'flap':
      case 'fire':
      case 'hit':
      case 'hurt':
      case 'slice':
      case 'bounce':
      case 'brick':
      case 'drop':
        soundEngine.playArcadeEffect(cue, power);
        break;
      case 'pop':
        soundEngine.playMatchPop(power);
        break;
      case 'boom':
        if (power < 1) soundEngine.playArcadeEffect('hit', power);
        else soundEngine.playBomb();
        break;
      case 'boost':
      case 'perfect':
        soundEngine.playCombo();
        break;
      case 'cash':
        soundEngine.playCoin();
        break;
      case 'clear':
        soundEngine.playWin();
        break;
    }
    // Continuous small impacts shouldn't mask the warning and gate vibrations.
    const pattern = cue==='pop'&&power>=5&&power%5===0?'milestone':cue==='flock'?'pact':power < 1 && (cue === 'boom' || cue === 'hurt') ? undefined : haptics[cue];
    if (pattern && hapticsEnabled && now - vibration > (pattern === 'tap' ? 115 : 52)) {
      triggerHapticPattern(pattern, hapticsEnabled, powerMode);
      vibration = now;
    }
  };
}
