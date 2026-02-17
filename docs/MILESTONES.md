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
| M0 | DONE | Product reset + blueprint baseline | `GAME_BLUEPRINT.md` exists, legacy spec archived, `AGENT.md` updated, build passes, no gameplay changes |
| M1 | DONE | Architecture split | `CourtScene` orchestration-focused and behavior parity preserved |
| M2 | DONE | Ball/shot depth + layered controls | Spin/power/angle outcomes are clear and dependable |
| M3 | DONE | Fair human-like AI | AI follows reaction/commitment constraints and is tactically beatable |
| M4 | DONE | Animation and visual uplift | Character and court presentation reaches polished illustration quality |
| M5 | IN PROGRESS | Audio uplift | Rich match soundscape with coherent SFX/ambience/music |
| M6 | PLANNED | UX + onboarding polish | Menu/HUD/prompts are clear, professional, and helpful |
| M7 | PLANNED | Challenge drills | Three drills playable and integrated in loop |
| M8 | PLANNED | Tuning + hardening | Stable performance, no critical regressions, tuned defaults frozen |

## Commit Log
| Milestone | Commit SHA | Commit Message | Date | Notes |
|---|---|---|---|---|
| M0 | cfb9070 | `chore(m0): establish new blueprint for game expansion beyond MVP and archive legacy MVP specs` | 2026-02-16 | approved and committed |
| M1 | eeb1651 | `refactor(m1): extract contact, rules, and opponent AI systems from CourtScene` | 2026-02-16 | approved and committed |
| M2 | 00aa1f9 | `feat(m2): add layered shot shaping, spin feedback, and menu/pause UX refinements` | 2026-02-16 | approved and committed |
| M3 | d264a7f | `feat(m3): make opponent AI fair with commitment and recovery windows` | 2026-02-16 | approved and committed |
| M4 | 1a59c96 | `feat(m4): stabilize serve model and upgrade rally pace/depth` | 2026-02-17 | approved and committed |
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
