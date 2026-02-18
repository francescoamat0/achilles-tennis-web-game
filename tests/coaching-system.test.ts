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

  test('respects prompt cooldown and suppresses prompt spam', () => {
    const coaching = new CoachingSystem()
    const now = 40_000

    coaching.pushEvent({ type: 'serve_fault' }, now)
    expect(coaching.getActivePrompt(now)?.id).toBe('first_serve_fault')

    coaching.pushEvent({ type: 'net_error' }, now + 100)
    coaching.pushEvent({ type: 'net_error' }, now + 120)
    expect(coaching.getActivePrompt(now + 120)?.id).toBe('first_serve_fault')

    const afterCooldown = now + coachTuning.promptCooldownMs + 10
    coaching.pushEvent({ type: 'net_error' }, afterCooldown)
    coaching.pushEvent({ type: 'net_error' }, afterCooldown + 20)
    expect(coaching.getActivePrompt(afterCooldown + 20)?.id).toBe('net_errors')
  })

  test('triggers early and late timing prompts after thresholds', () => {
    const coaching = new CoachingSystem()
    const now = 90_000

    coaching.pushEvent({ type: 'timing', quality: 'early' }, now)
    expect(coaching.getActivePrompt(now)).toBeNull()

    coaching.pushEvent({ type: 'timing', quality: 'early' }, now + 50)
    expect(coaching.getActivePrompt(now + 50)?.id).toBe('timing_early')

    const lateWindow = now + coachTuning.promptCooldownMs + 100
    coaching.pushEvent({ type: 'timing', quality: 'late' }, lateWindow)
    coaching.pushEvent({ type: 'timing', quality: 'late' }, lateWindow + 40)
    expect(coaching.getActivePrompt(lateWindow + 40)?.id).toBe('timing_late')
  })

  test('reduces opposite timing counter so mixed mistakes do not trigger early prompt too soon', () => {
    const coaching = new CoachingSystem()
    const now = 110_000

    coaching.pushEvent({ type: 'timing', quality: 'early' }, now)
    coaching.pushEvent({ type: 'timing', quality: 'late' }, now + 20)
    coaching.pushEvent({ type: 'timing', quality: 'early' }, now + 40)
    expect(coaching.getActivePrompt(now + 40)).toBeNull()

    coaching.pushEvent({ type: 'timing', quality: 'early' }, now + 60)
    expect(coaching.getActivePrompt(now + 60)?.id).toBe('timing_early')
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

  test('point_reset clears rally counters before shot-variety prompt threshold', () => {
    const coaching = new CoachingSystem()
    const now = 130_000

    for (let i = 0; i < coachTuning.shotVarietyRalliesThreshold - 1; i += 1) {
      coaching.pushEvent({ type: 'shot_used', shotType: 'flat' }, now + i * 20)
    }
    coaching.pushEvent({ type: 'point_reset' }, now + 200)

    for (let i = 0; i < coachTuning.shotVarietyRalliesThreshold - 1; i += 1) {
      coaching.pushEvent({ type: 'shot_used', shotType: 'flat' }, now + 260 + i * 20)
    }
    expect(coaching.getActivePrompt(now + 500)).toBeNull()

    coaching.pushEvent({ type: 'shot_used', shotType: 'flat' }, now + 520)
    expect(coaching.getActivePrompt(now + 520)?.id).toBe('suggest_topspin')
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

  test('re-enables coaching prompt flow after being turned back on', () => {
    const coaching = new CoachingSystem()
    const now = 150_000

    coaching.setEnabled(false)
    coaching.pushEvent({ type: 'serve_fault' }, now)
    expect(coaching.getActivePrompt(now)).toBeNull()

    coaching.setEnabled(true)
    coaching.pushEvent({ type: 'serve_fault' }, now + 10)
    expect(coaching.getActivePrompt(now + 10)?.id).toBe('first_serve_fault')
  })

  test('allows internal prompt helper to set active prompt state', () => {
    const coaching = new CoachingSystem() as unknown as {
      showPrompt: (id: string, nowMs: number, customDurationMs?: number) => void
      getActivePrompt: (nowMs: number) => { id: string } | null
    }
    const now = 170_000

    coaching.showPrompt('timing_late', now, 200)
    expect(coaching.getActivePrompt(now)?.id).toBe('timing_late')
  })
})
