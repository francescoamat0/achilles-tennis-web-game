import { describe, expect, test } from 'bun:test'
import { audioTuning } from '../src/game/config/audioConfig'
import { cloneMatchOptions, createDefaultMatchOptions } from '../src/game/types/MatchOptions'

describe('MatchOptions helpers', () => {
  test('creates default options with default audio mix', () => {
    const options = createDefaultMatchOptions()
    expect(options.difficulty).toBe('medium')
    expect(options.achillesMode).toBe(true)
    expect(options.assetPackMode).toBe('legacy')
    expect(options.audioMix).toEqual(audioTuning.defaultMix)
  })

  test('clone creates defensive copy for nested mix object', () => {
    const source = createDefaultMatchOptions()
    const cloned = cloneMatchOptions(source)

    cloned.audioMix.master = 0.12
    expect(source.audioMix.master).toBe(audioTuning.defaultMix.master)
    expect(cloned.audioMix.master).toBe(0.12)
  })
})
