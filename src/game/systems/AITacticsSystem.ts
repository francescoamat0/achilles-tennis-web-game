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
}

export type AIDecision = {
  profile: AITacticalProfile
  shotType: ShotType
  target: Phaser.Math.Vector2
  powerMultiplier: number
  errorMultiplier: number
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
    const pressure = this.getPressureContext(input.score)
    const playerNearLeft = input.playerPosition.x < worldBounds.width / 2
    const spreadBase = Phaser.Math.Between(74, 128)
    const directionSign = playerNearLeft ? 1 : -1
    const centerX = worldBounds.width / 2
    const targetX = Phaser.Math.Clamp(
      input.playerPosition.x + directionSign * spreadBase + Phaser.Math.Between(-18, 18),
      centerX - courtDimensions.singlesWidth / 2 + 20,
      centerX + courtDimensions.singlesWidth / 2 - 20,
    )
    const targetY = worldBounds.height / 2 + 182 + Phaser.Math.Between(-26, 24)

    const riskScale = pressure === 'push_point' ? 1.16 : pressure === 'defend_break' ? 0.84 : 1
    const shotType = this.pickShotType(profile, riskScale)
    const paceNoise = Phaser.Math.FloatBetween(0.96, 1.04)
    const powerMultiplier = profile.paceBias * paceNoise * riskScale
    const errorMultiplier = Phaser.Math.Clamp(1.12 - profile.shotRisk * riskScale, 0.56, 1.2)

    return {
      profile: this.activeProfile,
      shotType,
      target: new Phaser.Math.Vector2(targetX, targetY),
      powerMultiplier,
      errorMultiplier,
    }
  }

  private pickShotType(
    profile: {
      topspinBias: number
      sliceBias: number
      shotRisk: number
    },
    riskScale: number,
  ): ShotType {
    const flatWeight = Phaser.Math.Clamp(0.36 + profile.shotRisk * 0.44 * riskScale, 0.22, 0.72)
    const topspinWeight = Phaser.Math.Clamp(0.24 + profile.topspinBias * 0.5, 0.18, 0.72)
    const sliceWeight = Phaser.Math.Clamp(0.12 + profile.sliceBias * 0.42, 0.08, 0.52)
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
