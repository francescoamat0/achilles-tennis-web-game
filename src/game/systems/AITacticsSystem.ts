import Phaser from 'phaser'
import {
  aiDifficultyProfileMapping,
  aiDifficultyTuning,
  aiTacticalProfileTuning,
  aiTuning,
  type AIDifficulty,
  type AITacticalProfile,
} from '../config/aiConfig'
import { ballTuning } from '../config/ballConfig'
import { courtDimensions, worldBounds } from '../config/gameConfig'
import type { Side } from './ScoringSystem'
import type { ShotType } from '../config/shotConfig'

export type AITacticsScoreContext = {
  playerPoints: number
  opponentPoints: number
  serverSide: Side
}

export type AIPrepareInput = {
  difficulty: AIDifficulty
  ballPosition: Phaser.Math.Vector2
  ballVelocity: Phaser.Math.Vector3
  ballHeight: number
  opponentBounds: Phaser.Geom.Rectangle
  netY: number
}

export type AIShotInput = {
  difficulty: AIDifficulty
  score: AITacticsScoreContext
  playerPosition: Phaser.Math.Vector2
  opponentPosition: Phaser.Math.Vector2
  opponentBounds: Phaser.Geom.Rectangle
  incomingBallPosition: Phaser.Math.Vector2
  incomingBallVelocity: Phaser.Math.Vector3
  incomingBallHeight: number
  offBalanceRatio: number
}

export type AIDecision = {
  profile: AITacticalProfile
  shotType: ShotType
  target: Phaser.Math.Vector2
  powerMultiplier: number
  errorMultiplier: number
  incomingPressure: number
  counterWindow: number
  isDropShot: boolean
}

export class AITacticsSystem {
  private activeProfile: AITacticalProfile = 'baseline_grinder'
  private profileStickyMs = 0

  public updateProfile(deltaMs: number, difficulty: AIDifficulty, score: AITacticsScoreContext): AITacticalProfile {
    this.profileStickyMs = Math.max(0, this.profileStickyMs - deltaMs)
    if (this.profileStickyMs > 0) {
      return this.activeProfile
    }

    const profilePool = aiDifficultyProfileMapping[difficulty]
    const pressure = this.getPressureContext(score)
    if (pressure === 'defend_break') {
      this.activeProfile = 'defensive_retriever'
    } else if (pressure === 'push_point' && profilePool.includes('first_strike')) {
      this.activeProfile = 'first_strike'
    } else {
      this.activeProfile = Phaser.Utils.Array.GetRandom(profilePool)
    }

    this.profileStickyMs = Phaser.Math.Between(1200, 2800)
    return this.activeProfile
  }

  public getPrepareTarget(input: AIPrepareInput): Phaser.Math.Vector2 {
    const profile = aiTacticalProfileTuning[this.activeProfile]
    const predictedBounce = this.predictNextBouncePoint(
      input.ballPosition,
      input.ballVelocity,
      input.ballHeight,
    )
    const centerY = input.netY
    const baseDefendDepth = aiTuning.defendDepthFromTop + profile.recoveryDepthBias * 40
    const stepInDepth = aiTuning.stepInDepthFromTop - profile.recoveryDepthBias * 20
    const shortBall =
      predictedBounce.y < centerY &&
      predictedBounce.y > aiTuning.shortBallBounceY &&
      input.ballHeight < 38
    const strategicY = shortBall ? stepInDepth : baseDefendDepth
    const interceptY = Phaser.Math.Clamp(
      input.opponentBounds.top + strategicY,
      input.opponentBounds.top + 12,
      Math.min(input.opponentBounds.bottom - 10, centerY - aiTuning.minNetStandoff),
    )

    let interceptX = predictedBounce.x
    if (input.ballVelocity.y < -1) {
      const timeToIntercept = (interceptY - input.ballPosition.y) / input.ballVelocity.y
      if (timeToIntercept > 0 && Number.isFinite(timeToIntercept)) {
        interceptX = input.ballPosition.x + input.ballVelocity.x * timeToIntercept
      }
    }

    const clampedX = Phaser.Math.Clamp(interceptX, input.opponentBounds.left + 10, input.opponentBounds.right - 10)
    return new Phaser.Math.Vector2(clampedX, interceptY)
  }

