export type ShotType = 'flat' | 'topspin' | 'slice'
export type TimingQuality = 'early' | 'perfect' | 'late'
export type PrecisionMode = 'accessible' | 'precision'

export const shotPowerTuning = {
  min: 0.9,
  max: 1.12,
  default: 1,
  step: 0.04,
  holdMinMs: 60,
  holdMaxMs: 760,
  holdMinMultiplier: 0.88,
  holdMaxMultiplier: 1.16,
} as const

export const shotContextTuning = {
  runPenaltyMax: 0.16,
  stretchPenaltyMax: 0.2,
  variationAngleDeg: 5,
  variationChance: 0.4,
} as const

export const precisionModeTuning: Record<
  PrecisionMode,
  { timingDepthToleranceMultiplier: number; rewardPowerMultiplier: number; jitterPenaltyMultiplier: number }
> = {
  accessible: {
    timingDepthToleranceMultiplier: 1,
    rewardPowerMultiplier: 1,
    jitterPenaltyMultiplier: 1,
  },
  precision: {
    timingDepthToleranceMultiplier: 0.74,
    rewardPowerMultiplier: 1.08,
    jitterPenaltyMultiplier: 1.16,
  },
}

export const timingTuning = {
  idealSwingIntervalMs: 680,
  perfectWindowMs: 90,
  earlyMaxPenaltyMs: 360,
  lateMaxPenaltyMs: 480,
} as const

export const timingQualityTuning: Record<
  TimingQuality,
  { powerMultiplier: number; accuracyJitterDeg: number; verticalMultiplier: number }
> = {
  early: {
    powerMultiplier: 0.9,
    accuracyJitterDeg: 9,
    verticalMultiplier: 0.92,
  },
  perfect: {
    powerMultiplier: 1,
    accuracyJitterDeg: 1.2,
    verticalMultiplier: 1,
  },
  late: {
    powerMultiplier: 0.82,
    accuracyJitterDeg: 13,
    verticalMultiplier: 0.84,
  },
}

export const shotTypeTuning: Record<
  ShotType,
  { speedMultiplier: number; verticalMultiplier: number; bounceMultiplier: number; dragMultiplier: number }
> = {
  flat: {
    speedMultiplier: 1.04,
    verticalMultiplier: 0.98,
    bounceMultiplier: 1,
    dragMultiplier: 1,
  },
  topspin: {
    speedMultiplier: 0.98,
    verticalMultiplier: 1.06,
    bounceMultiplier: 0.9,
    dragMultiplier: 0.99,
  },
  slice: {
    speedMultiplier: 0.9,
    verticalMultiplier: 0.86,
    bounceMultiplier: 0.72,
    dragMultiplier: 1.06,
  },
}
