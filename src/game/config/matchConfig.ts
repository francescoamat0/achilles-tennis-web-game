export type MatchPhase = 'pre_serve' | 'rally' | 'between_points'
export type TrajectoryAidIntensity = 'off' | 'normal' | 'high'
export type AssetPackMode = 'legacy' | 'cc0'
export const assetPackModes: readonly AssetPackMode[] = ['legacy', 'cc0']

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
  serveTargetInsetY: 36,
  servePowerMultiplier: 1.14,
  serveVerticalMultiplier: 0.94,
  firstServePowerMultiplier: 1.22,
  secondServePowerMultiplier: 0.92,
  firstServeVerticalMultiplier: 0.86,
  secondServeVerticalMultiplier: 1.03,
  rallyPowerMultiplier: 1.14,
  rallyVerticalMultiplier: 1,
  pauseOverlayFadeMs: 120,
} as const

export const defaultMatchOptions = {
  difficulty: 'medium',
  achillesMode: true,
  coachHints: true,
  trajectoryAidIntensity: 'normal' as TrajectoryAidIntensity,
  precisionMode: false,
  debugEnabled: false,
  assetPackMode: 'legacy' as AssetPackMode,
} as const
