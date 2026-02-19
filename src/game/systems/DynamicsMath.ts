import { ballTuning } from '../config/ballConfig'
import {
  advancedShotTuning,
  incomingPressureTuning,
  shotPressureResponseTuning,
  shotSpinTuning,
  spinControlTuning,
  type ShotType,
} from '../config/shotConfig'
import type { Side } from './ScoringSystem'

export type EffectiveIncomingPressureInput = {
  physicalIncomingPressure: number
  incomingShotQuality: number
  receiverPressureResistance: number
}

export type EffectiveIncomingPressureContext = {
  blendedIncomingPressure: number
  effectiveIncomingPressure: number
  activatedPressure: number
}

export type SpinStateInput = {
  side: Side
  shotType: ShotType
  isServe: boolean
  spinBias: number
  chargedPowerRatio: number
  paceActive: boolean
  safetyActive: boolean
}

export type SpinState = {
  topSpin: number
  sideSpin: number
}

export type ForcedDefensiveChanceInput = {
  effectiveIncomingPressure: number
  activatedPressure: number
  runPenalty: number
  stretchPenalty: number
  forcedDefensiveMaxChance: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function computeEffectiveIncomingPressureContext(
  input: EffectiveIncomingPressureInput,
): EffectiveIncomingPressureContext {
  const highQualityBoost = clamp(
    (input.incomingShotQuality - shotPressureResponseTuning.highQualityBoostStart) /
      (1 - shotPressureResponseTuning.highQualityBoostStart),
    0,
    1,
  ) * shotPressureResponseTuning.highQualityBoostMax
  const blendedIncomingPressure = clamp(
    input.physicalIncomingPressure * shotPressureResponseTuning.physicalWeight +
      input.incomingShotQuality * shotPressureResponseTuning.qualityWeight +
      highQualityBoost,
    0,
    1,
  )
  const curvedIncomingPressure = clamp(Math.pow(blendedIncomingPressure, 0.84), 0, 1)
  const effectiveIncomingPressure = clamp(
    curvedIncomingPressure * input.receiverPressureResistance,
    0,
    1,
  )
  const activatedPressure = clamp(
    (effectiveIncomingPressure - incomingPressureTuning.pressureActivationStart) /
      (1 - incomingPressureTuning.pressureActivationStart),
    0,
    1,
  )

  return {
    blendedIncomingPressure,
    effectiveIncomingPressure,
    activatedPressure,
  }
}

export function computeForcedDefensiveChance(input: ForcedDefensiveChanceInput): number {
  return clamp(
    Math.pow(
      input.effectiveIncomingPressure,
      shotPressureResponseTuning.forcedDefensivePressureExponent,
    ) *
      input.forcedDefensiveMaxChance +
      shotPressureResponseTuning.forcedDefensiveBaseMax *
        input.activatedPressure *
        (0.85 + (input.runPenalty + input.stretchPenalty) * 1.8),
    0,
    0.62,
  )
}

export function computeChargedPowerRatio(manualPowerMultiplier: number): number {
  const clampedManualPower = clamp(manualPowerMultiplier, 0.86, 1.26)
  return clamp((clampedManualPower - 1) / 0.26, 0, 1)
}

export function computeServeManualPowerMultiplier(chargedPowerRatio: number): number {
  const serveChargeCurve = clamp(Math.pow(chargedPowerRatio, 0.78), 0, 1)
  return 0.94 + (1.46 - 0.94) * serveChargeCurve
}

export function computeSpinState(input: SpinStateInput): SpinState {
  const spinProfile = shotSpinTuning[input.shotType]
  const clampedSpinBias = clamp(
    input.spinBias,
    -advancedShotTuning.maxSpinBias,
    advancedShotTuning.maxSpinBias,
  )

  let topSpin = spinProfile.baseTopSpin + clampedSpinBias * spinProfile.spinBiasTopSpinInfluence
  if (input.isServe) {
    topSpin *= spinControlTuning.serveTopSpinScale
    if (input.shotType === 'slice') {
      topSpin = spinControlTuning.serveSliceTopSpin
    } else if (input.shotType === 'flat') {
      topSpin = Math.max(topSpin, 0.32 + input.chargedPowerRatio * 0.18)
    }
  } else if (input.shotType !== 'slice') {
    topSpin += input.chargedPowerRatio * 0.24
  }

  if (input.paceActive) {
    topSpin *= spinControlTuning.paceTopSpinMultiplier
  } else if (input.safetyActive) {
    topSpin *= advancedShotTuning.safetySpinMultiplier
  }
  topSpin = clamp(topSpin, -spinControlTuning.maxTopSpin, spinControlTuning.maxTopSpin)

  let sideSpin = 0
  if (input.isServe && input.shotType === 'slice') {
    sideSpin = input.side === 'player' ? -spinControlTuning.serveSliceSideSpin : spinControlTuning.serveSliceSideSpin
  }

  return { topSpin, sideSpin }
}

export function computePostBouncePaceMultiplier(speedMultiplier: number, topSpin: number): number {
  const bounceSpeedMultiplier = clamp(
    1 + topSpin * ballTuning.topspinBounceSpeedFactor,
    0.72,
    1.28,
  )
  return speedMultiplier * bounceSpeedMultiplier
}
