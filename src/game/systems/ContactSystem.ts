import Phaser from 'phaser'
import { courtDimensions, playerTuning, worldBounds } from '../config/gameConfig'
import { matchTuning } from '../config/matchConfig'
import { ballTuning } from '../config/ballConfig'
import {
  advancedShotTuning,
  incomingPressureTuning,
  precisionModeTuning,
  shotPressureResponseTuning,
  shotSpinTuning,
  shotContextTuning,
  shotTypeTuning,
  spinControlTuning,
  trajectoryStabilizationTuning,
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
  ballVelocity: Phaser.Math.Vector3
  serveAttempt: 1 | 2
  spinBias: number
  paceModifierActive: boolean
  safetyModifierActive: boolean
  incomingShotQuality: number
  receiverPressureResistance: number
  forcedDefensiveMaxChance: number
}

export type StrikeComputationResult = {
  launchX: number
  launchY: number
  launchHeight: number
  launchDirection: Phaser.Math.Vector2
  speedMultiplier: number
  verticalMultiplier: number
  bounceMultiplier: number
  dragMultiplier: number
  topSpin: number
  sideSpin: number
  shotQuality: number
  effectiveIncomingPressure: number
  appliedJitterDeg: number
  appliedPowerPenalty: number
  forcedDefensiveReply: boolean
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

    const serveJitterScale = input.isServe ? 0.44 : 1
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
    const incomingShotQuality = input.isServe ? 0 : input.incomingShotQuality
    const incomingPressure = input.isServe
      ? 0
      : this.getIncomingPressure(input.side, input.ballPosition, input.ballVelocity)
    const highQualityBoost = Phaser.Math.Clamp(
      (incomingShotQuality - shotPressureResponseTuning.highQualityBoostStart) /
        (1 - shotPressureResponseTuning.highQualityBoostStart),
      0,
      1,
    ) * shotPressureResponseTuning.highQualityBoostMax
    const blendedIncomingPressure = Phaser.Math.Clamp(
      incomingPressure * shotPressureResponseTuning.physicalWeight +
        incomingShotQuality * shotPressureResponseTuning.qualityWeight +
        highQualityBoost,
      0,
      1,
    )
    const curvedIncomingPressure = Phaser.Math.Clamp(Math.pow(blendedIncomingPressure, 0.84), 0, 1)
    const effectiveIncomingPressure = Phaser.Math.Clamp(
      curvedIncomingPressure * input.receiverPressureResistance,
      0,
      1,
    )
    const attackWindow = input.isServe
      ? 0
      : this.getAttackWindow(input.side, input.ballPosition, input.ballVelocity, incomingPressure)
    const activatedPressure = Phaser.Math.Clamp(
      (effectiveIncomingPressure - incomingPressureTuning.pressureActivationStart) /
        (1 - incomingPressureTuning.pressureActivationStart),
      0,
      1,
    )
    const activatedAttack = Phaser.Math.Clamp(
      (attackWindow - incomingPressureTuning.attackActivationStart) /
        (1 - incomingPressureTuning.attackActivationStart),
      0,
      1,
    )
    const contextJitterDeg =
      (runPenalty + stretchPenalty) * 20 + activatedPressure * incomingPressureTuning.pressureJitterDegMax
    const paceActive = input.paceModifierActive && !input.safetyModifierActive
    const safetyActive = input.safetyModifierActive && !input.paceModifierActive
    const forcedDefensiveChance = Phaser.Math.Clamp(
      Math.pow(effectiveIncomingPressure, shotPressureResponseTuning.forcedDefensivePressureExponent) *
        input.forcedDefensiveMaxChance +
        shotPressureResponseTuning.forcedDefensiveBaseMax *
          activatedPressure *
          (0.85 + (runPenalty + stretchPenalty) * 1.8),
      0,
      0.62,
    )
    const forcedDefensiveReply = !input.isServe && Math.random() < forcedDefensiveChance

    let totalJitterDeg = timingJitterDeg * serveJitterScale + input.extraErrorDeg + contextJitterDeg
    if (!input.isServe) {
      totalJitterDeg *= Phaser.Math.Linear(1, incomingPressureTuning.attackJitterMultiplierMin, activatedAttack)
    }
    if (paceActive) {
      totalJitterDeg += advancedShotTuning.paceBoostExtraJitterDeg
    }
    if (safetyActive) {
      totalJitterDeg *= advancedShotTuning.safetyJitterMultiplier
    }
    if (forcedDefensiveReply) {
      totalJitterDeg += shotPressureResponseTuning.forcedDefensiveJitterDeg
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
      const minServeForwardAbsY = input.serveAttempt === 1 ? 0.68 : 0.66
      const maxServeForwardAbsY = input.serveAttempt === 1 ? 0.84 : 0.8
      const maxServeLateralAbsX = input.serveAttempt === 1 ? 0.38 : 0.44
      const forwardSign = input.side === 'player' ? -1 : 1

      if (Math.abs(launchDirection.y) < minServeForwardAbsY) {
        launchDirection.y = forwardSign * minServeForwardAbsY
        launchDirection.normalize()
      }
      if (Math.abs(launchDirection.y) > maxServeForwardAbsY) {
        launchDirection.y = forwardSign * maxServeForwardAbsY
        launchDirection.normalize()
      }
      if (Math.abs(launchDirection.x) > maxServeLateralAbsX) {
        launchDirection.x = Math.sign(launchDirection.x) * maxServeLateralAbsX
        launchDirection.y = forwardSign * Math.abs(launchDirection.y)
        launchDirection.normalize()
      }
    }

    if (!input.isServe) {
      if (input.side === 'player' && launchDirection.y > -0.42) {
        launchDirection.y = -0.42
        launchDirection.normalize()
      }
      if (input.side === 'opponent' && launchDirection.y < 0.42) {
        launchDirection.y = 0.42
        launchDirection.normalize()
      }
    }

    const launchX = input.actorPosition.x + launchDirection.x * 24
    const launchY = input.actorPosition.y + launchDirection.y * 24
    const launchHeight = input.isServe ? 70 : 18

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
    const pressurePowerMul = Phaser.Math.Linear(
      1,
      1 - incomingPressureTuning.pressurePowerPenaltyMax,
      activatedPressure,
    )
    const attackPowerMul = Phaser.Math.Linear(
      1,
      1 + incomingPressureTuning.attackPowerBoostMax,
      activatedAttack,
    )
    let contextPowerMul = input.isServe ? 1 : pressurePowerMul * attackPowerMul
    if (forcedDefensiveReply) {
      contextPowerMul *= shotPressureResponseTuning.forcedDefensivePowerCap
    }
    const clampedManualPower = Phaser.Math.Clamp(input.manualPowerMultiplier, 0.86, 1.26)
    const chargedPowerRatio = Phaser.Math.Clamp((clampedManualPower - 1) / 0.26, 0, 1)
    const serveChargeCurve = Phaser.Math.Clamp(Math.pow(chargedPowerRatio, 0.78), 0, 1)
    const serveManualPower = Phaser.Math.Linear(0.94, 1.46, serveChargeCurve)
    const spinBias = Phaser.Math.Clamp(
      input.spinBias,
      -advancedShotTuning.maxSpinBias,
      advancedShotTuning.maxSpinBias,
    )

    let topSpin = spinProfile.baseTopSpin + spinBias * spinProfile.spinBiasTopSpinInfluence
    if (input.isServe) {
      topSpin *= spinControlTuning.serveTopSpinScale
      if (input.shotType === 'slice') {
        topSpin = spinControlTuning.serveSliceTopSpin
      } else if (input.shotType === 'flat') {
        topSpin = Math.max(topSpin, 0.32 + chargedPowerRatio * 0.18)
      }
    } else if (input.shotType !== 'slice') {
      topSpin += chargedPowerRatio * 0.24
    }
    if (paceActive) {
      topSpin *= spinControlTuning.paceTopSpinMultiplier
    } else if (safetyActive) {
      topSpin *= advancedShotTuning.safetySpinMultiplier
    }
    topSpin = Phaser.Math.Clamp(topSpin, -spinControlTuning.maxTopSpin, spinControlTuning.maxTopSpin)

    let sideSpin = 0
    if (input.isServe && input.shotType === 'slice') {
      sideSpin = input.side === 'player' ? -spinControlTuning.serveSliceSideSpin : spinControlTuning.serveSliceSideSpin
    }

    const stabilized = this.stabilizeTrajectory({
      side: input.side,
      shotType: input.shotType,
      isServe: input.isServe,
      serveAttempt: input.serveAttempt,
      launchY,
      launchHeight,
      launchDirection,
      speedMultiplier:
        shotProfile.speedMultiplier *
        powerMultiplier *
        basePowerMul *
        serveAttemptPowerMul *
        contextPowerMul *
        (input.isServe ? serveManualPower : clampedManualPower) *
        paceSpeedMultiplier *
        safetySpeedMultiplier,
      verticalMultiplier:
        shotProfile.verticalMultiplier *
        timingVerticalMultiplier *
        baseVerticalMul *
        serveAttemptVerticalMul *
        paceVerticalMultiplier *
        safetyVerticalMultiplier,
      topSpin,
      chargedPowerRatio,
      paceActive,
      safetyActive,
    })
    const shotQuality = this.estimateShotQuality({
      side: input.side,
      shotType: input.shotType,
      isServe: input.isServe,
      serveAttempt: input.serveAttempt,
      timing: input.timing,
      launchDirection,
      launchY,
      launchHeight,
      speedMultiplier: stabilized.speedMultiplier,
      verticalMultiplier: stabilized.verticalMultiplier,
      topSpin: stabilized.topSpin,
      sideSpin,
      runPenalty,
      stretchPenalty,
      activatedPressure,
      effectiveIncomingPressure,
      forcedDefensiveReply,
    })

    return {
      launchX,
      launchY,
      launchHeight,
      launchDirection,
      speedMultiplier: stabilized.speedMultiplier,
      verticalMultiplier: stabilized.verticalMultiplier,
      bounceMultiplier: shotProfile.bounceMultiplier,
      dragMultiplier: shotProfile.dragMultiplier,
      topSpin: stabilized.topSpin,
      sideSpin,
      shotQuality,
      effectiveIncomingPressure,
      appliedJitterDeg: totalJitterDeg,
      appliedPowerPenalty: Phaser.Math.Clamp(1 - contextPowerMul, 0, 1),
      forcedDefensiveReply,
    }
  }

  private estimateShotQuality(input: {
    side: Side
    shotType: ShotType
    isServe: boolean
    serveAttempt: 1 | 2
    timing: TimingEvaluation
    launchDirection: Phaser.Math.Vector2
    launchY: number
    launchHeight: number
    speedMultiplier: number
    verticalMultiplier: number
    topSpin: number
    sideSpin: number
    runPenalty: number
    stretchPenalty: number
    activatedPressure: number
    effectiveIncomingPressure: number
    forcedDefensiveReply: boolean
  }): number {
    const netY = worldBounds.height / 2
    const bounceSimulation = this.simulateFirstBounce({
      launchY: input.launchY,
      launchHeight: input.launchHeight,
      launchDirectionY: input.launchDirection.y,
      speedMultiplier: input.speedMultiplier,
      verticalMultiplier: input.verticalMultiplier,
      topSpin: input.topSpin,
    })

    let depthQuality = 0.42
    if (bounceSimulation) {
      if (input.isServe) {
        const minForwardDistance = input.serveAttempt === 1 ? 300 : 292
        const maxForwardDistance = input.serveAttempt === 1 ? 396 : 384
        const forwardDistance = Math.abs(bounceSimulation.bounceY - input.launchY)
        const targetForwardDistance = (minForwardDistance + maxForwardDistance) / 2
        const tolerance = (maxForwardDistance - minForwardDistance) * 0.5 + 48
        depthQuality = Phaser.Math.Clamp(
          1 - Math.abs(forwardDistance - targetForwardDistance) / tolerance,
          0,
          1,
        )
      } else {
        const depthFromNet = Math.abs(bounceSimulation.bounceY - netY)
        const targetDepth = input.shotType === 'slice' ? 184 : 228
        const tolerance = input.shotType === 'slice' ? 72 : 86
        depthQuality = Phaser.Math.Clamp(1 - Math.abs(depthFromNet - targetDepth) / tolerance, 0, 1)
        const sameSideBounce =
          input.side === 'player'
            ? bounceSimulation.bounceY >= netY - 2
            : bounceSimulation.bounceY <= netY + 2
        if (sameSideBounce) {
          depthQuality *= 0.1
        }
      }

      const netHeight = bounceSimulation.netHeight ?? 0
      const minNetHeight = input.isServe
        ? input.serveAttempt === 1
          ? 44
          : 48
        : input.shotType === 'slice'
          ? 36
          : 34
      if (netHeight < minNetHeight) {
        const netPenalty = Phaser.Math.Clamp((minNetHeight - netHeight) / 60, 0, 0.6)
        depthQuality *= 1 - netPenalty
      }
    }

    const paceQuality = Phaser.Math.Clamp((input.speedMultiplier - 0.8) / 1.1, 0, 1)
    const angleQuality = Phaser.Math.Clamp(Math.abs(input.launchDirection.x) / 0.62, 0, 1)
    const spinMagnitude = Math.sqrt(input.topSpin * input.topSpin + input.sideSpin * input.sideSpin * 0.7)
    const targetSpinMagnitude = input.shotType === 'flat' ? 0.2 : input.shotType === 'topspin' ? 0.9 : 0.72
    let spinQuality = Phaser.Math.Clamp(1 - Math.abs(spinMagnitude - targetSpinMagnitude) / 1.1, 0, 1)
    if (input.shotType === 'slice' && input.topSpin > 0.26 && Math.abs(input.sideSpin) < 0.35) {
      spinQuality *= 0.65
    }

    const timingQuality = input.timing.quality === 'perfect'
      ? 1
      : Phaser.Math.Clamp(0.9 - input.timing.severity * 0.75, 0.2, 0.92)
    const contextPenalty =
      input.runPenalty * 1.4 +
      input.stretchPenalty * 1.5 +
      input.activatedPressure * 0.45 +
      input.effectiveIncomingPressure * shotPressureResponseTuning.defensivePressureRelief +
      (input.forcedDefensiveReply ? 0.16 : 0)
    const contextQuality = Phaser.Math.Clamp(1 - contextPenalty, 0, 1)

    if (input.isServe) {
      const servePaceQuality = Phaser.Math.Clamp((input.speedMultiplier - 0.95) / 1.25, 0, 1)
      const servePlacementQuality = Phaser.Math.Clamp(depthQuality * 0.72 + angleQuality * 0.28, 0, 1)
      const serveAggressionBonus = input.serveAttempt === 1 ? 0.05 : 0

      return Phaser.Math.Clamp(
        servePaceQuality * 0.42 +
          servePlacementQuality * 0.26 +
          spinQuality * 0.08 +
          timingQuality * 0.08 +
          contextQuality * 0.1 +
          serveAggressionBonus,
        0,
        1,
      )
    }

    return Phaser.Math.Clamp(
      paceQuality * 0.27 +
        depthQuality * 0.23 +
        angleQuality * 0.16 +
        spinQuality * 0.11 +
        timingQuality * 0.1 +
        contextQuality * 0.13,
      0,
      1,
    )
  }

  private stabilizeTrajectory(input: {
    side: Side
    shotType: ShotType
    isServe: boolean
    serveAttempt: 1 | 2
    launchY: number
    launchHeight: number
    launchDirection: Phaser.Math.Vector2
    speedMultiplier: number
    verticalMultiplier: number
    topSpin: number
    chargedPowerRatio: number
    paceActive: boolean
    safetyActive: boolean
  }): { speedMultiplier: number; verticalMultiplier: number; topSpin: number } {
    const baseSpeedMultiplier = input.speedMultiplier
    const baseVerticalMultiplier = input.verticalMultiplier
    const baseTopSpin = input.topSpin
    let speedMultiplier = input.speedMultiplier
    let verticalMultiplier = input.verticalMultiplier
    let topSpin = input.topSpin
    const netY = worldBounds.height / 2
    const rallyProfile = trajectoryStabilizationTuning.rally[input.shotType]
    const maxIterations = input.isServe ? 5 : trajectoryStabilizationTuning.maxIterations.rally

    for (let i = 0; i < maxIterations; i += 1) {
      const simulation = this.simulateFirstBounce({
        launchY: input.launchY,
        launchHeight: input.launchHeight,
        launchDirectionY: input.launchDirection.y,
        speedMultiplier,
        verticalMultiplier,
        topSpin,
      })
      if (!simulation) {
        break
      }

      const sameSideBounce =
        input.side === 'player'
          ? simulation.bounceY >= netY - 2
          : simulation.bounceY <= netY + 2
      const netHeight = simulation.netHeight ?? -999
      let changed = false

      if (input.isServe) {
        const chargeDepthBoost = (input.serveAttempt === 1 ? 42 : 20) * input.chargedPowerRatio
        const minForwardDistance =
          (input.serveAttempt === 1 ? 300 : 292) + chargeDepthBoost * 0.5
        const maxForwardDistance =
          (input.serveAttempt === 1 ? 396 : 384) + chargeDepthBoost
        const desiredNetHeight =
          (input.serveAttempt === 1 ? 52 : 56) -
          input.chargedPowerRatio * (input.serveAttempt === 1 ? 12 : 6)
        const forwardDistance = Math.abs(simulation.bounceY - input.launchY)

        if (sameSideBounce || netHeight < desiredNetHeight) {
          const netGap = sameSideBounce ? 24 : desiredNetHeight - netHeight
          const netBoost = Phaser.Math.Clamp(netGap / 84, 0.03, 0.12)
          verticalMultiplier *= 1 + netBoost
          speedMultiplier *= 1 - netBoost * 0.06
          topSpin *= 0.95
          changed = true
        }

        if (forwardDistance < minForwardDistance) {
          const depthGap = minForwardDistance - forwardDistance
          const speedBoost = Phaser.Math.Clamp(depthGap / minForwardDistance, 0.02, 0.12)
          speedMultiplier *= 1 + speedBoost
          topSpin *= 0.97
          changed = true
        } else if (forwardDistance > maxForwardDistance) {
          const depthGap = forwardDistance - maxForwardDistance
          const speedCut = Phaser.Math.Clamp(
            depthGap / maxForwardDistance,
            0.03,
            input.serveAttempt === 1 ? 0.14 : 0.2,
          )
          speedMultiplier *= 1 - speedCut
          topSpin += (input.serveAttempt === 1 ? 0.08 : 0.12) + input.chargedPowerRatio * 0.08
          changed = true
        }
      } else {
        const depthFromNet = Math.abs(simulation.bounceY - netY)
        const baseDepthMin = rallyProfile.targetDepthMin
        const baseDepthMax = rallyProfile.targetDepthMax
        const chargeDepthBoost =
          (input.shotType === 'slice' ? 6 : 14) * input.chargedPowerRatio
        let targetDepthMin = baseDepthMin + chargeDepthBoost
        let targetDepthMax = baseDepthMax + chargeDepthBoost
        if (input.paceActive) {
          targetDepthMin += 16
          targetDepthMax += 22
        } else if (input.safetyActive) {
          targetDepthMin -= 24
          targetDepthMax -= 16
        }
        targetDepthMax = Math.min(276, targetDepthMax)
        targetDepthMin = Math.min(targetDepthMin, targetDepthMax - 18)
        const desiredNetHeight =
          rallyProfile.desiredNetHeight + (input.paceActive ? -4 : input.safetyActive ? 4 : 0)

        if (sameSideBounce || netHeight < desiredNetHeight) {
          const netGap = sameSideBounce ? 26 : desiredNetHeight - netHeight
          const netBoost = Phaser.Math.Clamp(netGap / 94, 0.02, 0.11) * rallyProfile.correctionGain
          verticalMultiplier *= 1 + netBoost
          speedMultiplier *= 1 - netBoost * 0.07
          topSpin *= 0.95
          changed = true
        }

        if (depthFromNet < targetDepthMin) {
          const depthGap = targetDepthMin - depthFromNet
          const speedBoost = Phaser.Math.Clamp(depthGap / targetDepthMin, 0.03, 0.12) * rallyProfile.correctionGain
          speedMultiplier *= 1 + speedBoost
          if (input.shotType !== 'slice') {
            topSpin *= 0.97
          }
          changed = true
        } else if (depthFromNet > targetDepthMax) {
          const depthGap = depthFromNet - targetDepthMax
          const speedCut = Phaser.Math.Clamp(depthGap / targetDepthMax, 0.02, 0.08) * rallyProfile.correctionGain
          speedMultiplier *= 1 - speedCut
          if (input.shotType !== 'slice') {
            topSpin += 0.05
          }
          changed = true
        }
      }

      const maxSpeedMultiplier = input.isServe ? 2.18 : 1.95
      if (input.isServe) {
        speedMultiplier = Phaser.Math.Clamp(speedMultiplier, 0.76, maxSpeedMultiplier)
        verticalMultiplier = Phaser.Math.Clamp(verticalMultiplier, 0.76, 1.55)
        topSpin = Phaser.Math.Clamp(topSpin, -spinControlTuning.maxTopSpin, spinControlTuning.maxTopSpin)
      } else {
        speedMultiplier = Phaser.Math.Clamp(
          speedMultiplier,
          Math.max(0.76, baseSpeedMultiplier - rallyProfile.speedDeltaMax),
          Math.min(maxSpeedMultiplier, baseSpeedMultiplier + rallyProfile.speedDeltaMax),
        )
        verticalMultiplier = Phaser.Math.Clamp(
          verticalMultiplier,
          Math.max(0.76, baseVerticalMultiplier - rallyProfile.verticalDeltaMax),
          Math.min(1.55, baseVerticalMultiplier + rallyProfile.verticalDeltaMax),
        )
        topSpin = this.clampSpinWithIdentity(baseTopSpin, topSpin, rallyProfile.topSpinDeltaMax)
      }

      if (!changed) {
        break
      }
    }

    return {
      speedMultiplier,
      verticalMultiplier,
      topSpin,
    }
  }

  private clampSpinWithIdentity(baseTopSpin: number, candidateTopSpin: number, deltaMax: number): number {
    const clamped = Phaser.Math.Clamp(
      candidateTopSpin,
      baseTopSpin - deltaMax,
      baseTopSpin + deltaMax,
    )
    if (Math.abs(baseTopSpin) < trajectoryStabilizationTuning.preserveSpinSignThreshold) {
      return Phaser.Math.Clamp(clamped, -spinControlTuning.maxTopSpin, spinControlTuning.maxTopSpin)
    }

    if (Math.sign(clamped) === Math.sign(baseTopSpin) || Math.abs(clamped) < 0.02) {
      return Phaser.Math.Clamp(clamped, -spinControlTuning.maxTopSpin, spinControlTuning.maxTopSpin)
    }

    const preservedMagnitude = Math.max(0.06, Math.min(Math.abs(baseTopSpin) * 0.85, spinControlTuning.maxTopSpin))
    return Math.sign(baseTopSpin) * preservedMagnitude
  }

  private simulateFirstBounce(input: {
    launchY: number
    launchHeight: number
    launchDirectionY: number
    speedMultiplier: number
    verticalMultiplier: number
    topSpin: number
  }): { bounceY: number; netHeight: number | null } | null {
    const netY = worldBounds.height / 2
    const deltaSeconds = 1 / 120
    let y = input.launchY
    let height = input.launchHeight
    let velocityY = input.launchDirectionY * ballTuning.launchSpeed * input.speedMultiplier
    let velocityZ = ballTuning.launchVerticalSpeed * input.verticalMultiplier
    let topSpin = input.topSpin
    let netHeight: number | null = null

    for (let i = 0; i < 360; i += 1) {
      const previousY = y
      const previousHeight = height

      const airDragFactor = Math.max(0, 1 - ballTuning.airDragPerSecond * deltaSeconds)
      velocityY *= airDragFactor
      velocityZ -= (ballTuning.gravity + topSpin * ballTuning.topspinGravityInfluence) * deltaSeconds

      y += velocityY * deltaSeconds
      height += velocityZ * deltaSeconds

      const spinDecay = Phaser.Math.Clamp(ballTuning.spinDecayAirPerSecond * deltaSeconds, 0, 1)
      topSpin = Phaser.Math.Linear(topSpin, 0, spinDecay)

      if (netHeight === null) {
        const crossedNet = (previousY - netY) * (y - netY) <= 0 && previousY !== y
        if (crossedNet) {
          const t = (netY - previousY) / (y - previousY)
          netHeight = previousHeight + (height - previousHeight) * t
        }
      }

      if (height <= 0 && previousHeight > 0) {
        const t = previousHeight / (previousHeight - height)
        const bounceY = previousY + (y - previousY) * t
        return { bounceY, netHeight }
      }
    }

    return null
  }

  private getIncomingPressure(
    side: Side,
    ballPosition: Phaser.Math.Vector2,
    ballVelocity: Phaser.Math.Vector3,
  ): number {
    const pace = Math.sqrt(ballVelocity.x * ballVelocity.x + ballVelocity.y * ballVelocity.y)
    const pacePressure = Phaser.Math.Clamp(
      (pace - incomingPressureTuning.paceMin) /
        (incomingPressureTuning.paceMax - incomingPressureTuning.paceMin),
      0,
      1,
    )
    const netY = worldBounds.height / 2
    const baselineY = side === 'player' ? netY + courtDimensions.height / 2 : netY - courtDimensions.height / 2
    const depthRange = Math.max(40, Math.abs(baselineY - netY))
    const depthPressure = side === 'player'
      ? Phaser.Math.Clamp((ballPosition.y - netY) / depthRange, 0, 1)
      : Phaser.Math.Clamp((netY - ballPosition.y) / depthRange, 0, 1)
    const anglePressure = Phaser.Math.Clamp(
      Math.abs(ballPosition.x - worldBounds.width / 2) / (courtDimensions.singlesWidth / 2),
      0,
      1,
    )
    return Phaser.Math.Clamp(
      pacePressure * 0.42 + depthPressure * 0.34 + anglePressure * 0.24,
      0,
      1,
    ) * 0.88
  }

  private getAttackWindow(
    side: Side,
    ballPosition: Phaser.Math.Vector2,
    ballVelocity: Phaser.Math.Vector3,
    incomingPressure: number,
  ): number {
    const netY = worldBounds.height / 2
    const shortBallPressure = side === 'player'
      ? Phaser.Math.Clamp((netY + 145 - ballPosition.y) / 145, 0, 1)
      : Phaser.Math.Clamp((ballPosition.y - (netY - 145)) / 145, 0, 1)
    const centerFeed = 1 - Phaser.Math.Clamp(
      Math.abs(ballPosition.x - worldBounds.width / 2) / (courtDimensions.singlesWidth / 2),
      0,
      1,
    )
    const pace = Math.sqrt(ballVelocity.x * ballVelocity.x + ballVelocity.y * ballVelocity.y)
    const pacePressure = Phaser.Math.Clamp(
      (pace - incomingPressureTuning.paceMin) /
        (incomingPressureTuning.paceMax - incomingPressureTuning.paceMin),
      0,
      1,
    )
    const slowFeed = 1 - pacePressure

    return Phaser.Math.Clamp(
      (1 - incomingPressure) * 0.52 + shortBallPressure * 0.33 + centerFeed * 0.1 + slowFeed * 0.05,
      0,
      1,
    )
  }
}
