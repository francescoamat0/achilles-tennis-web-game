import { afterEach, describe, expect, test } from 'bun:test'
import { loadPersistedMatchOptions, persistMatchOptions } from '../src/game/persistence/matchOptionsStorage'
import { createDefaultMatchOptions } from '../src/game/types/MatchOptions'

const STORAGE_KEY = 'tennis-vibe.match-options.v1'
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')

type LocalStorageLike = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

afterEach(() => {
  restoreOriginalWindow()
})

describe('matchOptionsStorage', () => {
  test('returns defaults when window is unavailable', () => {
    removeWindow()

    const options = loadPersistedMatchOptions()
    expect(options).toEqual(createDefaultMatchOptions())
  })

  test('falls back to defaults when persisted payload is invalid JSON', () => {
    setWindowWithStorage(
      createStorage({
        [STORAGE_KEY]: '{not valid json',
      }),
    )

    const options = loadPersistedMatchOptions()
    expect(options).toEqual(createDefaultMatchOptions())
  })

  test('merges partial valid payload and clamps audio mix safely', () => {
    setWindowWithStorage(
      createStorage({
        [STORAGE_KEY]: JSON.stringify({
          difficulty: 'hard',
          coachHints: false,
          assetPackMode: 'cc0',
          audioMix: {
            master: 1.7,
            sfx: -0.3,
            ambience: 0.41,
            music: 'bad',
          },
        }),
      }),
    )

    const options = loadPersistedMatchOptions()
    const defaults = createDefaultMatchOptions()

    expect(options.difficulty).toBe('hard')
    expect(options.coachHints).toBe(false)
    expect(options.assetPackMode).toBe('cc0')
    expect(options.audioMix.master).toBe(1)
    expect(options.audioMix.sfx).toBe(0)
    expect(options.audioMix.ambience).toBe(0.41)
    expect(options.audioMix.music).toBe(defaults.audioMix.music)
    expect(options.trajectoryAidIntensity).toBe(defaults.trajectoryAidIntensity)
  })

  test('ignores invalid enum-like values and keeps defaults', () => {
    setWindowWithStorage(
      createStorage({
        [STORAGE_KEY]: JSON.stringify({
          difficulty: 'extreme',
          trajectoryAidIntensity: 'ultra',
          assetPackMode: 'broken_pack',
        }),
      }),
    )

    const options = loadPersistedMatchOptions()
    const defaults = createDefaultMatchOptions()

    expect(options.difficulty).toBe(defaults.difficulty)
    expect(options.trajectoryAidIntensity).toBe(defaults.trajectoryAidIntensity)
    expect(options.assetPackMode).toBe(defaults.assetPackMode)
  })

  test('persist ignores localStorage errors without throwing', () => {
    const throwingStorage: LocalStorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded')
      },
    }
    setWindowWithStorage(throwingStorage)

    expect(() => persistMatchOptions(createDefaultMatchOptions())).not.toThrow()
  })
})

function setWindowWithStorage(localStorage: LocalStorageLike): void {
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage },
    configurable: true,
    writable: true,
  })
}

function createStorage(initial: Record<string, string>): LocalStorageLike {
  const store = new Map(Object.entries(initial))
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value)
    },
  }
}

function removeWindow(): void {
  Reflect.deleteProperty(globalThis, 'window')
}

function restoreOriginalWindow(): void {
  if (originalWindowDescriptor) {
    Object.defineProperty(globalThis, 'window', originalWindowDescriptor)
    return
  }
  removeWindow()
}
