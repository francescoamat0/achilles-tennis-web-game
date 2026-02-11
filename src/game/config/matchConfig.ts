export type MatchPhase = 'pre_serve' | 'rally' | 'between_points'

export const matchTuning = {
  betweenPointsDelayMs: 900,
  strikeDistance: 54,
  strikeMaxHeight: 74,
  strikeHeightPreference: 34,
  timingHeightTolerance: 18,
  timingDepthTolerance: 24,
  serveLateralOffset: 116,
  serveBaselineOffset: 48,
  serveTargetInsetX: 42,
  serveTargetInsetY: 22,
  servePowerMultiplier: 1.2,
  serveVerticalMultiplier: 1.45,
} as const
