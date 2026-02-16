export type CoachPromptId =
  | 'start_controls'
  | 'first_serve_fault'
  | 'net_errors'
  | 'timing_early'
  | 'timing_late'
  | 'suggest_topspin'

export const coachTuning = {
  enabledByDefault: true,
  firstMatchHintDurationMs: 4600,
  promptDurationMs: 2600,
  promptCooldownMs: 1800,
  netErrorThreshold: 2,
  timingMistakeThreshold: 2,
  shotVarietyRalliesThreshold: 5,
  promptMaxQueueSize: 4,
} as const

export const coachPromptCopy: Record<CoachPromptId, string> = {
  start_controls:
    'Move WASD / Left stick. Hold click or RT to charge, release to hit. 1/2/3 or X/Y/B: flat, topspin, slice. Q backspin bias, E topspin bias, SHIFT adds pace, CTRL adds safety.',
  first_serve_fault: 'Serve fault: use a little less power and target deeper in the service box.',
  net_errors: 'Net errors detected: add lift with topspin (2 or Y).',
  timing_early: 'You are contacting too early. Wait a split-second longer.',
  timing_late: 'You are contacting too late. Start the swing earlier.',
  suggest_topspin: 'Try topspin for a safer, higher-margin rally ball.',
}
