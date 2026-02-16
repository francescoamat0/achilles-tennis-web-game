export type AIDifficulty = 'easy' | 'medium' | 'hard'
export type AIState = 'reposition' | 'prepare' | 'hit'
export type AITacticalProfile = 'baseline_grinder' | 'first_strike' | 'defensive_retriever'

export const aiTuning = {
  defaultDifficulty: 'medium' as AIDifficulty,
  homeXOffset: 0,
  homeYOffset: 190,
  hitDistanceThreshold: 28,
  maxHitHeight: 62,
  prepareTargetRefreshMs: 120,
  prepareCommitLockMs: 170,
  moveArriveDistance: 9,
  moveSnapDistance: 3,
  recoveryPenaltyMs: 380,
  recoveryMovePenaltyAtPeak: 0.26,
  offBalanceDistance: 34,
  offBalanceMissChanceMax: 0.26,
  offBalancePowerPenaltyMax: 0.22,
  defendDepthFromTop: 76,
  stepInDepthFromTop: 132,
  shortBallBounceY: 246,
  minNetStandoff: 88,
  serveErrorMultiplierFirst: 0.12,
  serveErrorMultiplierSecond: 0.05,
  servePowerMultiplierFirst: 1.03,
  servePowerMultiplierSecond: 0.92,
} as const

export const aiDifficultyTuning: Record<
  AIDifficulty,
  { reactionDelayMs: number; moveSpeed: number; errorDeg: number; missChance: number }
> = {
  easy: {
    reactionDelayMs: 420,
    moveSpeed: 220,
    errorDeg: 14,
    missChance: 0.2,
  },
  medium: {
    reactionDelayMs: 290,
    moveSpeed: 280,
    errorDeg: 7,
    missChance: 0.1,
  },
  hard: {
    reactionDelayMs: 180,
    moveSpeed: 350,
    errorDeg: 3,
    missChance: 0.04,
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
    paceBias: 0.98,
    shotRisk: 0.25,
    topspinBias: 0.5,
    sliceBias: 0.24,
    recoveryDepthBias: 0.2,
  },
  first_strike: {
    preferredNetClearance: 0.94,
    paceBias: 1.08,
    shotRisk: 0.62,
    topspinBias: 0.2,
    sliceBias: 0.08,
    recoveryDepthBias: -0.12,
  },
  defensive_retriever: {
    preferredNetClearance: 1.09,
    paceBias: 0.92,
    shotRisk: 0.18,
    topspinBias: 0.42,
    sliceBias: 0.3,
    recoveryDepthBias: 0.34,
  },
}

export const aiDifficultyProfileMapping: Record<AIDifficulty, AITacticalProfile[]> = {
  easy: ['baseline_grinder'],
  medium: ['baseline_grinder', 'defensive_retriever'],
  hard: ['first_strike', 'baseline_grinder', 'defensive_retriever'],
}
