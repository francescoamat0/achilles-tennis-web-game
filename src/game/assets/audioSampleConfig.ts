import type { AudioEvent } from '../config/audioConfig'

export type AudioSampleConfig = Record<AudioEvent, readonly string[]>

export const audioSampleConfig: AudioSampleConfig = {
  serve_hit: [],
  racket_hit: [],
  ground_bounce: [],
  net_hit: [],
  out_call: [],
  point_win: [],
  ui_move: [],
  ui_confirm: [],
  pause_open: [],
  pause_close: [],
}
