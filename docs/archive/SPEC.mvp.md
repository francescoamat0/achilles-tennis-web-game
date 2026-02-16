# Achilles Tennis Vibe Web (MVP)

## Goal

A fun and realistic tennis game playable in the browser on localhost. It includes a fun modality where players with Achille's tendon rupture can play against each other.
Gameplay should feel believable (timing + positioning + ball bounce) and fun, while visuals should be beautiful in a clean illustration style.

## Rendering Direction (Decided)

- Engine stays `Phaser + TypeScript` (no full 3D engine migration).
- Visual target is **2.5D**:
  - gameplay simulation remains on court plane (`x,y`) plus scalar height (`z`)
  - rendering projects that data with perspective cues (foreshortening, scale, shadows, depth ordering)
- Goal is 3D-like readability and style with lower complexity and faster iteration than true 3D.

## Visual Style (IMPORTANT)

- Illustration-like look (vector / flat shading / clean outlines).
- Court, players, UI must look cohesive and polished even if simple.
- Prefer SVG / vector sprites (or procedurally drawn shapes) over random mixed assets.
- You can use real player names/likeness (eg. the famous ones in the top 10 men ATP). But not a strict requirement if hard to do.

## Must-have (MVP1)

- Phaser + TypeScript project runnable with:
  - `bun run dev` (localhost)
  - `bun run build` (production build)
- One court + net + in/out lines (everything as in a real tennis court)
- Player movement (WASD) + aim (mouse) + hit input (click/space). Ideally I would also be able to play by plugging in my Mac an Xbox-like controller (not strictly required if really complex to do; nice to have)
- Ball model:
  - 2D position (x,y) + scalar height (z) for bounce
  - bounce + net collision + out-of-bounds
- Hit model:
  - timing window (early/late/perfect) affects accuracy + power
  - shot type toggles (1/2/3): flat / topspin / slice (simplified)
- Opponent AI:
  - state machine: reposition -> prepare -> hit
  - reaction delay + controlled error rate
  - it should be possible to configure the strength of the opponent AI (eg. easy / medium / hard)
- Scoring:
  - as in a standard tennis game
  - normal set (6 games games), ad-allowed
- Debug overlay:
  - FPS, ball speed/spin, player state, AI state

## Achilles-injured Mode (VISUAL-FOCUSED)

- Primary goal is visual fun:
  - player sprite shows left Achilles injury: ankle brace + left leg non-weight-bearing + crutch(es)
  - distinct idle/move animations or at least distinct pose frames
- Gameplay impact MUST be minimal:
  - at most small changes (e.g., -5% speed, slightly slower recovery)
  - game must remain equally fun and playable

## Constraints

- If possible, use original or properly licensed assets. Prefer CC0 or self-made.
- Keep changes incremental: after each checkpoint, the game must run.
- All tunable parameters must live in `src/game/config/` (not scattered).

## Roadmap (Checkpoint Plan)

1. Phaser initialization + `CourtScene` + WASD player + basic debug overlay.
   - Validation: `bun run dev` loads court; player moves; overlay shows FPS and player position.
2. Input layer expansion: mouse aim + hit input (`click`/`space`) + input/debug visibility.
   - Validation: aim vector and hit trigger are visible in debug output and do not break movement.
3. Ball core model (`x,y,z`) + gravity + bounce damping + projected render/shadow.
   - Validation: ball arcs and bounces consistently; shadow/scale communicate height clearly.
4. Court interaction rules: net collision + in/out detection + legal bounce checks.
   - Validation: net contacts and out balls are reliably flagged with visible debug feedback.
5. Hit quality and shot types: early/late/perfect windows + flat/topspin/slice (`1/2/3`).
   - Validation: timing and shot selection produce distinct trajectory/power outcomes.
6. Opponent AI state machine (`reposition -> prepare -> hit`) with difficulty presets.
   - Validation: easy/medium/hard produce different reaction quality/error rates.
7. Tennis scoring flow with ads and set progression (first to 6 games with standard rules).
   - Validation: point/game/set transitions match standard tennis scoring behavior.
8. Achilles-injured mode visuals + minimal gameplay impact tuning.
   - Validation: injury presentation is clear (brace/crutch/pose), and playability remains high.
9. Polish + docs + stability pass.
   - Validation: no critical console errors; README includes setup/run/build/controls.

## Definition of Done

- You can play a short match end-to-end with either Normal or Achilles-injured mode.
- No critical console errors.
- README has: setup, run, build, controls.
