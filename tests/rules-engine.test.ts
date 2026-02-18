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
  test('flags serve fault when first bounce lands outside singles court', () => {
    const outcome = resolveBounceRule({
      currentShotIsServe: true,
      currentShotBounceCount: 1,
      bouncePoint: point(130, -36),
      expectedServeBox: 'top_left',
      rallyLastHitter: 'player',
    }, geometry)

    expect(outcome.type).toBe('serve_fault')
    if (outcome.type !== 'serve_fault') {
      throw new Error('Expected serve_fault')
    }
    expect(outcome.reason).toBe('Serve landed outside singles court')
  })

  test('flags serve fault when first bounce misses expected service box', () => {
    const outcome = resolveBounceRule({
      currentShotIsServe: true,
      currentShotBounceCount: 1,
      bouncePoint: point(42, 30),
      expectedServeBox: 'top_left',
      rallyLastHitter: 'player',
    }, geometry)

    expect(outcome.type).toBe('serve_fault')
    if (outcome.type !== 'serve_fault') {
      throw new Error('Expected serve_fault')
    }
    expect(outcome.reason).toBe('Serve missed target service box')
  })

  test('accepts serve when first bounce lands in expected service box', () => {
    const outcome = resolveBounceRule({
      currentShotIsServe: true,
      currentShotBounceCount: 1,
      bouncePoint: point(-42, -38),
      expectedServeBox: 'top_left',
      rallyLastHitter: 'player',
    }, geometry)

    expect(outcome.type).toBe('serve_in')
    if (outcome.type !== 'serve_in') {
      throw new Error('Expected serve_in')
    }
    expect(outcome.detail).toBe('Serve landed in correct service box')
  })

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

  test('awards FAULT when first rally bounce lands on hitter side', () => {
    const outcome = resolveBounceRule({
      currentShotIsServe: false,
      currentShotBounceCount: 1,
      bouncePoint: point(22, 26),
      expectedServeBox: 'top_left',
      rallyLastHitter: 'player',
    }, geometry)

    expect(outcome.type).toBe('point_end')
    if (outcome.type !== 'point_end') {
      throw new Error('Expected point_end')
    }
    expect(outcome.state).toBe('FAULT')
    expect(outcome.winner).toBe('opponent')
  })

  test('returns legal_bounce when first rally bounce lands on returner side in singles', () => {
    const outcome = resolveBounceRule({
      currentShotIsServe: false,
      currentShotBounceCount: 1,
      bouncePoint: point(16, -30),
      expectedServeBox: 'top_left',
      rallyLastHitter: 'player',
    }, geometry)

    expect(outcome.type).toBe('legal_bounce')
    if (outcome.type !== 'legal_bounce') {
      throw new Error('Expected legal_bounce')
    }
    expect(outcome.detail).toBe('Valid first bounce, return expected')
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