  public pickShotDecision(input: AIShotInput): AIDecision {
    const profile = aiTacticalProfileTuning[this.activeProfile]
    const difficultyProfile = aiDifficultyTuning[input.difficulty]
    const pressure = this.getPressureContext(input.score)
    const incomingPressure = this.getIncomingPressure(input)
    const counterWindow = this.getCounterWindow(input, incomingPressure)
    const playerNearLeft = input.playerPosition.x < worldBounds.width / 2
    const directionSign = playerNearLeft ? 1 : -1
    const centerX = worldBounds.width / 2
    const halfSingles = courtDimensions.singlesWidth / 2
    const lateralSpread =
      Phaser.Math.Linear(56, 142, counterWindow) *
      Phaser.Math.Linear(1.02, 0.76, incomingPressure) *
      difficultyProfile.shotAngleSpreadMultiplier
    const dominantDirectionChance = Phaser.Math.Clamp(0.64 + counterWindow * 0.2, 0.52, 0.9)
    const chosenSign = Math.random() < dominantDirectionChance ? directionSign : -directionSign
    let targetX = Phaser.Math.Clamp(
      input.playerPosition.x + chosenSign * lateralSpread + Phaser.Math.Between(-10, 10),
      centerX - halfSingles + 18,
      centerX + halfSingles - 18,
    )

    const netY = worldBounds.height / 2
    const deepTargetY = netY + Phaser.Math.Linear(
      aiTuning.deepTargetFromNetMin,
      aiTuning.deepTargetFromNetMax,
      Phaser.Math.FloatBetween(0.05, 0.95),
    )
    const neutralTargetY = netY + aiTuning.neutralTargetFromNet + Phaser.Math.Between(-8, 8)
    const depthBlend = Phaser.Math.Clamp(
      0.58 + counterWindow * 0.6 + profile.shotRisk * 0.14 - incomingPressure * 0.06,
      0.46,
      0.96,
    )
    let targetY = Phaser.Math.Linear(neutralTargetY, deepTargetY, depthBlend)

    const playerFarBackRatio = Phaser.Math.Clamp(
      (input.playerPosition.y - (netY + 166)) / 130,
      0,
      1,
    )
    const dropShotChance =
      Phaser.Math.Linear(aiTuning.dropShotChanceBase, aiTuning.dropShotChanceMax, counterWindow) *
      playerFarBackRatio *
      Phaser.Math.Linear(1, 0.55, incomingPressure)
    const isDropShot = Math.random() < dropShotChance
    if (isDropShot) {
      targetY = netY + Phaser.Math.Between(aiTuning.dropShotDepthFromNetMin, aiTuning.dropShotDepthFromNetMax)
      targetX = Phaser.Math.Clamp(
        input.playerPosition.x + Phaser.Math.Between(-70, 70),
        centerX - halfSingles + 22,
        centerX + halfSingles - 22,
      )
    } else {
      targetY += Phaser.Math.Between(-8, 8)
      targetY = Phaser.Math.Clamp(
        targetY,
        netY + aiTuning.neutralTargetFromNet + 14,
        netY + aiTuning.deepTargetFromNetMax,
      )
    }
    const difficultyErrorBias = Phaser.Math.Clamp(
      difficultyProfile.missChance * 2 + difficultyProfile.errorDeg / 30,
      0,
      1,
    )
    const netMistakeChance = Phaser.Math.Clamp(
      0.006 + difficultyErrorBias * (0.05 + incomingPressure * 0.08),
      0,
      0.22,
    )
    const longMistakeChance = Phaser.Math.Clamp(
      0.004 + difficultyErrorBias * (0.04 + counterWindow * 0.08),
      0,
      0.18,
    )
    const wideMistakeChance = Phaser.Math.Clamp(0.006 + difficultyErrorBias * 0.07, 0, 0.16)
    let mistakeErrorBoost = 1
    if (!isDropShot && Math.random() < netMistakeChance) {
      targetY = netY + Phaser.Math.Between(102, 152)
      mistakeErrorBoost = 1.14
    } else if (Math.random() < longMistakeChance) {
      targetY = netY + aiTuning.deepTargetFromNetMax + Phaser.Math.Between(14, 58)
      mistakeErrorBoost = 1.11
    }

    if (Math.random() < wideMistakeChance) {
      const wideDirectionSign = Math.random() < 0.68 ? chosenSign : -chosenSign
      targetX += wideDirectionSign * Phaser.Math.Between(20, 66)
      const maxWideOffset = halfSingles + 30
      targetX = Phaser.Math.Clamp(targetX, centerX - maxWideOffset, centerX + maxWideOffset)
      mistakeErrorBoost = Math.max(mistakeErrorBoost, 1.08)
    } else {
      targetX = Phaser.Math.Clamp(targetX, centerX - halfSingles + 18, centerX + halfSingles - 18)
    }

    const riskScale = pressure === 'push_point' ? 1.16 : pressure === 'defend_break' ? 0.84 : 1
    const shotType = this.pickShotType(profile, riskScale, incomingPressure, counterWindow, isDropShot)
    const paceNoise = Phaser.Math.FloatBetween(0.96, 1.04)
    const pressurePowerMul = Phaser.Math.Linear(1, 1 - aiTuning.pressurePowerPenaltyMax, incomingPressure)
    const counterPowerMul = Phaser.Math.Linear(1, 1 + aiTuning.counterPowerBoostMax, counterWindow)
    const dropShotPowerMul = isDropShot ? 0.76 : 1
    const powerMultiplier = Phaser.Math.Clamp(
      profile.paceBias *
        paceNoise *
        riskScale *
        pressurePowerMul *
        counterPowerMul *
        dropShotPowerMul *
        difficultyProfile.shotPowerMultiplier,
      0.84,
      1.28,
    )
    const baseErrorMultiplier = Phaser.Math.Clamp(1.12 - profile.shotRisk * riskScale, 0.56, 1.24)
    const pressureErrorMul = Phaser.Math.Linear(1, 1 + aiTuning.pressureErrorBoostMax, incomingPressure)
    const counterErrorMul = Phaser.Math.Linear(1, 1 - aiTuning.counterErrorReliefMax, counterWindow)
    const dropShotErrorMul = isDropShot ? 1.08 : 1
    const errorMultiplier = Phaser.Math.Clamp(
      baseErrorMultiplier *
        pressureErrorMul *
        counterErrorMul *
        dropShotErrorMul *
        mistakeErrorBoost *
        difficultyProfile.shotErrorMultiplier,
      0.5,
      2.05,
    )

    return {
      profile: this.activeProfile,
      shotType,
      target: new Phaser.Math.Vector2(targetX, targetY),
      powerMultiplier,
      errorMultiplier,
      incomingPressure,
      counterWindow,
      isDropShot,
    }
  }

