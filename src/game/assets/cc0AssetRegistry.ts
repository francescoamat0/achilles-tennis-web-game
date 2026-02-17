export type CC0AssetKind = 'audio' | 'image'
export type CC0AssetDomain = 'audio' | 'visual'

export type CC0AssetEntry = {
  key: string
  path: `/assets/cc0/${string}`
  kind: CC0AssetKind
  domain: CC0AssetDomain
}

export const cc0AssetRegistry: readonly CC0AssetEntry[] = [
  {
    key: 'cc0_sfx_serve_01',
    path: '/assets/cc0/audio/sfx/serve_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_serve_02',
    path: '/assets/cc0/audio/sfx/serve_02.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_racket_01',
    path: '/assets/cc0/audio/sfx/racket_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_racket_02',
    path: '/assets/cc0/audio/sfx/racket_02.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_bounce_01',
    path: '/assets/cc0/audio/sfx/bounce_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_bounce_02',
    path: '/assets/cc0/audio/sfx/bounce_02.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_net_01',
    path: '/assets/cc0/audio/sfx/net_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_out_01',
    path: '/assets/cc0/audio/sfx/out_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_point_01',
    path: '/assets/cc0/audio/sfx/point_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_ui_move_01',
    path: '/assets/cc0/audio/sfx/ui_move_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_ui_confirm_01',
    path: '/assets/cc0/audio/sfx/ui_confirm_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_pause_open_01',
    path: '/assets/cc0/audio/sfx/pause_open_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_sfx_pause_close_01',
    path: '/assets/cc0/audio/sfx/pause_close_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_crowd_bed_loop_01',
    path: '/assets/cc0/audio/crowd/bed_loop_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_crowd_ooh_01',
    path: '/assets/cc0/audio/crowd/ooh_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_crowd_applause_01',
    path: '/assets/cc0/audio/crowd/applause_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_crowd_cheer_01',
    path: '/assets/cc0/audio/crowd/cheer_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_music_loop_a_01',
    path: '/assets/cc0/audio/music/loop_a_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_music_loop_b_01',
    path: '/assets/cc0/audio/music/loop_b_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_music_stem_pulse_01',
    path: '/assets/cc0/audio/music/stem_pulse_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
  {
    key: 'cc0_music_stem_chime_01',
    path: '/assets/cc0/audio/music/stem_chime_01.ogg',
    kind: 'audio',
    domain: 'audio',
  },
]

export function listCC0AssetKeys(domain: CC0AssetDomain): string[] {
  return cc0AssetRegistry.filter((asset) => asset.domain === domain).map((asset) => asset.key)
}
