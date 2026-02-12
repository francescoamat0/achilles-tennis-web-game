export type AIDifficulty = 'easy' | 'medium' | 'hard'
export type AIState = 'reposition' | 'prepare' | 'hit'

export const aiTuning = {
  defaultDifficulty: 'medium' as AIDifficulty,
  homeXOffset: 0,
  homeYOffset: 190,
  hitDistanceThreshold: 28,
  maxHitHeight: 62,
  prepareTargetRefreshMs: 120,
  moveArriveDistance: 9,
  moveSnapDistance: 3,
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
