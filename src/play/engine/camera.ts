export const HEIGHT = 900;

/** Fits a view of fixed height into a box. Width follows the box within limits. */
export function fit(boxWidth: number, boxHeight: number) {
  const width = Math.min(2000, Math.max(640, (HEIGHT * boxWidth) / Math.max(1, boxHeight)));
  const scale = Math.min(boxWidth / width, boxHeight / HEIGHT);
  return { width, scale, left: (boxWidth - width * scale) / 2, top: (boxHeight - HEIGHT * scale) / 2 };
}

/** Left edge of the view that centres x without showing past either end. */
export function cameraFor(x: number, viewWidth: number, sceneWidth: number): number {
  if (viewWidth >= sceneWidth) return (sceneWidth - viewWidth) / 2;
  return Math.min(sceneWidth - viewWidth, Math.max(0, x - viewWidth / 2));
}

/** Moves toward a target at a rate that does not depend on the frame rate. */
export function ease(from: number, to: number, dt: number, rate = 5): number {
  return to + (from - to) * Math.exp(-rate * dt);
}
