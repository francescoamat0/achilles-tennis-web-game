import Phaser from 'phaser'
import { playerTuning } from '../config/gameConfig'
import { matchTuning } from '../config/matchConfig'
import {
  advancedShotTuning,
  precisionModeTuning,
  shotSpinTuning,
  shotContextTuning,
  shotTypeTuning,
  spinControlTuning,
  timingQualityTuning,
  type ShotType,
  type TimingQuality,
} from '../config/shotConfig'
import type { Side } from './ScoringSystem'

export type TimingEvaluation = {
  quality: TimingQuality
  severity: number
  delta: number
}

export type TimingEvaluationInput = {
  side: Side
  strikeY: number
  ballPosition: Phaser.Math.Vector2
  ballHeight: number
  precisionModeEnabled: boolean
}

export type StrikeComputationInput = {
  side: Side
  baseDirection: Phaser.Math.Vector2
  shotType: ShotType
  timing: TimingEvaluation
  isServe: boolean
  extraErrorDeg: number
  manualPowerMultiplier: number
  precisionModeEnabled: boolean
  actorPosition: Phaser.Math.Vector2
  actorSpeed: number
  ballPosition: Phaser.Math.Vector2
  serveAttempt: 1 | 2
  spinBias: number
  paceModifierActive: boolean
  safetyModifierActive: boolean
}

export type StrikeComputationResult = {
  launchX: number
  launchY: number
  launchDirection: Phaser.Math.Vector2
  speedMultiplier: number
  verticalMultiplier: number
  bounceMultiplier: number
  dragMultiplier: number
  topSpin: number
  sideSpin: number
}

export class ContactSystem {
  public evaluateTiming(input: TimingEvaluationInput): TimingEvaluation {
    const { side, strikeY, ballPosition, ballHeight, precisionModeEnabled } = input
    const depthDelta = side === 'player' ? ballPosition.y - strikeY : strikeY - ballPosition.y
    const depthAbs = Math.abs(depthDelta)
    const precisionProfile = precisionModeEnabled
      ? precisionModeTuning.precision
      : precisionModeTuning.accessible
    const depthTolerance = matchTuning.timingDepthTolerance * precisionProfile.timingDepthToleranceMultiplier
    const heightAbs = Math.abs(ballHeight - matchTuning.strikeHeightPreference)

    if (depthAbs <= depthTolerance && heightAbs <= matchTuning.timingHeightTolerance) {
      return { quality: 'perfect', severity: 0, delta: depthDelta }
    }

    const quality: TimingQuality = depthDelta < 0 ? 'early' : 'late'
    const depthSeverity = depthAbs / (depthTolerance * 3)
    const heightSeverity = heightAbs / (matchTuning.timingHeightTolerance * 3)
    const severity = Phaser.Math.Clamp(Math.max(depthSeverity, heightSeverity), 0.2, 1)

    return { quality, severity, delta: depthDelta }
  }

