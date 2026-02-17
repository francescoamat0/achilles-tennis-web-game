import Phaser from 'phaser'
import { ballTuning } from '../config/ballConfig'
import { readabilityTuning } from '../config/readabilityConfig'
import type { TrajectoryAidIntensity } from '../config/matchConfig'

export type ReadabilityBallState = {
  position: Phaser.Math.Vector2
  velocity: Phaser.Math.Vector3
  height: number
  active: boolean
  bouncedThisFrame: boolean
  lastBouncePosition: Phaser.Math.Vector2
}

export type ReadabilityContext = {
  aidIntensity: TrajectoryAidIntensity
  isInsidePlayableArea: (point: Phaser.Math.Vector2) => boolean
}

export type ReadabilityFrameState = {
  predictedBounce: Phaser.Math.Vector2 | null
  timeToBounceSeconds: number
  isLikelyOut: boolean
}

export class ReadabilitySystem {
  private readonly ringGraphics: Phaser.GameObjects.Graphics
  private readonly effectGraphics: Phaser.GameObjects.Graphics
  private readonly trailPoints: Phaser.Math.Vector2[] = []
  private trailSampleMs = 0
  private pulseElapsedMs = 0
  private bounceFlashRemainingMs = 0
  private readonly bounceFlashPoint = new Phaser.Math.Vector2()
  private apexSparkleRemainingMs = 0
  private previousVelocityZ = 0
  private readonly frameState: ReadabilityFrameState = {
    predictedBounce: null,
    timeToBounceSeconds: 0,
    isLikelyOut: false,
  }

  constructor(scene: Phaser.Scene) {
    this.ringGraphics = scene.add.graphics()
    this.effectGraphics = scene.add.graphics()
    this.ringGraphics.setDepth(7)
    this.effectGraphics.setDepth(8)
  }

  public update(deltaMs: number, ballState: ReadabilityBallState, context: ReadabilityContext): ReadabilityFrameState {
    this.pulseElapsedMs += deltaMs

    if (context.aidIntensity === 'off' || !ballState.active) {
      this.clear()
      return { ...this.frameState }
    }

    const predictedBounce = this.predictBounce(ballState.position, ballState.velocity, ballState.height)
    const likelyOut = predictedBounce ? this.isLikelyOut(predictedBounce, context) : false
    const timeToBounce = predictedBounce
      ? Phaser.Math.Distance.Between(ballState.position.x, ballState.position.y, predictedBounce.x, predictedBounce.y) /
        Math.max(40, ballState.velocity.length())
      : 0

    if (ballState.bouncedThisFrame) {
      this.bounceFlashRemainingMs = readabilityTuning.bounceFlashDurationMs
      this.bounceFlashPoint.copy(ballState.lastBouncePosition)
    } else {
      this.bounceFlashRemainingMs = Math.max(0, this.bounceFlashRemainingMs - deltaMs)
    }

    const apexReached =
      this.previousVelocityZ > 0 && ballState.velocity.z <= 0 && ballState.height >= readabilityTuning.apexSparkleMinHeight
    if (apexReached) {
      this.apexSparkleRemainingMs = readabilityTuning.apexSparkleDurationMs
    } else {
      this.apexSparkleRemainingMs = Math.max(0, this.apexSparkleRemainingMs - deltaMs)
    }
    this.previousVelocityZ = ballState.velocity.z

    this.trailSampleMs -= deltaMs
    if (ballState.velocity.lengthSq() >= readabilityTuning.trailMinSpeed * readabilityTuning.trailMinSpeed) {
      if (this.trailSampleMs <= 0) {
        this.trailPoints.unshift(ballState.position.clone())
        this.trailSampleMs = readabilityTuning.trailStepMs
      }
    } else if (this.trailPoints.length > 0) {
      this.trailPoints.pop()
    }
    while (this.trailPoints.length > readabilityTuning.trailMaxPoints) {
      this.trailPoints.pop()
    }

    this.frameState.predictedBounce = predictedBounce
    this.frameState.timeToBounceSeconds = timeToBounce
    this.frameState.isLikelyOut = likelyOut
    return {
      predictedBounce: predictedBounce ? predictedBounce.clone() : null,
      timeToBounceSeconds: timeToBounce,
      isLikelyOut: likelyOut,
    }
  }

  public render(ballState: ReadabilityBallState, aidIntensity: TrajectoryAidIntensity): void {
    this.ringGraphics.clear()
    this.effectGraphics.clear()
    if (aidIntensity === 'off' || !ballState.active) {
      return
    }

    this.renderTrail(aidIntensity)
    this.renderPredictedRing()
    this.renderBounceFlash()
    this.renderApexSparkle(ballState)
  }

  public clear(): void {
    this.frameState.predictedBounce = null
    this.frameState.timeToBounceSeconds = 0
    this.frameState.isLikelyOut = false
    this.trailPoints.length = 0
    this.bounceFlashRemainingMs = 0
    this.apexSparkleRemainingMs = 0
    this.ringGraphics.clear()
    this.effectGraphics.clear()
  }

