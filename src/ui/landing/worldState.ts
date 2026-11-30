/**
 * Shared, non-React state between the scrolling home page and the 3D world behind it.
 * The page writes, the 3D world reads every frame (no re-renders).
 */
export const world = {
  /** scroll position as a station index: 0 = prologue, 1–5 = rooms, 6 = 4-year journey, 7 = finale */
  s: 0,
  /** pointer position in [-1, 1] for the mouse-parallax tilt */
  px: 0,
  py: 0,
  /** prefers-reduced-motion: no intro fly-in, slower idle motion */
  reduce: false,
}

/** number of camera stations; the page must have exactly this many full-screen sections */
export const STATIONS = 8
