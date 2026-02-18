import { describe, expect, test } from 'bun:test'
import { audioTuning } from '../src/game/config/audioConfig'
import { defaultMatchOptions } from '../src/game/config/matchConfig'
import { cloneMatchOptions, createDefaultMatchOptions } from '../src/game/types/MatchOptions'

describe('MatchOptions helpers', () => {
  test('creates default options aligned with config defaults', () => {
    const options = createDefaultMatchOptions()
    expect(options.difficulty).toBe(defaultMatchOptions.difficulty)
    expect(options.achillesMode).toBe(defaultMatchOptions.achillesMode)
    expect(options.coachHints).toBe(defaultMatchOptions.coachHints)
    expect(options.trajectoryAidIntensity).toBe(defaultMatchOptions.trajectoryAidIntensity)
    expect(options.precisionMode).toBe(defaultMatchOptions.precisionMode)
    expect(options.debugEnabled).toBe(defaultMatchOptions.debugEnabled)
    expect(options.assetPackMode).toBe(defaultMatchOptions.assetPackMode)
    expect(options.audioMix).toEqual(audioTuning.defaultMix)
  })

  test('clone creates defensive copy for all nested audio mix fields', () => {
    const source = createDefaultMatchOptions()
    const cloned = cloneMatchOptions(source)

    cloned.audioMix.master = 0.12
    cloned.audioMix.sfx = 0.34
    cloned.audioMix.ambience = 0.56
    cloned.audioMix.music = 0.78

    expect(source.audioMix.master).toBe(audioTuning.defaultMix.master)
    expect(source.audioMix.sfx).toBe(audioTuning.defaultMix.sfx)
    expect(source.audioMix.ambience).toBe(audioTuning.defaultMix.ambience)
    expect(source.audioMix.music).toBe(audioTuning.defaultMix.music)

    expect(cloned.audioMix.master).toBe(0.12)
    expect(cloned.audioMix.sfx).toBe(0.34)
    expect(cloned.audioMix.ambience).toBe(0.56)
    expect(cloned.audioMix.music).toBe(0.78)
  })
})
