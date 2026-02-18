import { describe, expect, test } from 'bun:test'
import { ScoringSystem } from '../src/game/systems/ScoringSystem'

function winGame(scoring: ScoringSystem, side: 'player' | 'opponent'): void {
  for (let i = 0; i < 4; i += 1) {
    scoring.awardPoint(side)
  }
}

describe('ScoringSystem', () => {
  test('handles deuce and advantage labels', () => {
    const scoring = new ScoringSystem()

    for (let i = 0; i < 3; i += 1) {
      scoring.awardPoint('player')
      scoring.awardPoint('opponent')
    }
    expect(scoring.getGameScoreDisplay()).toBe('Deuce')
    expect(scoring.getPointLabel('player')).toBe('40')
    expect(scoring.getPointLabel('opponent')).toBe('40')

    scoring.awardPoint('player')
    expect(scoring.getGameScoreDisplay()).toBe('Ad-In')
    expect(scoring.getPointLabel('player')).toBe('AD')
    expect(scoring.getPointLabel('opponent')).toBe('40')

    scoring.awardPoint('opponent')
    expect(scoring.getGameScoreDisplay()).toBe('Deuce')

    scoring.awardPoint('opponent')
    expect(scoring.getGameScoreDisplay()).toBe('Ad-Out')
    expect(scoring.getPointLabel('player')).toBe('40')
    expect(scoring.getPointLabel('opponent')).toBe('AD')
  })

  test('wins a game only with two-point margin and resets point counters', () => {
    const scoring = new ScoringSystem()

    for (let i = 0; i < 3; i += 1) {
      scoring.awardPoint('player')
      scoring.awardPoint('opponent')
    }
    scoring.awardPoint('player')
    scoring.awardPoint('player')

    expect(scoring.getGames('player')).toBe(1)
    expect(scoring.getGames('opponent')).toBe(0)
    expect(scoring.getPoints('player')).toBe(0)
    expect(scoring.getPoints('opponent')).toBe(0)
    expect(scoring.getSetScoreDisplay()).toBe('1-0')
  })

  test('declares set winner at 6 games with two-game lead', () => {
    const scoring = new ScoringSystem()

    for (let i = 0; i < 6; i += 1) {
      winGame(scoring, 'player')
    }

    expect(scoring.getSetWinner()).toBe('player')
    expect(scoring.getSetScoreDisplay()).toBe('6-0')

    const eventAfterSet = scoring.awardPoint('opponent')
    expect(eventAfterSet.setWinner).toBe('player')
    expect(eventAfterSet.gameWinner).toBeNull()
    expect(scoring.getSetScoreDisplay()).toBe('6-0')
  })

  test('does not declare set winner at 6-5 and declares at 7-5', () => {
    const scoring = new ScoringSystem()

    for (let i = 0; i < 5; i += 1) {
      winGame(scoring, 'player')
      winGame(scoring, 'opponent')
    }

    winGame(scoring, 'player')
    expect(scoring.getSetScoreDisplay()).toBe('6-5')
    expect(scoring.getSetWinner()).toBeNull()

    winGame(scoring, 'player')
    expect(scoring.getSetScoreDisplay()).toBe('7-5')
    expect(scoring.getSetWinner()).toBe('player')
  })

  test('mirrors game-winning logic for opponent side', () => {
    const scoring = new ScoringSystem()

    for (let i = 0; i < 3; i += 1) {
      scoring.awardPoint('player')
      scoring.awardPoint('opponent')
    }
    scoring.awardPoint('opponent')
    scoring.awardPoint('opponent')

    expect(scoring.getGames('player')).toBe(0)
    expect(scoring.getGames('opponent')).toBe(1)
    expect(scoring.getPoints('player')).toBe(0)
    expect(scoring.getPoints('opponent')).toBe(0)
  })

  test('reset clears points, games, and set winner', () => {
    const scoring = new ScoringSystem()

    for (let i = 0; i < 6; i += 1) {
      winGame(scoring, 'player')
    }
    scoring.awardPoint('opponent')
    scoring.reset()

    expect(scoring.getSetWinner()).toBeNull()
    expect(scoring.getSetScoreDisplay()).toBe('0-0')
    expect(scoring.getPoints('player')).toBe(0)
    expect(scoring.getPoints('opponent')).toBe(0)
    expect(scoring.getGameScoreDisplay()).toBe('0-0')
  })
})
