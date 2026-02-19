export type AudioEvent =
  | 'serve_hit'
  | 'racket_hit'
  | 'ground_bounce'
  | 'net_hit'
  | 'out_call'
  | 'point_win'
  | 'ui_move'
  | 'ui_confirm'
  | 'pause_open'
  | 'pause_close'

export type AudioSide = 'player' | 'opponent'

export type AudioEventContext = {
  actor?: AudioSide
  winner?: AudioSide
  intensity?: number
}

export type AudioMixState = {
  master: number
  sfx: number
  ambience: number
  music: number
}

export const audioTuning = {
  defaultMix: {
    master: 0.85,
    sfx: 0.88,
    ambience: 0.58,
    music: 0,
  } satisfies AudioMixState,
  musicEnabled: false,
  ambiencePulseMinMs: 900,
  ambiencePulseMaxMs: 1800,
  ambienceVolumeJitter: 0.06,
  musicStepMs: 420,
  musicPadGain: 0.055,
  musicLeadGain: 0.075,
  musicScaleHz: [174.61, 196, 220, 246.94, 293.66, 329.63, 392] as const,
  musicProgression: [
    [0, 2, 4],
    [1, 3, 5],
    [0, 2, 5],
    [2, 4, 6],
  ] as const,
  musicLeadPattern: [0, 2, 4, 2, 1, 3, 5, 3] as const,
  sampleCrowdBedBaseVolume: 0.168,
  sampleCrowdReactionBaseVolume: 0.119,
  sampleMusicLoopBaseVolume: 0.38,
  sampleMusicStemBaseVolume: 0.24,
  sampleMusicStemMinMs: 5400,
  sampleMusicStemMaxMs: 9400,
  sampleMusicLoopSwapMinMs: 15000,
  sampleMusicLoopSwapMaxMs: 26000,
  impactIntensityCurve: 0.78,
  serveImpactGainMax: 1.65,
  racketImpactGainMax: 1.42,
  bounceImpactGainMax: 1.32,
  serveNoiseGainMax: 0.085,
  racketNoiseGainMax: 0.062,
}

export const audioEventProfile: Record<
  AudioEvent,
  { frequency: number; durationMs: number; gain: number; type: OscillatorType }
> = {
  serve_hit: { frequency: 182, durationMs: 64, gain: 0.4, type: 'triangle' },
  racket_hit: { frequency: 224, durationMs: 52, gain: 0.34, type: 'triangle' },
  ground_bounce: { frequency: 142, durationMs: 40, gain: 0.25, type: 'sine' },
  net_hit: { frequency: 118, durationMs: 90, gain: 0.32, type: 'square' },
  out_call: { frequency: 268, durationMs: 140, gain: 0.24, type: 'sawtooth' },
  point_win: { frequency: 312, durationMs: 190, gain: 0.28, type: 'triangle' },
  ui_move: { frequency: 420, durationMs: 30, gain: 0.16, type: 'square' },
  ui_confirm: { frequency: 500, durationMs: 52, gain: 0.2, type: 'triangle' },
  pause_open: { frequency: 260, durationMs: 70, gain: 0.2, type: 'sine' },
  pause_close: { frequency: 230, durationMs: 70, gain: 0.18, type: 'sine' },
}
