import { useEffect, useState } from 'react';
import { powerManager } from '../platform/powerManager';

export function useBackground() {
  const [background, setBackground] = useState(() => powerManager.isBackgrounded());
  useEffect(() => powerManager.subscribe(setBackground), []);
  return background;
}
