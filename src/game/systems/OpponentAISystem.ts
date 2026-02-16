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
    }

    if (input.expectedHitter !== 'opponent' || input.matchPhase === 'between_points') {
      nextState.aiState = 'reposition'
      nextState.aiReactionRemainingMs = 0
      nextState.aiTargetRefreshRemainingMs = 0
      nextState.aiPrepareArmed = false
      return {
        state: nextState,
        moveTarget: input.homeTarget.clone(),
        moveSpeed: profile.moveSpeed,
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
          moveSpeed: profile.moveSpeed,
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

      return {
        state: nextState,
        moveTarget: servePosition,
        moveSpeed: profile.moveSpeed,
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
      return {
        state: nextState,
        moveTarget: input.homeTarget.clone(),
        moveSpeed: profile.moveSpeed,
        strike: null,
        aiMiss: false,
      }
    }

    if (!nextState.aiPrepareArmed) {
      nextState.aiPrepareArmed = true
      nextState.aiReactionRemainingMs = profile.reactionDelayMs
    }

    nextState.aiTargetRefreshRemainingMs -= input.deltaMs
    if (nextState.aiTargetRefreshRemainingMs <= 0) {
      nextState.aiPrepareTarget = this.tactics.getPrepareTarget({
        difficulty: input.difficulty,
        ballPosition: input.ballPosition,
        ballVelocity: input.ballVelocity,
        ballHeight: input.ballHeight,
        opponentBounds: input.opponentBounds,
        netY: worldBounds.height / 2,
      })
      nextState.aiTargetRefreshRemainingMs = aiTuning.prepareTargetRefreshMs
    }

    nextState.aiReactionRemainingMs = Math.max(0, nextState.aiReactionRemainingMs - input.deltaMs)
    if (!input.canHitBall || nextState.aiReactionRemainingMs > 0) {
      return {
        state: nextState,
        moveTarget: nextState.aiPrepareTarget.clone(),
        moveSpeed: profile.moveSpeed,
        strike: null,
        aiMiss: false,
      }
    }

    nextState.aiState = 'hit'
    if (Math.random() < profile.missChance) {
      return {
        state: nextState,
        moveTarget: nextState.aiPrepareTarget.clone(),
        moveSpeed: profile.moveSpeed,
        strike: null,
        aiMiss: true,
      }
    }

    const shotDecision = this.tactics.pickShotDecision({
      difficulty: input.difficulty,
      score: input.score,
      playerPosition: input.playerPosition,
      opponentPosition: input.opponentPosition,
      opponentBounds: input.opponentBounds,
    })
    const targetVector = new Phaser.Math.Vector2(
      shotDecision.target.x - input.opponentPosition.x,
      shotDecision.target.y - input.opponentPosition.y,
    ).normalize()
    nextState.aiPrepareArmed = false

    return {
      state: nextState,
      moveTarget: nextState.aiPrepareTarget.clone(),
      moveSpeed: profile.moveSpeed,
      strike: {
        direction: targetVector,
        shotType: shotDecision.shotType,
        isServe: false,
        extraErrorDeg: profile.errorDeg * 0.45 * shotDecision.errorMultiplier,
        manualPowerMultiplier: shotDecision.powerMultiplier,
        timingSeverity: 0.2,
      },
      aiMiss: false,
    }
  }
}
