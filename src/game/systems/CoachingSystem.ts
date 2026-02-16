import { coachPromptCopy, coachTuning, type CoachPromptId } from '../config/coachConfig'
import type { ShotType, TimingQuality } from '../config/shotConfig'

export type CoachingEvent =
  | { type: 'match_start' }
  | { type: 'serve_fault' }
  | { type: 'net_error' }
  | { type: 'timing'; quality: TimingQuality }
  | { type: 'shot_used'; shotType: ShotType }
  | { type: 'point_reset' }

export type CoachPrompt = {
  id: CoachPromptId
  text: string
  createdAtMs: number
  expiresAtMs: number
}

export class CoachingSystem {
  private enabled: boolean = coachTuning.enabledByDefault
  private activePrompt: CoachPrompt | null = null
  private lastPromptMs = -99999
  private netErrorCount = 0
  private earlyCount = 0
  private lateCount = 0
  private rallyShotCount = 0
  private rallyTopspinCount = 0
  private startHintShown = false

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (!enabled) {
      this.activePrompt = null
    }
  }

  public pushEvent(event: CoachingEvent, nowMs: number): void {
    if (!this.enabled) {
      return
    }

    switch (event.type) {
      case 'match_start':
        if (!this.startHintShown) {
          this.startHintShown = true
          this.showPrompt('start_controls', nowMs, coachTuning.firstMatchHintDurationMs)
        }
        return
      case 'serve_fault':
        this.showPrompt('first_serve_fault', nowMs)
        return
      case 'net_error':
        this.netErrorCount += 1
        if (this.netErrorCount >= coachTuning.netErrorThreshold) {
          this.netErrorCount = 0
          this.showPrompt('net_errors', nowMs)
        }
        return
      case 'timing':
        if (event.quality === 'early') {
          this.earlyCount += 1
          this.lateCount = Math.max(0, this.lateCount - 1)
          if (this.earlyCount >= coachTuning.timingMistakeThreshold) {
            this.earlyCount = 0
            this.showPrompt('timing_early', nowMs)
          }
        } else if (event.quality === 'late') {
          this.lateCount += 1
          this.earlyCount = Math.max(0, this.earlyCount - 1)
          if (this.lateCount >= coachTuning.timingMistakeThreshold) {
            this.lateCount = 0
            this.showPrompt('timing_late', nowMs)
          }
        }
        return
      case 'shot_used':
        this.rallyShotCount += 1
        if (event.shotType === 'topspin') {
          this.rallyTopspinCount += 1
        }
        if (
          this.rallyShotCount >= coachTuning.shotVarietyRalliesThreshold &&
          this.rallyTopspinCount === 0
        ) {
          this.rallyShotCount = 0
          this.showPrompt('suggest_topspin', nowMs)
        }
        return
      case 'point_reset':
        this.rallyShotCount = 0
        this.rallyTopspinCount = 0
        return
    }
  }

  public getActivePrompt(nowMs: number): CoachPrompt | null {
    if (!this.enabled || !this.activePrompt) {
      return null
    }

    if (nowMs >= this.activePrompt.expiresAtMs) {
      this.activePrompt = null
      return null
    }

    return this.activePrompt
  }

  private showPrompt(id: CoachPromptId, nowMs: number, customDurationMs?: number): void {
    if (nowMs - this.lastPromptMs < coachTuning.promptCooldownMs) {
      return
    }

    const duration = customDurationMs ?? coachTuning.promptDurationMs
    this.activePrompt = {
      id,
      text: coachPromptCopy[id],
      createdAtMs: nowMs,
      expiresAtMs: nowMs + duration,
    }
    this.lastPromptMs = nowMs
  }
}
