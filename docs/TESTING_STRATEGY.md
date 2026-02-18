# Testing Strategy (Lean 80/20 - Phase 1)

This phase prioritizes high-signal regression protection with fast runtime.

## Command Matrix

```bash
bun run test:unit
bun run test:integration
bun run test:typecheck
bun run test:coverage:core
bun run test:gate
```

- `test:unit`: runs top-level unit tests in `tests/*.test.ts`.
- `test:integration`: runs lean integration checks in `tests/integration/*.integration.test.ts`.
- `test:typecheck`: strict TypeScript check for `src/` and `tests/`.
- `test:coverage:core`: generates coverage and enforces thresholds for selected core files.
- `test:gate`: fast local gate for routine iteration.

## Runtime Budget

- Target for `test:gate`: under 1 minute.
- Expected local runtime: ~10 to 30 seconds.
- Keep tests deterministic and logic-focused.

## Core Coverage Policy (Phase 1)

Coverage thresholds:
- Lines >= 85%
- Functions >= 85%
- Temporary exception: `src/game/systems/CoachingSystem.ts` uses function >= 80% due Bun function-coverage reporting behavior while line coverage remains 100%.

Enforced files:
- `src/game/systems/ScoringSystem.ts`
- `src/game/systems/BounceRules.ts`
- `src/game/systems/CoachingSystem.ts`
- `src/game/persistence/matchOptionsStorage.ts`

## Deferred to Phase 2

- Browser smoke automation (Playwright/Cypress).
- Deep tests for:
  - `src/game/systems/ContactSystem.ts`
  - `src/game/systems/AITacticsSystem.ts`
  - `src/game/systems/OpponentAISystem.ts`
  - `src/game/systems/InputMappingSystem.ts`
  - `src/game/systems/ReadabilitySystem.ts`
  - `src/game/systems/AudioSystem.ts`
- CI workflow wiring.
