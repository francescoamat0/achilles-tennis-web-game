import { describe, expect, test } from 'bun:test'
import { resolveBounceRule, type BounceRuleOutcome, type Point2D, type ServiceBox } from '../../src/game/systems/BounceRules'
import { ScoringSystem, type Side, type ScoringEvent } from '../../src/game/systems/ScoringSystem'

const outsidePoint: Point2D = { x: 160, y: 0 }

const singles = {
  minX: -100,
  maxX: 100,
  minY: -120,
  maxY: 120,
}

const geometry = {
  isInsideServiceBox: (input: Point2D, box: ServiceBox) => {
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
  isPointOnSide: (input: Point2D, side: Side) => (side === 'player' ? input.y >= 0 : input.y <= 0),
}

describe('Serve point-flow integration', () => {
  test('first serve fault moves attempt from first to second without awarding point', () => {
    const harness = new PointFlowHarness('player')

    const result = harness.handleServeBounce(outsidePoint)

    expect(result.outcome.type).toBe('serve_fault')
    expect(result.scoringEvent).toBeNull()
    expect(harness.serveAttempt).toBe(2)
    expect(harness.scoring.getPoints('player')).toBe(0)
    expect(harness.scoring.getPoints('opponent')).toBe(0)
  })

  test('second consecutive serve fault awards point to receiver', () => {
    const harness = new PointFlowHarness('player')

    harness.handleServeBounce(outsidePoint)
    const result = harness.handleServeBounce(outsidePoint)

    expect(result.outcome.type).toBe('serve_fault')
    if (!result.scoringEvent) {
      throw new Error('Expected scoring event after second serve fault')
    }
    expect(result.scoringEvent.pointWinner).toBe('opponent')
    expect(result.scoringEvent.gameWinner).toBeNull()
    expect(harness.scoring.getPoints('opponent')).toBe(1)
  })

  test('awarding point resets point state for next serve cycle', () => {
    const harness = new PointFlowHarness('player')

    harness.handleServeBounce(outsidePoint)
    harness.handleServeBounce(outsidePoint)

    expect(harness.currentShotIsServe).toBe(true)
    expect(harness.serveAttempt).toBe(1)
  })

  test('server flips exactly once when a game is won', () => {
    const harness = new PointFlowHarness('player')

    let finalEvent: ScoringEvent | null = null
    for (let i = 0; i < 4; i += 1) {
      finalEvent = harness.awardReceiverPointViaDoubleFault()
    }
    if (!finalEvent) {
      throw new Error('Expected scoring event')
    }

    expect(finalEvent.gameWinner).toBe('opponent')
    expect(harness.scoring.getGames('opponent')).toBe(1)
    expect(harness.serverSide).toBe('opponent')

    const nextPoint = harness.awardReceiverPointViaDoubleFault()
    expect(nextPoint.gameWinner).toBeNull()
    expect(harness.serverSide).toBe('opponent')
  })
})

class PointFlowHarness {
  public serverSide: Side
  public serveAttempt: 1 | 2 = 1
  public currentShotIsServe = true
  public readonly scoring = new ScoringSystem()

  constructor(initialServerSide: Side) {
    this.serverSide = initialServerSide
    this.beginPoint()
  }

  public handleServeBounce(bouncePoint: Point2D): {
    outcome: BounceRuleOutcome
    scoringEvent: ScoringEvent | null
  } {
    const outcome = resolveBounceRule({
      currentShotIsServe: true,
      currentShotBounceCount: 1,
      bouncePoint,
      expectedServeBox: this.getExpectedServeBox(),
      rallyLastHitter: this.serverSide,
    }, geometry)

    if (outcome.type !== 'serve_fault') {
      this.currentShotIsServe = false
      return { outcome, scoringEvent: null }
    }

    if (this.serveAttempt === 1) {
      this.serveAttempt = 2
      return { outcome, scoringEvent: null }
    }

    const receiver = otherSide(this.serverSide)
    const scoringEvent = this.scoring.awardPoint(receiver)
    if (scoringEvent.gameWinner) {
      this.serverSide = otherSide(this.serverSide)
    }
    this.beginPoint()
    return { outcome, scoringEvent }
  }

  public awardReceiverPointViaDoubleFault(): ScoringEvent {
    this.handleServeBounce(outsidePoint)
    const secondFault = this.handleServeBounce(outsidePoint)
    if (!secondFault.scoringEvent) {
      throw new Error('Expected point award from double fault')
    }
    return secondFault.scoringEvent
  }

  private beginPoint(): void {
    this.currentShotIsServe = true
    this.serveAttempt = 1
  }

  private getExpectedServeBox(): ServiceBox {
    return this.serverSide === 'player' ? 'top_left' : 'bottom_right'
  }
}

function otherSide(side: Side): Side {
  return side === 'player' ? 'opponent' : 'player'
}
