import { describe, expect, test } from 'bun:test'
import { resolveBounceRule, type Point2D } from '../src/game/systems/BounceRules'

const singles = {
  minX: -100,
  maxX: 100,
  minY: -120,
  maxY: 120,
}

function point(x: number, y: number): Point2D {
  return { x, y }
}

const geometry = {
  isInsideServiceBox: (input: Point2D, box: 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right') => {
    if (box === 'top_left') {
      return input.x >= singles.minX && input.x <= 0 && input.y >= singles.minY && input.y <= 0
    }
    if (box === 'top_right') {
      return input.x >= 0 && input.x <= singles.maxX && input.y >= singles.minY && input.y <= 0
    }
    if (box === 'bottom_left') {
      return input.x >= singles.minX && input.x <= 0 && input.y >= 0 && input.y <= singles.maxY
    }
    return input.x >= 0 && input.x <= singles.maxX && input.y >= 0 && input.y <= singles.maxY
  },
  isInsideSinglesCourt: (input: Point2D) =>
    input.x >= singles.minX && input.x <= singles.maxX && input.y >= singles.minY && input.y <= singles.maxY,
  isPointOnSide: (input: Point2D, side: 'player' | 'opponent') => (side === 'player' ? input.y >= 0 : input.y <= 0),
}

describe('RulesEngine', () => {
  test('awards second-bounce rallies to the last hitter even if second bounce is out', () => {
    const outcome = resolveBounceRule({
      currentShotIsServe: false,
      currentShotBounceCount: 2,
      bouncePoint: point(0, 145),
      expectedServeBox: 'top_left',
      rallyLastHitter: 'opponent',
    }, geometry)

    expect(outcome.type).toBe('point_end')
    if (outcome.type !== 'point_end') {
      throw new Error('Expected point_end')
    }
    expect(outcome.state).toBe('DOUBLE_BOUNCE')
    expect(outcome.winner).toBe('opponent')
  })

  test('keeps first-bounce out calls as out errors by the last hitter', () => {
    const outcome = resolveBounceRule({
      currentShotIsServe: false,
      currentShotBounceCount: 1,
      bouncePoint: point(0, 145),
      expectedServeBox: 'top_left',
      rallyLastHitter: 'opponent',
    }, geometry)

    expect(outcome.type).toBe('point_end')
    if (outcome.type !== 'point_end') {
      throw new Error('Expected point_end')
    }
    expect(outcome.state).toBe('OUT')
    expect(outcome.winner).toBe('player')
  })
})
