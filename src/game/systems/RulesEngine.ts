import Phaser from 'phaser'
import { courtDimensions, worldBounds } from '../config/gameConfig'
import { matchTuning } from '../config/matchConfig'
import type { Side } from './ScoringSystem'

export type ServiceBox = 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right'

export type NetRuleOutcome =
  | { type: 'none' }
  | { type: 'serve_fault'; reason: string }
  | { type: 'point_end'; winner: Side; state: 'NET_TOUCH'; detail: string }

export type BounceRuleOutcome =
  | { type: 'serve_fault'; reason: string }
  | { type: 'serve_in'; detail: string }
  | { type: 'legal_bounce'; detail: string }
  | { type: 'point_end'; winner: Side; state: 'OUT' | 'FAULT' | 'DOUBLE_BOUNCE'; detail: string }

export class RulesEngine {
  public getServeBounds(side: Side, isDeuceCourt: boolean): Phaser.Geom.Rectangle {
    const servePosition = this.getServePosition(side, isDeuceCourt)
    const centerX = worldBounds.width / 2
    const halfOuterW = courtDimensions.width / 2
    const sideIsRight = this.isSideOnRightCourt(side, isDeuceCourt)
    const edgeMargin = 8
    const sideMinX = sideIsRight ? centerX + 2 : centerX - halfOuterW + edgeMargin
    const sideMaxX = sideIsRight ? centerX + halfOuterW - edgeMargin : centerX - 2
    const height = 56
    const minY = Phaser.Math.Clamp(servePosition.y - height / 2, 0, worldBounds.height - height)
    const width = Math.max(32, sideMaxX - sideMinX)

    return new Phaser.Geom.Rectangle(sideMinX, minY, width, height)
  }

  public getServePosition(side: Side, isDeuceCourt: boolean): Phaser.Math.Vector2 {
    const centerX = worldBounds.width / 2
    const baselineTopY = worldBounds.height / 2 - courtDimensions.height / 2
    const baselineBottomY = worldBounds.height / 2 + courtDimensions.height / 2
    const sideIsRight = this.isSideOnRightCourt(side, isDeuceCourt)
    const x = centerX + (sideIsRight ? 1 : -1) * matchTuning.serveLateralOffset

    if (side === 'player') {
      return new Phaser.Math.Vector2(x, baselineBottomY + matchTuning.serveBaselineOffset)
    }

    return new Phaser.Math.Vector2(x, baselineTopY - matchTuning.serveBaselineOffset)
  }

  public getReceivePosition(side: Side, isDeuceCourt: boolean): Phaser.Math.Vector2 {
    const sideIsRight = this.isSideOnRightCourt(side, isDeuceCourt)
    const centerX = worldBounds.width / 2
    const lateralOffset = sideIsRight ? 86 : -86
    const baselineTopY = worldBounds.height / 2 - courtDimensions.height / 2
    const baselineBottomY = worldBounds.height / 2 + courtDimensions.height / 2

    if (side === 'player') {
      return new Phaser.Math.Vector2(centerX + lateralOffset, baselineBottomY - 34)
    }

    return new Phaser.Math.Vector2(centerX + lateralOffset, baselineTopY + 34)
  }

  public getServeTargetBox(server: Side, isDeuceCourt: boolean): ServiceBox {
    if (server === 'player') {
      return isDeuceCourt ? 'top_left' : 'top_right'
    }

    return isDeuceCourt ? 'bottom_right' : 'bottom_left'
  }

  public getServeTargetPoint(server: Side, isDeuceCourt: boolean): Phaser.Math.Vector2 {
    const box = this.getServeTargetBox(server, isDeuceCourt)
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfSinglesW = courtDimensions.singlesWidth / 2
    const { serviceLineOffset } = courtDimensions

    const leftX = centerX - halfSinglesW + matchTuning.serveTargetInsetX
    const rightX = centerX + halfSinglesW - matchTuning.serveTargetInsetX
    const topY = centerY - serviceLineOffset + matchTuning.serveTargetInsetY
    const bottomY = centerY + serviceLineOffset - matchTuning.serveTargetInsetY

    switch (box) {
      case 'top_left':
        return new Phaser.Math.Vector2(leftX, topY)
      case 'top_right':
        return new Phaser.Math.Vector2(rightX, topY)
      case 'bottom_left':
        return new Phaser.Math.Vector2(leftX, bottomY)
      case 'bottom_right':
        return new Phaser.Math.Vector2(rightX, bottomY)
    }
  }

