/** DPR-aware canvas backing store. Drawing stays in logical coordinates. */

export function canvasPixelRatio(dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, eco = false) {
  const cap = eco ? 1.3 : 2;
  return Math.min(Math.max(1, dpr || 1), cap);
}

export function logicalCanvasSize(width: number, height: number) {
  return { width, height };
}

export function fitHiDpiCanvas(
  canvas: HTMLCanvasElement,
  logicalW: number,
  logicalH: number,
  eco = false,
): { ctx: CanvasRenderingContext2D; pixel: number } | null {
  const pixel = canvasPixelRatio(undefined, eco);
  const nextW = Math.max(1, Math.round(logicalW * pixel));
  const nextH = Math.max(1, Math.round(logicalH * pixel));
  if (canvas.width !== nextW || canvas.height !== nextH) {
    canvas.width = nextW;
    canvas.height = nextH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(pixel, 0, 0, pixel, 0, 0);
  return { ctx, pixel };
}
