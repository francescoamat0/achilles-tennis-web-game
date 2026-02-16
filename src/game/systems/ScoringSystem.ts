import { scoringTuning } from '../config/scoringConfig'

export type Side = 'player' | 'opponent'

export type ScoringEvent = {
  pointWinner: Side
  gameWinner: Side | null
  setWinner: Side | null
}

const pointLabels = ['0', '15', '30', '40'] as const

function otherSide(side: Side): Side {
  return side === 'player' ? 'opponent' : 'player'
}

export class ScoringSystem {
  private points: Record<Side, number> = { player: 0, opponent: 0 }
  private games: Record<Side, number> = { player: 0, opponent: 0 }
  private setWinner: Side | null = null

  public reset(): void {
    this.points = { player: 0, opponent: 0 }
    this.games = { player: 0, opponent: 0 }
    this.setWinner = null
  }

  public awardPoint(side: Side): ScoringEvent {
    if (this.setWinner) {
      return { pointWinner: side, gameWinner: null, setWinner: this.setWinner }
    }

    this.points[side] += 1

    const scorerPoints = this.points[side]
    const receiver = otherSide(side)
    const receiverPoints = this.points[receiver]

    const hasGamePoint = scorerPoints >= 4
    const hasLeadByTwo = scorerPoints - receiverPoints >= 2

    if (hasGamePoint && hasLeadByTwo) {
      this.games[side] += 1
      this.points.player = 0
      this.points.opponent = 0
      this.evaluateSetWin()
      return { pointWinner: side, gameWinner: side, setWinner: this.setWinner }
    }

    return { pointWinner: side, gameWinner: null, setWinner: this.setWinner }
  }

  public getGameScoreDisplay(): string {
    const p = this.points.player
    const o = this.points.opponent

    if (scoringTuning.useAdvantageScoring && p >= 3 && o >= 3) {
      if (p === o) {
        return 'Deuce'
      }
      return p > o ? 'Ad-In' : 'Ad-Out'
    }

    return `${pointLabels[Math.min(p, 3)]}-${pointLabels[Math.min(o, 3)]}`
  }

  public getSetScoreDisplay(): string {
    return `${this.games.player}-${this.games.opponent}`
  }

  public getSetWinner(): Side | null {
    return this.setWinner
  }

  public getPoints(side: Side): number {
    return this.points[side]
  }

  public getGames(side: Side): number {
    return this.games[side]
  }

  public getPointLabel(side: Side): string {
    const scorerPoints = this.points[side]
    const receiverPoints = this.points[otherSide(side)]

    if (scoringTuning.useAdvantageScoring && scorerPoints >= 3 && receiverPoints >= 3) {
      if (scorerPoints === receiverPoints) {
        return '40'
      }

      return scorerPoints > receiverPoints ? 'AD' : '40'
    }

    return pointLabels[Math.min(scorerPoints, 3)]
  }

  private evaluateSetWin(): void {
    const playerGames = this.games.player
    const opponentGames = this.games.opponent

    if (
      playerGames >= scoringTuning.gamesToWinSet &&
      playerGames - opponentGames >= scoringTuning.minGameLeadToWinSet
    ) {
      this.setWinner = 'player'
      return
    }

    if (
      opponentGames >= scoringTuning.gamesToWinSet &&
      opponentGames - playerGames >= scoringTuning.minGameLeadToWinSet
    ) {
      this.setWinner = 'opponent'
    }
  }
}