  private pickShotType(
    profile: {
      topspinBias: number
      sliceBias: number
      shotRisk: number
    },
    riskScale: number,
    incomingPressure: number,
    counterWindow: number,
    forceDropShot: boolean,
  ): ShotType {
    if (forceDropShot) {
      return 'slice'
    }

    const attackBias = Phaser.Math.Clamp(counterWindow * 0.55 + profile.shotRisk * 0.35 * riskScale, 0, 1)
    const defensiveBias = Phaser.Math.Clamp(incomingPressure * 0.6 + (1 - counterWindow) * 0.24, 0, 1)
    const flatWeight = Phaser.Math.Clamp(0.36 + attackBias * 0.5 - defensiveBias * 0.16, 0.24, 0.82)
    const topspinWeight = Phaser.Math.Clamp(0.34 + profile.topspinBias * 0.34 + defensiveBias * 0.16, 0.22, 0.8)
    const sliceWeight = Phaser.Math.Clamp(0.04 + profile.sliceBias * 0.22 + defensiveBias * 0.08, 0.03, 0.24)
    const total = flatWeight + topspinWeight + sliceWeight
    const roll = Math.random() * total

    if (roll < flatWeight) {
      return 'flat'
    }
    if (roll < flatWeight + topspinWeight) {
      return 'topspin'
    }
    return 'slice'
  }

