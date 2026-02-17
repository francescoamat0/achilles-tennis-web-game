import type { AIDifficulty } from '../config/aiConfig'
import { assetPackModes, type TrajectoryAidIntensity } from '../config/matchConfig'
import { cloneMatchOptions, createDefaultMatchOptions, type MatchOptions } from '../types/MatchOptions'

const MATCH_OPTIONS_STORAGE_KEY = 'tennis-vibe.match-options.v1'
const aiDifficulties: readonly AIDifficulty[] = ['easy', 'medium', 'hard']
const trajectoryAidLevels: readonly TrajectoryAidIntensity[] = ['off', 'normal', 'high']

export function loadPersistedMatchOptions(): MatchOptions {
  const fallback = createDefaultMatchOptions()
  if (typeof window === 'undefined') {
    return fallback
  }

  try {
    const raw = window.localStorage.getItem(MATCH_OPTIONS_STORAGE_KEY)
    if (!raw) {
      return fallback
    }
    const parsed = JSON.parse(raw) as unknown
    return sanitizePersistedMatchOptions(parsed, fallback)
  } catch {
    return fallback
  }
}

export function persistMatchOptions(options: MatchOptions): void {
  if (typeof window === 'undefined') {
    return
  }

  try {
    window.localStorage.setItem(MATCH_OPTIONS_STORAGE_KEY, JSON.stringify(options))
  } catch {
    // Ignore storage quota/private mode errors to keep gameplay uninterrupted.
  }
}

function sanitizePersistedMatchOptions(input: unknown, fallback: MatchOptions): MatchOptions {
  if (!isObject(input)) {
    return fallback
  }

  const next = cloneMatchOptions(fallback)

  if (isOneOf(input.difficulty, aiDifficulties)) {
    next.difficulty = input.difficulty
  }
  if (typeof input.achillesMode === 'boolean') {
    next.achillesMode = input.achillesMode
  }
  if (typeof input.coachHints === 'boolean') {
    next.coachHints = input.coachHints
  }
  if (isOneOf(input.trajectoryAidIntensity, trajectoryAidLevels)) {
    next.trajectoryAidIntensity = input.trajectoryAidIntensity
  }
  if (typeof input.precisionMode === 'boolean') {
    next.precisionMode = input.precisionMode
  }
  if (typeof input.debugEnabled === 'boolean') {
    next.debugEnabled = input.debugEnabled
  }
  if (isOneOf(input.assetPackMode, assetPackModes)) {
    next.assetPackMode = input.assetPackMode
  }

  if (isObject(input.audioMix)) {
    next.audioMix.master = sanitizeMixValue(input.audioMix.master, next.audioMix.master)
    next.audioMix.sfx = sanitizeMixValue(input.audioMix.sfx, next.audioMix.sfx)
    next.audioMix.ambience = sanitizeMixValue(input.audioMix.ambience, next.audioMix.ambience)
    next.audioMix.music = sanitizeMixValue(input.audioMix.music, next.audioMix.music)
  }

  return next
}

function sanitizeMixValue(input: unknown, fallback: number): number {
  if (typeof input !== 'number' || Number.isNaN(input) || !Number.isFinite(input)) {
    return fallback
  }
  return Math.min(1, Math.max(0, input))
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === 'string' && values.includes(value as T)
}
