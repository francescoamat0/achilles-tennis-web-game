export type MatchPhase = 'pre_serve' | 'rally' | 'between_points'

export const matchTuning = {
  betweenPointsDelayMs: 900,
  strikeDistance: 84,
  strikeMaxHeight: 96,
  strikeHeightPreference: 34,
  timingHeightTolerance: 24,
  timingDepthTolerance: 36,
  serveLateralOffset: 116,
  serveBaselineOffset: 30,
  serveTargetInsetX: 42,
  serveTargetInsetY: 22,
  servePowerMultiplier: 1.2,
  serveVerticalMultiplier: 1.45,
} as const
