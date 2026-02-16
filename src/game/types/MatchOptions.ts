import type { AIDifficulty } from '../config/aiConfig'
import { audioTuning, type AudioMixState } from '../config/audioConfig'
import { defaultMatchOptions, type TrajectoryAidIntensity } from '../config/matchConfig'

export type MatchOptions = {
  difficulty: AIDifficulty
  achillesMode: boolean
  coachHints: boolean
  trajectoryAidIntensity: TrajectoryAidIntensity
  precisionMode: boolean
  debugEnabled: boolean
  audioMix: AudioMixState
}

export function createDefaultMatchOptions(): MatchOptions {
  return {
    difficulty: defaultMatchOptions.difficulty,
    achillesMode: defaultMatchOptions.achillesMode,
    coachHints: defaultMatchOptions.coachHints,
    trajectoryAidIntensity: defaultMatchOptions.trajectoryAidIntensity,
    precisionMode: defaultMatchOptions.precisionMode,
    debugEnabled: defaultMatchOptions.debugEnabled,
    audioMix: { ...audioTuning.defaultMix },
  }
}
