// Match the centred object-fit:contain rectangle inside the canvas border.
// Keep out-of-bounds coordinates outside the grid rather than snapping to a tile.
// `logical` is the game's coordinate size; HiDPI canvases grow the backing store
// without changing this mapping.
export function boardPointer({
  currentTarget: canvas,
  clientX,
  clientY,
  logical,
}: {
  currentTarget: HTMLCanvasElement;
  clientX: number;
  clientY: number;
  logical?: { width: number; height: number };
}) {
  const box = canvas.getBoundingClientRect();
  const width = box.width - 2 * canvas.clientLeft;
  const height = box.height - 2 * canvas.clientTop;
  const canvasW = logical?.width ?? canvas.width;
  const canvasH = logical?.height ?? canvas.height;
  const scale = Math.min(width / canvasW, height / canvasH);
  return {
    u: (clientX - box.left - box.width / 2) / (canvasW * scale) + 0.5,
    v: (clientY - box.top - box.height / 2) / (canvasH * scale) + 0.5,
  };
}
