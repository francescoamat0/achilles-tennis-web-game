# Milestone Tracker

This tracker is the execution log for the roadmap defined in `docs/GAME_BLUEPRINT.md`.

Workflow rules:
1. Implement one milestone at a time.
2. Validate locally.
3. Review together.
4. Commit only after explicit approval.
5. Use one commit per approved milestone.

## Status Key
- `PLANNED`: not started
- `IN PROGRESS`: implementation running
- `REVIEW`: ready for user review
- `DONE`: approved and committed

## Milestone Board
| Milestone | Status | Goal | Acceptance Criteria |
|---|---|---|---|
| M0 | REVIEW | Product reset + blueprint baseline | `GAME_BLUEPRINT.md` exists, legacy spec archived, `AGENT.md` updated, build passes, no gameplay changes |
| M1 | PLANNED | Architecture split | `CourtScene` orchestration-focused and behavior parity preserved |
| M2 | PLANNED | Ball/shot depth + layered controls | Spin/power/angle outcomes are clear and dependable |
| M3 | PLANNED | Fair human-like AI | AI follows reaction/commitment constraints and is tactically beatable |
| M4 | PLANNED | Animation and visual uplift | Character and court presentation reaches polished illustration quality |
| M5 | PLANNED | Audio uplift | Rich match soundscape with coherent SFX/ambience/music |
| M6 | PLANNED | UX + onboarding polish | Menu/HUD/prompts are clear, professional, and helpful |
| M7 | PLANNED | Challenge drills | Three drills playable and integrated in loop |
| M8 | PLANNED | Tuning + hardening | Stable performance, no critical regressions, tuned defaults frozen |

## Commit Log
| Milestone | Commit SHA | Commit Message | Date | Notes |
|---|---|---|---|---|
| M0 | _pending_ | `chore(m0): establish game blueprint and archive legacy MVP spec` | _pending_ | awaiting review/approval |
| M1 | _pending_ | _pending_ | _pending_ | |
| M2 | _pending_ | _pending_ | _pending_ | |
| M3 | _pending_ | _pending_ | _pending_ | |
| M4 | _pending_ | _pending_ | _pending_ | |
| M5 | _pending_ | _pending_ | _pending_ | |
| M6 | _pending_ | _pending_ | _pending_ | |
| M7 | _pending_ | _pending_ | _pending_ | |
| M8 | _pending_ | _pending_ | _pending_ | |

## Review Checklist Template
- [ ] scope limited to current milestone
- [ ] build passes (`bun run build`)
- [ ] no out-of-scope gameplay regressions
- [ ] review pack delivered
- [ ] approval received before commit