  public computeStrike(input: StrikeComputationInput): StrikeComputationResult {
    const timingProfile = timingQualityTuning[input.timing.quality]
    const shotProfile = shotTypeTuning[input.shotType]
    const spinProfile = shotSpinTuning[input.shotType]
    const precisionProfile = input.precisionModeEnabled
      ? precisionModeTuning.precision
      : precisionModeTuning.accessible

    const powerMultiplier =
      Phaser.Math.Linear(1, timingProfile.powerMultiplier, input.timing.severity) *
      (input.timing.quality === 'perfect' ? precisionProfile.rewardPowerMultiplier : 1)
    const timingVerticalMultiplier = Phaser.Math.Linear(
      1,
      timingProfile.verticalMultiplier,
      input.timing.severity,
    )
    const timingJitterDeg =
      Phaser.Math.Linear(0.7, timingProfile.accuracyJitterDeg, input.timing.severity) *
      precisionProfile.jitterPenaltyMultiplier

    const serveJitterScale = input.isServe ? 0.72 : 1
    const runPenalty = input.isServe
      ? 0
      : Phaser.Math.Clamp(input.actorSpeed / playerTuning.speed, 0, 1) * shotContextTuning.runPenaltyMax
    const strikeDistance = Phaser.Math.Distance.Between(
      input.actorPosition.x,
      input.actorPosition.y,
      input.ballPosition.x,
      input.ballPosition.y,
    )
    const stretchPenalty = input.isServe
      ? 0
      : Phaser.Math.Clamp(
          (strikeDistance - matchTuning.strikeDistance * 0.45) / (matchTuning.strikeDistance * 0.55),
          0,
          1,
        ) * shotContextTuning.stretchPenaltyMax
    const contextJitterDeg = (runPenalty + stretchPenalty) * 20
    const paceActive = input.paceModifierActive && !input.safetyModifierActive
    const safetyActive = input.safetyModifierActive && !input.paceModifierActive

    let totalJitterDeg = timingJitterDeg * serveJitterScale + input.extraErrorDeg + contextJitterDeg
    if (paceActive) {
      totalJitterDeg += advancedShotTuning.paceBoostExtraJitterDeg
    }
    if (safetyActive) {
      totalJitterDeg *= advancedShotTuning.safetyJitterMultiplier
    }

    const jitterRadians = Phaser.Math.DegToRad(
      Phaser.Math.FloatBetween(-totalJitterDeg, totalJitterDeg),
    )

    const launchDirection = input.baseDirection.clone().rotate(jitterRadians).normalize()
    if (!input.isServe && Math.random() < shotContextTuning.variationChance) {
      launchDirection.rotate(
        Phaser.Math.DegToRad(
          Phaser.Math.FloatBetween(
            -shotContextTuning.variationAngleDeg,
            shotContextTuning.variationAngleDeg,
          ),
        ),
      )
      launchDirection.normalize()
    }

    if (input.isServe) {
      if (input.side === 'player' && launchDirection.y > -0.34) {
        launchDirection.y = -0.34
        launchDirection.normalize()
      }
      if (input.side === 'opponent' && launchDirection.y < 0.34) {
        launchDirection.y = 0.34
        launchDirection.normalize()
      }
    }

    if (!input.isServe) {
      if (input.side === 'player' && launchDirection.y > -0.22) {
        launchDirection.y = -0.22
        launchDirection.normalize()
      }
      if (input.side === 'opponent' && launchDirection.y < 0.24) {
        launchDirection.y = 0.24
        launchDirection.normalize()
      }
    }

    const launchX = input.actorPosition.x + launchDirection.x * 24
    const launchY = input.actorPosition.y + launchDirection.y * 24

    const paceSpeedMultiplier = paceActive ? advancedShotTuning.paceBoostSpeedMultiplier : 1
    const safetySpeedMultiplier = safetyActive ? advancedShotTuning.safetySpeedMultiplier : 1
    const paceVerticalMultiplier = paceActive ? advancedShotTuning.paceBoostVerticalMultiplier : 1
    const safetyVerticalMultiplier = safetyActive ? advancedShotTuning.safetyVerticalMultiplier : 1

    const basePowerMul = input.isServe ? matchTuning.servePowerMultiplier : matchTuning.rallyPowerMultiplier
    const baseVerticalMul = input.isServe
      ? matchTuning.serveVerticalMultiplier
      : matchTuning.rallyVerticalMultiplier
    const serveAttemptPowerMul = input.isServe
      ? input.serveAttempt === 1
        ? matchTuning.firstServePowerMultiplier
        : matchTuning.secondServePowerMultiplier
      : 1
    const serveAttemptVerticalMul = input.isServe
      ? input.serveAttempt === 1
        ? matchTuning.firstServeVerticalMultiplier
        : matchTuning.secondServeVerticalMultiplier
      : 1
    const clampedManualPower = Phaser.Math.Clamp(input.manualPowerMultiplier, 0.78, 1.3)
    const spinBias = Phaser.Math.Clamp(
      input.spinBias,
      -advancedShotTuning.maxSpinBias,
      advancedShotTuning.maxSpinBias,
    )

    let topSpin = spinProfile.baseTopSpin + spinBias * spinProfile.spinBiasTopSpinInfluence
    if (input.isServe) {
      topSpin *= spinControlTuning.serveTopSpinScale
    }
    if (paceActive) {
      topSpin *= spinControlTuning.paceTopSpinMultiplier
    } else if (safetyActive) {
      topSpin *= advancedShotTuning.safetySpinMultiplier
    }
    topSpin = Phaser.Math.Clamp(topSpin, -spinControlTuning.maxTopSpin, spinControlTuning.maxTopSpin)

    const sideSpin = 0

    return {
      launchX,
      launchY,
      launchDirection,
      speedMultiplier:
        shotProfile.speedMultiplier *
        powerMultiplier *
        basePowerMul *
        serveAttemptPowerMul *
        clampedManualPower *
        paceSpeedMultiplier *
        safetySpeedMultiplier,
      verticalMultiplier:
        shotProfile.verticalMultiplier *
        timingVerticalMultiplier *
        baseVerticalMul *
        serveAttemptVerticalMul *
        paceVerticalMultiplier *
        safetyVerticalMultiplier,
      bounceMultiplier: shotProfile.bounceMultiplier,
      dragMultiplier: shotProfile.dragMultiplier,
      topSpin,
      sideSpin,
    }
  }
}
