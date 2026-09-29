/** Timings lifted verbatim from the prototype's setTimeout / setInterval calls. */
export const timings = {
  scanResolve: 650,
  advanceScreen: 900,
  lastItemToCompletion: 950,
  autoFeedbackDismiss: 1050,
  autoCycleInterval: 1500,
  syncNowDuration: 1500,
} as const;

/** CSS @keyframes → Animated loop durations. */
export const keyframes = {
  laser: 1300, // hsdLaser
  blink: 1600, // hsdBlink (status dot); band dot uses 1400
  bandBlink: 1400,
  pop: 450, // hsdPop
} as const;
