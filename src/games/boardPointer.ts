// Match the centred object-fit:contain rectangle inside the canvas border.
// Keep out-of-bounds coordinates outside the grid rather than snapping to a tile.
export function boardPointer({ currentTarget: canvas, clientX, clientY }: {
  currentTarget: HTMLCanvasElement; clientX: number; clientY: number;
}) {
  const box = canvas.getBoundingClientRect();
  const width = box.width - 2 * canvas.clientLeft;
  const height = box.height - 2 * canvas.clientTop;
  const scale = Math.min(width / canvas.width, height / canvas.height);
  return {
    u: (clientX - box.left - box.width / 2) / (canvas.width * scale) + 0.5,
    v: (clientY - box.top - box.height / 2) / (canvas.height * scale) + 0.5,
  };
}
