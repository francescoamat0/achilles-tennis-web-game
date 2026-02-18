# Broken Achilles' - Game Blueprint

## 1. Purpose
This document is the canonical product and technical direction for the game.
It replaces the original MVP spec and is the required source of truth for planning and implementation decisions.

## 2. Product Vision
Build an illustration-style tennis game that is:
- fun and addictive in short and long sessions
- tactically rich with realistic-feeling shot outcomes
- easy to start and deep to master
- polished in visuals, animation, audio, and UX

Theme identity:
- "Broken Achilles'" remains a distinctive character and presentation concept
- injury treatment is visual flavor in this phase, not a gameplay handicap

## 3. Target Experience
Players should feel:
- immediate control and responsiveness
- clear difference between smart and poor shot decisions
- fair challenge against AI that looks human, not scripted or omniscient
- premium broadcast-style presentation with a cohesive illustration look

Primary platform for this phase:
- desktop web, keyboard + mouse first
- gamepad support maintained as secondary

## 4. Core Pillars
1. Hybrid Sim-Arcade
- Realistic shot intent and court dynamics, with forgiving readability and input support.

2. Layered Controls
- Base controls are simple.
- Advanced control layers are optional and reward mastery.

3. Fair, Human-Like AI
- AI follows reaction and movement constraints and can be outplayed by quality shots.

4. Premium Illustration Broadcast
- Cohesive art direction, readable court action, and polished match presentation.

## 5. Control Model
Baseline controls (always available):
- Move: `W/A/S/D`
- Aim: mouse position
- Hit: click-hold release or `SPACE` tap
- Shot family: `1` flat, `2` topspin, `3` slice
- Pause: `ESC`

Advanced layered controls (M2+ target):
- Spin intensity shaping: optional modifier keys (`Q`/`E`)
- Pace risk/reward shaping: optional modifier (`SHIFT`)
- Safety/net-clearance shaping: optional modifier (`CTRL`)

Design rule:
- If advanced modifiers are not used, players still get meaningful shot variety from timing + shot family.

## 6. Gameplay Systems Map and Ownership
System ownership boundaries for M1+:

| System | Owns | Inputs | Outputs |
|---|---|---|---|
| `CourtScene` (orchestrator) | lifecycle + update order + scene wiring | frame time, input snapshot | system calls only (no deep gameplay logic) |
| `InputMappingSystem` | device mapping and normalized frame input | keyboard/mouse/gamepad | `FrameInputState` |
| `ContactSystem` | strike timing, jitter/error, launch intent | actor state, ball state, shot intent | `ContactResult` |
| `BallisticsSystem` | in-flight physics, spin, bounce, drag | launch state, delta time | deterministic `BallState` |
| `RulesEngine` | serve/rally legality and point outcomes | ball events + rally state | point/rule events |
| `AIPlannerSystem` | tactical intent and target selection | score context + world snapshot | AI intent plan |
| `AIExecutionSystem` | footwork + timing + commitment constraints | AI plan + state | movement/hit commands |
| `AnimationSystem` | pose/state transitions and timing | entity state + action flags | sprite/animation state |
| `FXSystem` | impact, bounce, trails, crowd moment FX | gameplay events | visual effects |
| `AudioSystem` | SFX/music/ambience mixing and triggering | gameplay + UI events | audio playback |
| `CoachingSystem` | contextual hints and onboarding prompts | player mistake/usage events | prompt content |
| `TelemetrySystem` | local tuning data collection/export | match and rally events | local metrics snapshots/export |

Boundary rule:
- gameplay rules and simulation must not be implemented directly inside scene rendering code.

## 7. Match and Mode Scope
Primary mode set for this phase:
- Quick Match (single-player, classic set to 6 default)
- Challenge Drills (short focused skill loops): Serve Targets, Rally Consistency, Passing Pressure

Out of scope for this phase:
- online multiplayer
- mobile web parity redesign
- full progression/career mode
- external analytics pipelines

## 8. Balancing and Local Telemetry Strategy
Telemetry is local-only and tuning-focused.

Collect:
- shot type, timing quality, spin profile, landing zone
- rally length, error causes, point outcomes
- serve fault patterns and difficulty-level performance

Use:
- landing/error heatmaps
- rally-length distribution by difficulty
- shot-variety usage trends

Policy:
- no remote tracking in this phase
- optional local export for tuning analysis

## 9. Asset Policy
Allowed:
- original in-repo assets
- optional CC0 assets with attribution notes in docs when needed

Not assumed:
- paid/commercial packs

Style requirements:
- cohesive illustration direction across court, characters, UI, and VFX
- avoid mixed/contradictory art styles

## 10. Milestone Roadmap and Completion Gates
| Milestone | Goal | Completion Gate |
|---|---|---|
| M0 | Product reset and documentation baseline | Blueprint is canonical, legacy MVP spec archived, build passes, no gameplay changes |
| M1 | Architecture split around simulation/rules/AI/presentation boundaries | `CourtScene` reduced to orchestration, playable parity maintained |
| M2 | Deeper ball/shot model with layered controls | Topspin/flat/slice and power/angle choices produce clear, reliable differences |
| M3 | Human-constrained fair AI | AI can be tactically outplayed; no omniscient recovery behavior |
| M4 | Animation and visual quality uplift | Character movement/hits and court presentation read as polished and intentional |
| M5 | Audio production uplift | Match audio feels rich and coherent (SFX + ambience + music) |
| M6 | UX polish and onboarding clarity | Menu, HUD, and prompts support fast learning and clean readability |
| M7 | Challenge drills integration | Drills playable, replayable, and connected to quick-match loop |
| M8 | Tuning, hardening, release candidate | Stable performance, no critical gameplay regressions, finalized tuning defaults |

Execution sequencing note (February 18, 2026):
- M7 is intentionally deferred.
- M8 is brought forward to prioritize hardening and release readiness.
- M7 can be resumed after M8.

## 11. Success Criteria for This Phase
- Players can complete enjoyable full matches with meaningful tactical variance.
- Control complexity scales from beginner to advanced without blocking baseline fun.
- AI difficulty tiers feel fair and distinct.
- Presentation quality is cohesive and professional.

## 12. Governance
- This file is the required blueprint for all future milestones.
- Changes to scope, pillars, controls, or milestone gates must be reflected here before implementation changes proceed.
