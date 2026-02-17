import { describe, expect, test } from 'bun:test'
import { coachTuning } from '../src/game/config/coachConfig'
import { CoachingSystem } from '../src/game/systems/CoachingSystem'

describe('CoachingSystem', () => {
  test('shows start prompt once and expires by configured duration', () => {
    const coaching = new CoachingSystem()
    const startTime = 10_000

    coaching.pushEvent({ type: 'match_start' }, startTime)
    expect(coaching.getActivePrompt(startTime)?.id).toBe('start_controls')

    coaching.pushEvent({ type: 'match_start' }, startTime + 200)
    expect(coaching.getActivePrompt(startTime + 200)?.id).toBe('start_controls')

    const expiredAt = startTime + coachTuning.firstMatchHintDurationMs + 1
    expect(coaching.getActivePrompt(expiredAt)).toBeNull()
  })

  test('prompts net-errors after threshold is reached', () => {
    const coaching = new CoachingSystem()
    const now = 30_000

    coaching.pushEvent({ type: 'net_error' }, now)
    expect(coaching.getActivePrompt(now)).toBeNull()

    coaching.pushEvent({ type: 'net_error' }, now + 100)
    expect(coaching.getActivePrompt(now + 100)?.id).toBe('net_errors')
  })

  test('suggests topspin after repeated non-topspin rally shots', () => {
    const coaching = new CoachingSystem()
    const now = 50_000

    for (let i = 0; i < coachTuning.shotVarietyRalliesThreshold; i += 1) {
      coaching.pushEvent({ type: 'shot_used', shotType: 'flat' }, now + i * 40)
    }

    expect(
      coaching.getActivePrompt(now + coachTuning.shotVarietyRalliesThreshold * 40)?.id,
    ).toBe('suggest_topspin')
  })

  test('disables and clears prompts when coaching is turned off', () => {
    const coaching = new CoachingSystem()
    const now = 70_000

    coaching.pushEvent({ type: 'serve_fault' }, now)
    expect(coaching.getActivePrompt(now)?.id).toBe('first_serve_fault')

    coaching.setEnabled(false)
    expect(coaching.getActivePrompt(now + 1)).toBeNull()

    coaching.pushEvent({ type: 'serve_fault' }, now + 2_000)
    expect(coaching.getActivePrompt(now + 2_000)).toBeNull()
  })
})
