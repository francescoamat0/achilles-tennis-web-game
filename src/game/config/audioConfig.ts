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
    music: 0.44,
  } satisfies AudioMixState,
  ambiencePulseMs: 2400,
  ambienceVolumeJitter: 0.06,
  musicPulseMs: 3200,
}

export const audioEventProfile: Record<
  AudioEvent,
  { frequency: number; durationMs: number; gain: number; type: OscillatorType }
> = {
  serve_hit: { frequency: 178, durationMs: 62, gain: 0.35, type: 'triangle' },
  racket_hit: { frequency: 220, durationMs: 50, gain: 0.3, type: 'triangle' },
  ground_bounce: { frequency: 142, durationMs: 40, gain: 0.25, type: 'sine' },
  net_hit: { frequency: 118, durationMs: 90, gain: 0.32, type: 'square' },
  out_call: { frequency: 268, durationMs: 140, gain: 0.22, type: 'sawtooth' },
  point_win: { frequency: 312, durationMs: 190, gain: 0.26, type: 'triangle' },
  ui_move: { frequency: 420, durationMs: 30, gain: 0.16, type: 'square' },
  ui_confirm: { frequency: 500, durationMs: 52, gain: 0.2, type: 'triangle' },
  pause_open: { frequency: 260, durationMs: 70, gain: 0.2, type: 'sine' },
  pause_close: { frequency: 230, durationMs: 70, gain: 0.18, type: 'sine' },
}
