export type ShotType = 'flat' | 'topspin' | 'slice'
export type TimingQuality = 'early' | 'perfect' | 'late'
export type PrecisionMode = 'accessible' | 'precision'

export const shotPowerTuning = {
  min: 0.9,
  max: 1.14,
  default: 1,
  step: 0.04,
  holdMinMs: 60,
  holdMaxMs: 760,
  holdMinMultiplier: 0.94,
  holdMaxMultiplier: 1.22,
} as const

export const shotContextTuning = {
  runPenaltyMax: 0.16,
  stretchPenaltyMax: 0.2,
  variationAngleDeg: 5,
  variationChance: 0.4,
} as const

export const incomingPressureTuning = {
  paceMin: 280,
  paceMax: 620,
  pressureActivationStart: 0.46,
  attackActivationStart: 0.74,
  pressurePowerPenaltyMax: 0.17,
  pressureJitterDegMax: 5.4,
  attackPowerBoostMax: 0.04,
  attackJitterMultiplierMin: 0.91,
} as const

export const shotPressureResponseTuning = {
  qualityWeight: 0.72,
  physicalWeight: 0.28,
  highQualityBoostStart: 0.68,
  highQualityBoostMax: 0.24,
  carryDecay: 0.55,
  forcedDefensiveBaseMax: 0.12,
  forcedDefensivePressureExponent: 1.45,
  forcedDefensiveJitterDeg: 2.8,
  forcedDefensivePowerCap: 0.9,
  defensivePressureRelief: 0.18,
  playerPressureResponseMultiplier: 1.06,
  playerForcedDefensiveMaxChance: 0.14,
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
    accuracyJitterDeg: 7.5,
    verticalMultiplier: 0.92,
  },
  perfect: {
    powerMultiplier: 1,
    accuracyJitterDeg: 1.2,
    verticalMultiplier: 1,
  },
  late: {
    powerMultiplier: 0.82,
    accuracyJitterDeg: 10.2,
    verticalMultiplier: 0.84,
  },
}

export const shotTypeTuning: Record<
  ShotType,
  { speedMultiplier: number; verticalMultiplier: number; bounceMultiplier: number; dragMultiplier: number }
> = {
  flat: {
    speedMultiplier: 1.1,
    verticalMultiplier: 0.98,
    bounceMultiplier: 1,
    dragMultiplier: 1,
  },
  topspin: {
    speedMultiplier: 1.07,
    verticalMultiplier: 1.06,
    bounceMultiplier: 0.9,
    dragMultiplier: 0.99,
  },
  slice: {
    speedMultiplier: 0.98,
    verticalMultiplier: 0.86,
    bounceMultiplier: 0.72,
    dragMultiplier: 1.06,
  },
}

export const advancedShotTuning = {
  spinBiasStep: 0.17,
  maxSpinBias: 1,
  paceBoostSpeedMultiplier: 1.08,
  paceBoostVerticalMultiplier: 0.94,
  paceBoostExtraJitterDeg: 1.4,
  safetySpeedMultiplier: 0.93,
  safetyVerticalMultiplier: 1.12,
  safetyJitterMultiplier: 0.78,
  safetySpinMultiplier: 0.9,
} as const

export const trajectoryStabilizationTuning = {
  maxIterations: {
    serve: 3,
    rally: 4,
  },
  preserveSpinSignThreshold: 0.2,
  serveClamp: {
    speedDeltaMax: 0.34,
    verticalDeltaMax: 0.24,
    topSpinDeltaMax: 0.3,
  },
  rally: {
    flat: {
      speedDeltaMax: 0.22,
      verticalDeltaMax: 0.14,
      topSpinDeltaMax: 0.2,
      correctionGain: 0.94,
      targetDepthMin: 194,
      targetDepthMax: 276,
      desiredNetHeight: 42,
    },
    topspin: {
      speedDeltaMax: 0.18,
      verticalDeltaMax: 0.2,
      topSpinDeltaMax: 0.28,
      correctionGain: 0.84,
      targetDepthMin: 172,
      targetDepthMax: 252,
      desiredNetHeight: 50,
    },
    slice: {
      speedDeltaMax: 0.16,
      verticalDeltaMax: 0.16,
      topSpinDeltaMax: 0.22,
      correctionGain: 0.88,
      targetDepthMin: 132,
      targetDepthMax: 220,
      desiredNetHeight: 40,
    },
  },
} as const

export const shotSpinTuning: Record<
  ShotType,
  { baseTopSpin: number; spinBiasTopSpinInfluence: number }
> = {
  flat: {
    baseTopSpin: 0.06,
    spinBiasTopSpinInfluence: 0.42,
  },
  topspin: {
    baseTopSpin: 0.92,
    spinBiasTopSpinInfluence: 0.34,
  },
  slice: {
    baseTopSpin: -0.74,
    spinBiasTopSpinInfluence: 0.32,
  },
}

export const spinControlTuning = {
  serveTopSpinScale: 0.64,
  serveSliceTopSpin: 0.22,
  serveSliceSideSpin: 0.72,
  paceTopSpinMultiplier: 1.06,
  maxTopSpin: 1.3,
  maxSideSpin: 1.1,
} as const