  private renderTrail(aidIntensity: TrajectoryAidIntensity): void {
    if (this.trailPoints.length === 0) {
      return
    }

    const intensityMul = aidIntensity === 'high' ? 1 : 0.75
    for (let i = 0; i < this.trailPoints.length; i += 1) {
      const point = this.trailPoints[i]
      const alpha = readabilityTuning.trailAlpha * intensityMul * (1 - i / (this.trailPoints.length + 1))
      const radius = Phaser.Math.Linear(4.2, 1.2, i / Math.max(1, this.trailPoints.length - 1))
      this.effectGraphics.fillStyle(readabilityTuning.trailColor, alpha)
      this.effectGraphics.fillCircle(point.x, point.y, radius)
    }
  }

  private renderPredictedRing(): void {
    if (!this.frameState.predictedBounce) {
      return
    }

    const countdownRatio = Phaser.Math.Clamp(
      this.frameState.timeToBounceSeconds / readabilityTuning.countdownStartSeconds,
      0,
      1,
    )
    const pulseMs = Phaser.Math.Linear(
      readabilityTuning.ringPulseMinMs,
      readabilityTuning.ringPulseMaxMs,
      countdownRatio,
    )
    const pulsePhase = (this.pulseElapsedMs % pulseMs) / pulseMs
    const pulseSize = (Math.sin(pulsePhase * Math.PI * 2) + 1) * 0.5
    const radius = Phaser.Math.Linear(
      readabilityTuning.ringMinRadius,
      readabilityTuning.ringMaxRadius,
      pulseSize,
    )

    const color = this.frameState.isLikelyOut
      ? readabilityTuning.ringWarningColor
      : readabilityTuning.ringNeutralColor
    const alpha = this.frameState.isLikelyOut
      ? readabilityTuning.ringWarningAlpha
      : readabilityTuning.ringNeutralAlpha

    this.ringGraphics.lineStyle(readabilityTuning.ringLineWidth, color, alpha)
    this.ringGraphics.strokeCircle(this.frameState.predictedBounce.x, this.frameState.predictedBounce.y, radius)
  }

  private renderBounceFlash(): void {
    if (this.bounceFlashRemainingMs <= 0) {
      return
    }

    const ratio = this.bounceFlashRemainingMs / readabilityTuning.bounceFlashDurationMs
    const radius = readabilityTuning.bounceFlashRadius * (1 - ratio * 0.5)
    this.effectGraphics.lineStyle(
      2,
      readabilityTuning.bounceFlashColor,
      readabilityTuning.bounceFlashAlpha * ratio,
    )
    this.effectGraphics.strokeCircle(this.bounceFlashPoint.x, this.bounceFlashPoint.y, radius)
  }

  private renderApexSparkle(ballState: ReadabilityBallState): void {
    if (this.apexSparkleRemainingMs <= 0) {
      return
    }

    const ratio = this.apexSparkleRemainingMs / readabilityTuning.apexSparkleDurationMs
    const radius = readabilityTuning.apexSparkleRadius * (0.8 + ratio * 0.4)
    const alpha = 0.35 * ratio
    this.effectGraphics.fillStyle(readabilityTuning.apexSparkleColor, alpha)
    this.effectGraphics.fillCircle(ballState.position.x, ballState.position.y - ballState.height * 0.45, radius)
  }

  private predictBounce(
    position: Phaser.Math.Vector2,
    velocity: Phaser.Math.Vector3,
    height: number,
  ): Phaser.Math.Vector2 | null {
    const discriminant = velocity.z * velocity.z + 2 * ballTuning.gravity * Math.max(0, height)
    if (discriminant <= 0) {
      return null
    }

    const timeToGround = (velocity.z + Math.sqrt(discriminant)) / ballTuning.gravity
    if (!Number.isFinite(timeToGround) || timeToGround <= 0) {
      return null
    }

    return new Phaser.Math.Vector2(
      position.x + velocity.x * timeToGround,
      position.y + velocity.y * timeToGround,
    )
  }

  private isLikelyOut(point: Phaser.Math.Vector2, context: ReadabilityContext): boolean {
    if (context.isInsidePlayableArea(point)) {
      return false
    }

    const tolerance = readabilityTuning.outTolerance
    const probes = [
      new Phaser.Math.Vector2(point.x + tolerance, point.y),
      new Phaser.Math.Vector2(point.x - tolerance, point.y),
      new Phaser.Math.Vector2(point.x, point.y + tolerance),
      new Phaser.Math.Vector2(point.x, point.y - tolerance),
      new Phaser.Math.Vector2(point.x + tolerance * 0.7, point.y + tolerance * 0.7),
      new Phaser.Math.Vector2(point.x - tolerance * 0.7, point.y - tolerance * 0.7),
    ]

    return !probes.some((probe) => context.isInsidePlayableArea(probe))
  }
}
