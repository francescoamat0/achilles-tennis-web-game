import { describe, expect, test } from 'bun:test'
import { aiDifficultyTuning } from '../src/game/config/aiConfig'
import { shotTypeTuning } from '../src/game/config/shotConfig'
import {
  computeChargedPowerRatio,
  computeEffectiveIncomingPressureContext,
  computeForcedDefensiveChance,
  computePostBouncePaceMultiplier,
  computeSpinState,
} from '../src/game/systems/DynamicsMath'

describe('DynamicsMath', () => {
  test('higher incoming shot quality increases effective incoming pressure at same physical pressure', () => {
    const lowQuality = computeEffectiveIncomingPressureContext({
      physicalIncomingPressure: 0.56,
      incomingShotQuality: 0.22,
      receiverPressureResistance: 1,
    })
    const highQuality = computeEffectiveIncomingPressureContext({
      physicalIncomingPressure: 0.56,
      incomingShotQuality: 0.9,
      receiverPressureResistance: 1,
    })

    expect(highQuality.effectiveIncomingPressure).toBeGreaterThan(lowQuality.effectiveIncomingPressure)
    expect(highQuality.activatedPressure).toBeGreaterThan(lowQuality.activatedPressure)
  })

  test('easy difficulty amplifies pressure penalties more than hard at equal incoming context', () => {
    const sharedInput = {
      physicalIncomingPressure: 0.62,
      incomingShotQuality: 0.84,
    }
    const easyPressure = computeEffectiveIncomingPressureContext({
      ...sharedInput,
      receiverPressureResistance: aiDifficultyTuning.easy.pressureResponseMultiplier,
    })
    const hardPressure = computeEffectiveIncomingPressureContext({
      ...sharedInput,
      receiverPressureResistance: aiDifficultyTuning.hard.pressureResponseMultiplier,
    })

    expect(easyPressure.effectiveIncomingPressure).toBeGreaterThan(hardPressure.effectiveIncomingPressure)
    expect(easyPressure.activatedPressure).toBeGreaterThan(hardPressure.activatedPressure)
  })

  test('forced defensive chance increases with both incoming pressure and off-balance penalties', () => {
    const lowPressureContext = computeEffectiveIncomingPressureContext({
      physicalIncomingPressure: 0.28,
      incomingShotQuality: 0.2,
      receiverPressureResistance: 1,
    })
    const highPressureContext = computeEffectiveIncomingPressureContext({
      physicalIncomingPressure: 0.86,
      incomingShotQuality: 0.94,
      receiverPressureResistance: 1,
    })

    const lowPressureChance = computeForcedDefensiveChance({
      effectiveIncomingPressure: lowPressureContext.effectiveIncomingPressure,
      activatedPressure: lowPressureContext.activatedPressure,
      runPenalty: 0.04,
      stretchPenalty: 0.04,
      forcedDefensiveMaxChance: 0.14,
    })
    const highPressureChance = computeForcedDefensiveChance({
      effectiveIncomingPressure: highPressureContext.effectiveIncomingPressure,
      activatedPressure: highPressureContext.activatedPressure,
      runPenalty: 0.04,
      stretchPenalty: 0.04,
      forcedDefensiveMaxChance: 0.14,
    })

    const balancedChance = computeForcedDefensiveChance({
      effectiveIncomingPressure: highPressureContext.effectiveIncomingPressure,
      activatedPressure: highPressureContext.activatedPressure,
      runPenalty: 0,
      stretchPenalty: 0,
      forcedDefensiveMaxChance: 0.14,
    })
    const offBalanceChance = computeForcedDefensiveChance({
      effectiveIncomingPressure: highPressureContext.effectiveIncomingPressure,
      activatedPressure: highPressureContext.activatedPressure,
      runPenalty: 0.16,
      stretchPenalty: 0.2,
      forcedDefensiveMaxChance: 0.14,
    })

    expect(highPressureChance).toBeGreaterThan(lowPressureChance)
    expect(offBalanceChance).toBeGreaterThan(balancedChance)
  })

  test('charged topspin produces stronger post-bounce pace than neutral flat across charge levels', () => {
    const neutralFlatSpin = computeSpinState({
      side: 'player',
      shotType: 'flat',
      isServe: false,
      spinBias: 0,
      chargedPowerRatio: computeChargedPowerRatio(1),
      paceActive: false,
      safetyActive: false,
    })
    const neutralFlatPostBouncePace = computePostBouncePaceMultiplier(
      shotTypeTuning.flat.speedMultiplier,
      neutralFlatSpin.topSpin,
    )

    const chargedManualPowers = [1.06, 1.12, 1.18, 1.24]
    for (const manualPower of chargedManualPowers) {
      const topspinSpin = computeSpinState({
        side: 'player',
        shotType: 'topspin',
        isServe: false,
        spinBias: 0,
        chargedPowerRatio: computeChargedPowerRatio(manualPower),
        paceActive: false,
        safetyActive: false,
      })
      const topspinPostBouncePace = computePostBouncePaceMultiplier(
        shotTypeTuning.topspin.speedMultiplier * manualPower,
        topspinSpin.topSpin,
      )

      expect(topspinPostBouncePace).toBeGreaterThan(neutralFlatPostBouncePace)
    }
  })
})
