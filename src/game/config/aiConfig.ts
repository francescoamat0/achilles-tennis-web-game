export type AIDifficulty = 'easy' | 'medium' | 'hard'
export type AIState = 'reposition' | 'prepare' | 'hit'
export type AITacticalProfile = 'baseline_grinder' | 'first_strike' | 'defensive_retriever'
export type AIPressureResilience = 'low' | 'medium' | 'high'

export const aiTuning = {
  defaultDifficulty: 'medium' as AIDifficulty,
  homeXOffset: 0,
  homeYOffset: 250,
  hitDistanceThreshold: 28,
  maxHitHeight: 62,
  prepareTargetRefreshMs: 120,
  prepareCommitLockMs: 170,
  moveArriveDistance: 9,
  moveSnapDistance: 3,
  recoveryPenaltyMs: 380,
  recoveryMovePenaltyAtPeak: 0.26,
  emergencyReactionThresholdMs: 130,
  emergencyContactHeight: 40,
  offBalanceDistance: 34,
  offBalancePowerPenaltyMax: 0.14,
  offBalanceErrorBoostMax: 0.26,
  pressurePowerPenaltyMax: 0.05,
  pressureErrorBoostMax: 0.34,
  counterPowerBoostMax: 0.1,
  counterErrorReliefMax: 0.26,
  incomingPacePressureMin: 230,
  incomingPacePressureMax: 470,
  neutralTargetFromNet: 224,
  deepTargetFromNetMin: 250,
  deepTargetFromNetMax: 274,
  dropShotChanceBase: 0.001,
  dropShotChanceMax: 0.006,
  dropShotDepthFromNetMin: 58,
  dropShotDepthFromNetMax: 92,
  defendDepthFromTop: 92,
  stepInDepthFromTop: 146,
  shortBallBounceY: 246,
  minNetStandoff: 88,
  serveErrorMultiplierFirst: 0.12,
  serveErrorMultiplierSecond: 0.05,
  servePowerMultiplierFirst: 1.03,
  servePowerMultiplierSecond: 0.92,
} as const

export const aiDifficultyTuning: Record<
  AIDifficulty,
  {
    reactionDelayMs: number
    moveSpeed: number
    errorDeg: number
    missChance: number
    strikeReachMultiplier: number
    shotPowerMultiplier: number
    shotAngleSpreadMultiplier: number
    shotErrorMultiplier: number
    pressureResponseMultiplier: number
    forcedDefensiveReplyMaxChance: number
    label: string
    summary: string
    pressureResilience: AIPressureResilience
  }
> = {
  easy: {
    reactionDelayMs: 510,
    moveSpeed: 214,
    errorDeg: 28,
    missChance: 0.34,
    strikeReachMultiplier: 0.74,
    shotPowerMultiplier: 0.84,
    shotAngleSpreadMultiplier: 0.58,
    shotErrorMultiplier: 1.55,
    pressureResponseMultiplier: 1.32,
    forcedDefensiveReplyMaxChance: 0.24,
    label: 'Arcade Intro',
    summary: 'Slower footwork with lower pace and higher error frequency.',
    pressureResilience: 'low',
  },
  medium: {
    reactionDelayMs: 300,
    moveSpeed: 355,
    errorDeg: 8,
    missChance: 0.12,
    strikeReachMultiplier: 1,
    shotPowerMultiplier: 1,
    shotAngleSpreadMultiplier: 1,
    shotErrorMultiplier: 1,
    pressureResponseMultiplier: 1.05,
    forcedDefensiveReplyMaxChance: 0.12,
    label: 'Balanced Rally',
    summary: 'Balanced reactions and pressure handling.',
    pressureResilience: 'medium',
  },
  hard: {
    reactionDelayMs: 140,
    moveSpeed: 472,
    errorDeg: 2.2,
    missChance: 0.018,
    strikeReachMultiplier: 1.12,
    shotPowerMultiplier: 1.13,
    shotAngleSpreadMultiplier: 1.34,
    shotErrorMultiplier: 0.68,
    pressureResponseMultiplier: 0.84,
    forcedDefensiveReplyMaxChance: 0.05,
    label: 'Tour Pace',
    summary: 'Fast coverage with aggressive, cleaner shot-making.',
    pressureResilience: 'high',
  },
}

export const aiTacticalProfileTuning: Record<
  AITacticalProfile,
  {
    preferredNetClearance: number
    paceBias: number
    shotRisk: number
    topspinBias: number
    sliceBias: number
    recoveryDepthBias: number
  }
> = {
  baseline_grinder: {
    preferredNetClearance: 1.02,
    paceBias: 1.04,
    shotRisk: 0.25,
    topspinBias: 0.42,
    sliceBias: 0.1,
    recoveryDepthBias: 0.2,
  },
  first_strike: {
    preferredNetClearance: 0.94,
    paceBias: 1.08,
    shotRisk: 0.62,
    topspinBias: 0.2,
    sliceBias: 0.04,
    recoveryDepthBias: -0.12,
  },
  defensive_retriever: {
    preferredNetClearance: 1.09,
    paceBias: 0.98,
    shotRisk: 0.18,
    topspinBias: 0.36,
    sliceBias: 0.14,
    recoveryDepthBias: 0.34,
  },
}

export const aiDifficultyProfileMapping: Record<AIDifficulty, AITacticalProfile[]> = {
  easy: ['baseline_grinder'],
  medium: ['baseline_grinder', 'defensive_retriever'],
  hard: ['first_strike', 'baseline_grinder', 'defensive_retriever'],
}
