import Phaser from 'phaser'
import {
  aiDifficultyTuning,
  aiTuning,
  type AIDifficulty,
  type AIState,
} from '../config/aiConfig'
import type { MatchPhase } from '../config/matchConfig'
import { worldBounds } from '../config/gameConfig'
import type { Side } from './ScoringSystem'
import type { ShotType } from '../config/shotConfig'
import { AITacticsSystem, type AITacticsScoreContext } from './AITacticsSystem'
import { RulesEngine } from './RulesEngine'

export type OpponentAIStateData = {
  aiState: AIState
  aiReactionRemainingMs: number
  aiTargetRefreshRemainingMs: number
  aiPrepareArmed: boolean
  aiPrepareTarget: Phaser.Math.Vector2
  aiCommitLockRemainingMs: number
  aiRecoveryRemainingMs: number
}

export type OpponentAIStrikeCommand = {
  direction: Phaser.Math.Vector2
  shotType: ShotType
  isServe: boolean
  extraErrorDeg: number
  manualPowerMultiplier: number
  timingSeverity: number
}

export type OpponentAIStepInput = {
  deltaMs: number
  difficulty: AIDifficulty
  score: AITacticsScoreContext
  serverSide: Side
  expectedHitter: Side
  matchPhase: MatchPhase
  serveIsDeuceCourt: boolean
  serveAttempt: 1 | 2
  canHitBall: boolean
  incomingToOpponent: boolean
  ballPosition: Phaser.Math.Vector2
  ballVelocity: Phaser.Math.Vector3
  ballHeight: number
  playerPosition: Phaser.Math.Vector2
  opponentPosition: Phaser.Math.Vector2
  opponentBounds: Phaser.Geom.Rectangle
  homeTarget: Phaser.Math.Vector2
  state: OpponentAIStateData
}

export type OpponentAIStepResult = {
  state: OpponentAIStateData
  moveTarget: Phaser.Math.Vector2
  moveSpeed: number
  strike: OpponentAIStrikeCommand | null
  aiMiss: boolean
}

export class OpponentAISystem {
  private readonly tactics: AITacticsSystem
  private readonly rulesEngine: RulesEngine

  constructor(tactics: AITacticsSystem, rulesEngine: RulesEngine) {
    this.tactics = tactics
    this.rulesEngine = rulesEngine
  }