  public isInsideServiceBox(point: Phaser.Math.Vector2, box: ServiceBox): boolean {
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfSinglesW = courtDimensions.singlesWidth / 2
    const leftBound = centerX - halfSinglesW
    const rightBound = centerX + halfSinglesW
    const topServiceY = centerY - courtDimensions.serviceLineOffset
    const bottomServiceY = centerY + courtDimensions.serviceLineOffset

    const inLeft = point.x >= leftBound && point.x <= centerX
    const inRight = point.x >= centerX && point.x <= rightBound
    const inTop = point.y >= topServiceY && point.y <= centerY
    const inBottom = point.y >= centerY && point.y <= bottomServiceY

    if (box === 'top_left') return inLeft && inTop
    if (box === 'top_right') return inRight && inTop
    if (box === 'bottom_left') return inLeft && inBottom
    return inRight && inBottom
  }

  public isInsideSinglesCourt(point: Phaser.Math.Vector2): boolean {
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfOuterH = courtDimensions.height / 2
    const halfSinglesW = courtDimensions.singlesWidth / 2

    const minX = centerX - halfSinglesW
    const maxX = centerX + halfSinglesW
    const minY = centerY - halfOuterH
    const maxY = centerY + halfOuterH

    return point.x >= minX && point.x <= maxX && point.y >= minY && point.y <= maxY
  }

  public isPointOnSide(point: Phaser.Math.Vector2, side: Side): boolean {
    const netY = worldBounds.height / 2
    if (side === 'player') {
      return point.y >= netY
    }
    return point.y <= netY
  }

  public isSideOnRightCourt(side: Side, isDeuceCourt: boolean): boolean {
    if (isDeuceCourt) {
      return side === 'player'
    }

    return side === 'opponent'
  }

  public getServeIsDeuceCourt(totalPointsInGame: number): boolean {
    return totalPointsInGame % 2 === 0
  }

  public resolveNetContact(currentShotIsServe: boolean, rallyLastHitter: Side): NetRuleOutcome {
    if (currentShotIsServe) {
      return { type: 'serve_fault', reason: 'Serve hit net' }
    }

    return {
      type: 'point_end',
      winner: this.otherSide(rallyLastHitter),
      state: 'NET_TOUCH',
      detail: 'Ball contacted net',
    }
  }

  public resolveBounce(input: {
    currentShotIsServe: boolean
    currentShotBounceCount: number
    bouncePoint: Phaser.Math.Vector2
    expectedServeBox: ServiceBox
    rallyLastHitter: Side
  }): BounceRuleOutcome {
    if (input.currentShotIsServe && input.currentShotBounceCount === 1) {
      if (!this.isInsideSinglesCourt(input.bouncePoint)) {
        return { type: 'serve_fault', reason: 'Serve landed outside singles court' }
      }

      if (!this.isInsideServiceBox(input.bouncePoint, input.expectedServeBox)) {
        return { type: 'serve_fault', reason: 'Serve missed target service box' }
      }

      return {
        type: 'serve_in',
        detail: 'Serve landed in correct service box',
      }
    }

    if (!this.isInsideSinglesCourt(input.bouncePoint)) {
      return {
        type: 'point_end',
        winner: this.otherSide(input.rallyLastHitter),
        state: 'OUT',
        detail: `Bounce out at (${input.bouncePoint.x.toFixed(0)}, ${input.bouncePoint.y.toFixed(0)})`,
      }
    }

    if (input.currentShotBounceCount === 1) {
      if (this.isPointOnSide(input.bouncePoint, input.rallyLastHitter)) {
        return {
          type: 'point_end',
          winner: this.otherSide(input.rallyLastHitter),
          state: 'FAULT',
          detail: 'First bounce on hitter side',
        }
      }

      return { type: 'legal_bounce', detail: 'Valid first bounce, return expected' }
    }

    return {
      type: 'point_end',
      winner: input.rallyLastHitter,
      state: 'DOUBLE_BOUNCE',
      detail: 'Rally ended on second bounce',
    }
  }

  private otherSide(side: Side): Side {
    return side === 'player' ? 'opponent' : 'player'
  }
}
