export type VisualSampleCue = 'impact' | 'bounce' | 'net' | 'trail' | 'arena' | 'crowd' | 'ui_panel' | 'ui_icon'

export type VisualSampleConfig = Record<VisualSampleCue, readonly string[]>

export const visualSampleConfig: VisualSampleConfig = {
  impact: [],
  bounce: [],
  net: [],
  trail: [],
  arena: [],
  crowd: [],
  ui_panel: [],
  ui_icon: [],
}