  public step(input: OpponentAIStepInput): OpponentAIStepResult {
    this.tactics.updateProfile(input.deltaMs, input.difficulty, input.score)
    const profile = aiDifficultyTuning[input.difficulty]
    const nextState: OpponentAIStateData = {
      aiState: input.state.aiState,
      aiReactionRemainingMs: input.state.aiReactionRemainingMs,
      aiTargetRefreshRemainingMs: input.state.aiTargetRefreshRemainingMs,
      aiPrepareArmed: input.state.aiPrepareArmed,
      aiPrepareTarget: input.state.aiPrepareTarget.clone(),
      aiCommitLockRemainingMs: Math.max(0, input.state.aiCommitLockRemainingMs - input.deltaMs),
      aiRecoveryRemainingMs: Math.max(0, input.state.aiRecoveryRemainingMs - input.deltaMs),
    }
    const moveSpeed = profile.moveSpeed * this.getRecoveryMoveScale(nextState.aiRecoveryRemainingMs)

    if (input.expectedHitter !== 'opponent' || input.matchPhase === 'between_points') {
      nextState.aiState = 'reposition'
      nextState.aiReactionRemainingMs = 0
      nextState.aiTargetRefreshRemainingMs = 0
      nextState.aiPrepareArmed = false
      nextState.aiCommitLockRemainingMs = 0
      return {
        state: nextState,
        moveTarget: input.homeTarget.clone(),
        moveSpeed,
        strike: null,
        aiMiss: false,
      }
    }

    if (input.matchPhase === 'pre_serve' && input.serverSide === 'opponent') {
      const servePosition = this.rulesEngine.getServePosition('opponent', input.serveIsDeuceCourt)
      nextState.aiState = 'prepare'

      if (!nextState.aiPrepareArmed) {
        nextState.aiPrepareArmed = true
        nextState.aiReactionRemainingMs = profile.reactionDelayMs
      }
      nextState.aiReactionRemainingMs = Math.max(0, nextState.aiReactionRemainingMs - input.deltaMs)

      if (!input.canHitBall || nextState.aiReactionRemainingMs > 0) {
        return {
          state: nextState,
          moveTarget: servePosition,
          moveSpeed,
          strike: null,
          aiMiss: false,
        }
      }

      const target = this.rulesEngine.getServeTargetPoint('opponent', input.serveIsDeuceCourt)
      const direction = new Phaser.Math.Vector2(
        target.x - input.opponentPosition.x,
        target.y - input.opponentPosition.y,
      ).normalize()
      const serveErrorMultiplier =
        input.serveAttempt === 1 ? aiTuning.serveErrorMultiplierFirst : aiTuning.serveErrorMultiplierSecond
      const servePowerMultiplier =
        input.serveAttempt === 1 ? aiTuning.servePowerMultiplierFirst : aiTuning.servePowerMultiplierSecond
      const skillMul = this.tactics.getDifficultySkillMultiplier(input.difficulty)
      nextState.aiPrepareArmed = false
      nextState.aiCommitLockRemainingMs = 0
      nextState.aiRecoveryRemainingMs = aiTuning.recoveryPenaltyMs * 0.6

      return {
        state: nextState,
        moveTarget: servePosition,
        moveSpeed,
        strike: {
          direction,
          shotType: 'flat',
          isServe: true,
          extraErrorDeg: profile.errorDeg * serveErrorMultiplier,
          manualPowerMultiplier: servePowerMultiplier * skillMul,
          timingSeverity: 0,
        },
        aiMiss: false,
      }
    }

    nextState.aiState = 'prepare'
    if (!input.incomingToOpponent) {
      nextState.aiState = 'reposition'
      nextState.aiReactionRemainingMs = 0
      nextState.aiPrepareArmed = false
      nextState.aiCommitLockRemainingMs = 0
      return {
        state: nextState,
        moveTarget: input.homeTarget.clone(),
        moveSpeed,
        strike: null,
        aiMiss: false,
      }
    }

    if (!nextState.aiPrepareArmed) {
      nextState.aiPrepareArmed = true
      nextState.aiReactionRemainingMs = profile.reactionDelayMs
    }

    nextState.aiTargetRefreshRemainingMs -= input.deltaMs
    if (nextState.aiTargetRefreshRemainingMs <= 0 && nextState.aiCommitLockRemainingMs <= 0) {
      nextState.aiPrepareTarget = this.tactics.getPrepareTarget({
        difficulty: input.difficulty,
        ballPosition: input.ballPosition,
        ballVelocity: input.ballVelocity,
        ballHeight: input.ballHeight,
        opponentBounds: input.opponentBounds,
        netY: worldBounds.height / 2,
      })
      nextState.aiTargetRefreshRemainingMs = aiTuning.prepareTargetRefreshMs
      nextState.aiCommitLockRemainingMs = aiTuning.prepareCommitLockMs
    } else if (nextState.aiTargetRefreshRemainingMs <= 0) {
      nextState.aiTargetRefreshRemainingMs = 30
    }

    nextState.aiReactionRemainingMs = Math.max(0, nextState.aiReactionRemainingMs - input.deltaMs)
    const emergencySkill = Phaser.Math.Clamp((profile.strikeReachMultiplier - 0.74) / 0.38, 0, 1)
    const emergencyReactionWindowMs = Phaser.Math.Linear(
      45,
      aiTuning.emergencyReactionThresholdMs + 32,
      emergencySkill,
    )
    const emergencyContactHeight = Phaser.Math.Linear(
      24,
      aiTuning.emergencyContactHeight + 10,
      emergencySkill,
    )
    const forceEmergencyContact =
      input.canHitBall &&
      nextState.aiReactionRemainingMs <= emergencyReactionWindowMs &&
      input.ballHeight <= emergencyContactHeight
    if (!input.canHitBall || (nextState.aiReactionRemainingMs > 0 && !forceEmergencyContact)) {
      return {
        state: nextState,
        moveTarget: nextState.aiPrepareTarget.clone(),
        moveSpeed,
        strike: null,
        aiMiss: false,
      }
    }
    if (forceEmergencyContact) {
      nextState.aiReactionRemainingMs = 0
    }

    nextState.aiState = 'hit'
    const offBalanceRatio = this.getOffBalanceRatio(input.opponentPosition, nextState.aiPrepareTarget)

    const shotDecision = this.tactics.pickShotDecision({
      difficulty: input.difficulty,
      score: input.score,
      playerPosition: input.playerPosition,
      opponentPosition: input.opponentPosition,
      opponentBounds: input.opponentBounds,
      incomingBallPosition: input.ballPosition,
      incomingBallVelocity: input.ballVelocity,
      incomingBallHeight: input.ballHeight,
      offBalanceRatio,
    })
    const targetVector = new Phaser.Math.Vector2(
      shotDecision.target.x - input.opponentPosition.x,
      shotDecision.target.y - input.opponentPosition.y,
    ).normalize()
    const offBalancePowerMul = 1 - offBalanceRatio * aiTuning.offBalancePowerPenaltyMax
    const offBalanceErrorMul = Phaser.Math.Linear(1, 1 + aiTuning.offBalanceErrorBoostMax, offBalanceRatio)

    nextState.aiPrepareArmed = false
    nextState.aiCommitLockRemainingMs = 0
    nextState.aiRecoveryRemainingMs = aiTuning.recoveryPenaltyMs
    const difficultyTimingPenalty = Phaser.Math.Clamp(
      profile.missChance * 0.52 + profile.errorDeg / 120,
      0.05,
      0.34,
    )
    const timingSeverity = Phaser.Math.Clamp(
      0.18 +
        difficultyTimingPenalty +
        offBalanceRatio * 0.24 +
        shotDecision.incomingPressure * 0.14 -
        shotDecision.counterWindow * 0.08,
      0.12,
      0.9,
    )
    const mistimeChance = Phaser.Math.Clamp(
      profile.missChance *
        (0.28 + offBalanceRatio * 0.64 + shotDecision.incomingPressure * 0.44) +
        difficultyTimingPenalty * 0.08,
      0,
      0.45,
    )
    if (Math.random() < mistimeChance) {
      return {
        state: nextState,
        moveTarget: nextState.aiPrepareTarget.clone(),
        moveSpeed,
        strike: null,
        aiMiss: true,
      }
    }

    return {
      state: nextState,
      moveTarget: nextState.aiPrepareTarget.clone(),
      moveSpeed,
      strike: {
        direction: targetVector,
        shotType: shotDecision.shotType,
        isServe: false,
        extraErrorDeg: profile.errorDeg * 0.32 * shotDecision.errorMultiplier * offBalanceErrorMul,
        manualPowerMultiplier: shotDecision.powerMultiplier * offBalancePowerMul,
        timingSeverity,
      },
      aiMiss: false,
    }
  }

  private getRecoveryMoveScale(recoveryRemainingMs: number): number {
    if (recoveryRemainingMs <= 0) {
      return 1
    }

    const ratio = Phaser.Math.Clamp(recoveryRemainingMs / aiTuning.recoveryPenaltyMs, 0, 1)
    return 1 - ratio * aiTuning.recoveryMovePenaltyAtPeak
  }

  private getOffBalanceRatio(
    opponentPosition: Phaser.Math.Vector2,
    prepareTarget: Phaser.Math.Vector2,
  ): number {
    const distance = Phaser.Math.Distance.Between(
      opponentPosition.x,
      opponentPosition.y,
      prepareTarget.x,
      prepareTarget.y,
    )
    if (distance <= aiTuning.offBalanceDistance) {
      return 0
    }

    return Phaser.Math.Clamp(
      (distance - aiTuning.offBalanceDistance) / aiTuning.offBalanceDistance,
      0,
      1,
    )
  }
}
