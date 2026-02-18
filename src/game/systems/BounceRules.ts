import type { Side } from './ScoringSystem'

export type ServiceBox = 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right'

export type Point2D = {
  x: number
  y: number
}

export type BounceRuleOutcome =
  | { type: 'serve_fault'; reason: string }
  | { type: 'serve_in'; detail: string }
  | { type: 'legal_bounce'; detail: string }
  | { type: 'point_end'; winner: Side; state: 'OUT' | 'FAULT' | 'DOUBLE_BOUNCE'; detail: string }

type BounceRuleInput = {
  currentShotIsServe: boolean
  currentShotBounceCount: number
  bouncePoint: Point2D
  expectedServeBox: ServiceBox
  rallyLastHitter: Side
}

type BounceRuleGeometry = {
  isInsideServiceBox(point: Point2D, box: ServiceBox): boolean
  isInsideSinglesCourt(point: Point2D): boolean
  isPointOnSide(point: Point2D, side: Side): boolean
}

function otherSide(side: Side): Side {
  return side === 'player' ? 'opponent' : 'player'
}

export function resolveBounceRule(input: BounceRuleInput, geometry: BounceRuleGeometry): BounceRuleOutcome {
  if (input.currentShotIsServe && input.currentShotBounceCount === 1) {
    if (!geometry.isInsideSinglesCourt(input.bouncePoint)) {
      return { type: 'serve_fault', reason: 'Serve landed outside singles court' }
    }

    if (!geometry.isInsideServiceBox(input.bouncePoint, input.expectedServeBox)) {
      return { type: 'serve_fault', reason: 'Serve missed target service box' }
    }

    return {
      type: 'serve_in',
      detail: 'Serve landed in correct service box',
    }
  }

  if (input.currentShotBounceCount >= 2) {
    return {
      type: 'point_end',
      winner: input.rallyLastHitter,
      state: 'DOUBLE_BOUNCE',
      detail: 'Rally ended on second bounce',
    }
  }

  if (!geometry.isInsideSinglesCourt(input.bouncePoint)) {
    return {
      type: 'point_end',
      winner: otherSide(input.rallyLastHitter),
      state: 'OUT',
      detail: `Bounce out at (${input.bouncePoint.x.toFixed(0)}, ${input.bouncePoint.y.toFixed(0)})`,
    }
  }

  if (input.currentShotBounceCount === 1) {
    if (geometry.isPointOnSide(input.bouncePoint, input.rallyLastHitter)) {
      return {
        type: 'point_end',
        winner: otherSide(input.rallyLastHitter),
        state: 'FAULT',
        detail: 'First bounce on hitter side',
      }
    }

    return { type: 'legal_bounce', detail: 'Valid first bounce, return expected' }
  }

  return { type: 'legal_bounce', detail: 'Valid bounce' }
}
