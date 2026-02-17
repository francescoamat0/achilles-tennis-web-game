import type { AudioEvent } from '../config/audioConfig'

export type AudioSampleConfig = {
  sfx: Record<AudioEvent, readonly string[]>
  crowd: {
    bedLoop: readonly string[]
    ooh: readonly string[]
    applause: readonly string[]
    cheer: readonly string[]
  }
  music: {
    loops: readonly string[]
    stems: readonly string[]
  }
}

export const audioSampleConfig: AudioSampleConfig = {
  sfx: {
    serve_hit: ['cc0_sfx_serve_01', 'cc0_sfx_serve_02'],
    racket_hit: ['cc0_sfx_racket_01', 'cc0_sfx_racket_02'],
    ground_bounce: ['cc0_sfx_bounce_01', 'cc0_sfx_bounce_02'],
    net_hit: ['cc0_sfx_net_01'],
    out_call: ['cc0_sfx_out_01'],
    point_win: ['cc0_sfx_point_01'],
    ui_move: ['cc0_sfx_ui_move_01'],
    ui_confirm: ['cc0_sfx_ui_confirm_01'],
    pause_open: ['cc0_sfx_pause_open_01'],
    pause_close: ['cc0_sfx_pause_close_01'],
  },
  crowd: {
    bedLoop: ['cc0_crowd_bed_loop_01'],
    ooh: ['cc0_crowd_ooh_01'],
    applause: ['cc0_crowd_applause_01'],
    cheer: ['cc0_crowd_cheer_01'],
  },
  music: {
    loops: ['cc0_music_loop_a_01', 'cc0_music_loop_b_01'],
    stems: ['cc0_music_stem_pulse_01', 'cc0_music_stem_chime_01'],
  },
}
