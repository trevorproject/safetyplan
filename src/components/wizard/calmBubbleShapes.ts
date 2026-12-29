/** How far (px) the bubble drifts away from the pointer at most. */
export const BUBBLE_MAX_DRIFT = 18;

/**
 * The bubble's outlines, as eight-value border radii: uneven radii give a soft,
 * wobbly blob instead of a circle. The first is its shape at rest; while the
 * pointer is over it, it flows through the others, one every BUBBLE_MORPH_MS.
 */
export const BUBBLE_SHAPES = [
  '58% 42% 55% 45% / 46% 56% 44% 54%',
  '40% 60% 62% 38% / 58% 38% 62% 42%',
  '63% 37% 41% 59% / 39% 63% 37% 61%',
  '45% 55% 36% 64% / 61% 45% 55% 39%',
] as const;

/** How long one change of shape takes while hovered. Slow on purpose, so it feels calm. */
export const BUBBLE_MORPH_MS = 1800;
