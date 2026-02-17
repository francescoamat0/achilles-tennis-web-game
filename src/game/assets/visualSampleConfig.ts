import type Phaser from 'phaser'

export type VisualSampleCue =
  | 'impact'
  | 'bounce'
  | 'net'
  | 'trail'
  | 'arena'
  | 'arena_decal'
  | 'crowd'
  | 'ui_panel'
  | 'ui_icon_play'
  | 'ui_icon_target'

export type VisualSampleConfig = Record<VisualSampleCue, readonly string[]>

export const visualSampleConfig: VisualSampleConfig = {
  impact: ['cc0_vfx_impact_01'],
  bounce: ['cc0_vfx_bounce_01'],
  net: ['cc0_vfx_net_01'],
  trail: ['cc0_vfx_trail_01'],
  arena: ['cc0_arena_tiles_01'],
  arena_decal: ['cc0_arena_decal_01'],
  crowd: ['cc0_arena_crowd_banner_01'],
  ui_panel: ['cc0_ui_panel_01'],
  ui_icon_play: ['cc0_ui_icon_play_01'],
  ui_icon_target: ['cc0_ui_icon_target_01'],
}

export function resolveVisualSampleKey(scene: Phaser.Scene, cue: VisualSampleCue): string | null {
  const keys = visualSampleConfig[cue]
  for (const key of keys) {
    if (scene.textures.exists(key)) {
      return key
    }
  }
  return null
}
