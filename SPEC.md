# Achilles Tennis Vibe Web (MVP)

## Goal

A fun and realistic tennis game playable in the browser on localhost. It includes a fun modality where players with Achille's tendon rupture can play against each other.
Gameplay should feel believable (timing + positioning + ball bounce) and fun, while visuals should be beautiful in a clean illustration style.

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

## Definition of Done

- You can play a short match end-to-end with either Normal or Achilles-injured mode.
- No critical console errors.
- README has: setup, run, build, controls.