  private getIncomingPressure(input: AIShotInput): number {
    const horizontalSpeed = Math.sqrt(
      input.incomingBallVelocity.x * input.incomingBallVelocity.x +
      input.incomingBallVelocity.y * input.incomingBallVelocity.y,
    )
    const pacePressure = Phaser.Math.Clamp(
      (horizontalSpeed - aiTuning.incomingPacePressureMin) /
        (aiTuning.incomingPacePressureMax - aiTuning.incomingPacePressureMin),
      0,
      1,
    )
    const netY = worldBounds.height / 2
    const depthRange = netY - input.opponentBounds.top + 10
    const depthPressure = Phaser.Math.Clamp(
      (netY - input.incomingBallPosition.y) / Math.max(36, depthRange),
      0,
      1,
    )
    const anglePressure = Phaser.Math.Clamp(
      Math.abs(input.incomingBallPosition.x - worldBounds.width / 2) / (courtDimensions.singlesWidth / 2),
      0,
      1,
    )
    const lowBallPressure = input.incomingBallHeight < 22 ? 0.16 : 0
    return Phaser.Math.Clamp(
      pacePressure * 0.42 +
        depthPressure * 0.33 +
        anglePressure * 0.2 +
        input.offBalanceRatio * 0.35 +
        lowBallPressure,
      0,
      1,
    )
  }

  private getCounterWindow(input: AIShotInput, incomingPressure: number): number {
    const netY = worldBounds.height / 2
    const shortBallWindow = Phaser.Math.Clamp(
      (input.incomingBallPosition.y - (netY - 18)) / 145,
      0,
      1,
    )
    const centerFeed = 1 - Phaser.Math.Clamp(
      Math.abs(input.incomingBallPosition.x - worldBounds.width / 2) / (courtDimensions.singlesWidth / 2),
      0,
      1,
    )
    return Phaser.Math.Clamp(
      (1 - incomingPressure) * 0.62 + shortBallWindow * 0.28 + centerFeed * 0.1,
      0,
      1,
    )
  }

  private getPressureContext(score: AITacticsScoreContext): 'neutral' | 'push_point' | 'defend_break' {
    const playerHasBreakPoint =
      score.serverSide === 'opponent' &&
      (score.playerPoints >= 3 && score.playerPoints > score.opponentPoints)
    const opponentHasGamePoint =
      score.opponentPoints >= 3 && score.opponentPoints > score.playerPoints

    if (playerHasBreakPoint) {
      return 'defend_break'
    }
    if (opponentHasGamePoint) {
      return 'push_point'
    }
    return 'neutral'
  }

  private predictNextBouncePoint(
    position: Phaser.Math.Vector2,
    velocity: Phaser.Math.Vector3,
    height: number,
  ): Phaser.Math.Vector2 {
    const discriminant = velocity.z * velocity.z + 2 * ballTuning.gravity * Math.max(0, height)
    if (discriminant <= 0) {
      return position.clone()
    }

    const timeToGround = (velocity.z + Math.sqrt(discriminant)) / ballTuning.gravity
    if (!Number.isFinite(timeToGround) || timeToGround <= 0) {
      return position.clone()
    }

    return new Phaser.Math.Vector2(
      position.x + velocity.x * timeToGround,
      position.y + velocity.y * timeToGround,
    )
  }

  public getCurrentProfile(): AITacticalProfile {
    return this.activeProfile
  }

  public getDifficultySkillMultiplier(difficulty: AIDifficulty): number {
    const profile = aiDifficultyTuning[difficulty]
    return Phaser.Math.Clamp(1.12 - profile.missChance * 1.7, 0.7, 1.05)
  }
}
