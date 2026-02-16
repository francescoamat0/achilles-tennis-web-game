export type MatchPhase = 'pre_serve' | 'rally' | 'between_points'
export type TrajectoryAidIntensity = 'off' | 'normal' | 'high'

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
  servePowerMultiplier: 1.14,
  serveVerticalMultiplier: 1.3,
  firstServePowerMultiplier: 1.04,
  secondServePowerMultiplier: 0.92,
  firstServeVerticalMultiplier: 1,
  secondServeVerticalMultiplier: 1.08,
  rallyPowerMultiplier: 1.08,
  rallyVerticalMultiplier: 1.14,
  pauseOverlayFadeMs: 120,
} as const

export const defaultMatchOptions = {
  difficulty: 'medium',
  achillesMode: true,
  coachHints: true,
  trajectoryAidIntensity: 'normal' as TrajectoryAidIntensity,
  precisionMode: false,
  debugEnabled: false,
} as const
