import Phaser from 'phaser'
import { playerTuning } from '../config/gameConfig'
import { controlsTuning } from '../config/controlsConfig'
import { shotPowerTuning, type ShotType } from '../config/shotConfig'

export class Player extends Phaser.Physics.Arcade.Sprite {
  private readonly movementKeys: {
    W: Phaser.Input.Keyboard.Key
    A: Phaser.Input.Keyboard.Key
    S: Phaser.Input.Keyboard.Key
    D: Phaser.Input.Keyboard.Key
  }
  private readonly hitKey: Phaser.Input.Keyboard.Key
  private readonly aimDirection = new Phaser.Math.Vector2(0, -1)
  private hitDurationRemainingMs = 0
  private hitCooldownRemainingMs = 0
  private hitTriggeredThisFrame = false
  private wasPointerDown = false
  private isPointerCharging = false
  private pointerChargeMs = 0
  private lastHitPowerMultiplier: number = shotPowerTuning.default
  private movementBounds: Phaser.Geom.Rectangle | null = null
  private selectedShotType: ShotType = 'flat'
  private movementSpeedMultiplier = 1
  private hitCooldownMultiplier = 1
  private injuredModeEnabled = false
  private readonly shotTypeKeys: {
    one: Phaser.Input.Keyboard.Key
    two: Phaser.Input.Keyboard.Key
    three: Phaser.Input.Keyboard.Key
  }
  private readonly powerKeys: {
    down: Phaser.Input.Keyboard.Key
    up: Phaser.Input.Keyboard.Key
  }
  private shotPowerMultiplier: number = shotPowerTuning.default

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player')

    scene.add.existing(this)
    scene.physics.add.existing(this)

    this.setCollideWorldBounds(true)

    const keyboard = scene.input.keyboard
    if (!keyboard) {
      throw new Error('Keyboard input is unavailable.')
    }

    this.movementKeys = keyboard.addKeys('W,A,S,D') as {
      W: Phaser.Input.Keyboard.Key
      A: Phaser.Input.Keyboard.Key
      S: Phaser.Input.Keyboard.Key
      D: Phaser.Input.Keyboard.Key
    }
    this.hitKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)
    this.shotTypeKeys = {
      one: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
      two: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
      three: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
    }
    this.powerKeys = {
      down: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q),
      up: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
    }
  }

  public update(deltaMs: number): void {
    const direction = new Phaser.Math.Vector2(0, 0)

    if (this.movementKeys.W.isDown) direction.y -= 1
    if (this.movementKeys.S.isDown) direction.y += 1
    if (this.movementKeys.A.isDown) direction.x -= 1
    if (this.movementKeys.D.isDown) direction.x += 1

    if (direction.lengthSq() > 0) {
      direction.normalize().scale(playerTuning.speed * this.movementSpeedMultiplier)
    }

    this.setVelocity(direction.x, direction.y)
    this.updateInjuredPose()

    this.updateAimDirection()

    this.hitTriggeredThisFrame = false
    const isPointerDown = this.scene.input.activePointer.leftButtonDown()
    const isPointerJustDown = isPointerDown && !this.wasPointerDown
    const isPointerJustReleased = !isPointerDown && this.wasPointerDown

    if (isPointerJustDown) {
      this.isPointerCharging = true
      this.pointerChargeMs = 0
    }

    if (isPointerDown && this.isPointerCharging) {
      this.pointerChargeMs = Math.min(shotPowerTuning.holdMaxMs, this.pointerChargeMs + deltaMs)
    }

    this.wasPointerDown = isPointerDown
    const wasKeyboardHitPressed = Phaser.Input.Keyboard.JustDown(this.hitKey)

    if (isPointerJustReleased && this.isPointerCharging) {
      const holdPower = this.getHoldPowerMultiplier(this.pointerChargeMs)
      const combinedPower = Phaser.Math.Clamp(
        this.shotPowerMultiplier * holdPower,
        shotPowerTuning.min * shotPowerTuning.holdMinMultiplier,
        shotPowerTuning.max * shotPowerTuning.holdMaxMultiplier,
      )
      this.isPointerCharging = false
      this.pointerChargeMs = 0

      if (this.hitCooldownRemainingMs <= 0) {
        this.triggerHit(combinedPower)
      }
    }

    if (wasKeyboardHitPressed && this.hitCooldownRemainingMs <= 0) {
      this.triggerHit(this.shotPowerMultiplier)
    }

    if (Phaser.Input.Keyboard.JustDown(this.shotTypeKeys.one)) {
      this.selectedShotType = 'flat'
    } else if (Phaser.Input.Keyboard.JustDown(this.shotTypeKeys.two)) {
      this.selectedShotType = 'topspin'
    } else if (Phaser.Input.Keyboard.JustDown(this.shotTypeKeys.three)) {
      this.selectedShotType = 'slice'
    }

    if (Phaser.Input.Keyboard.JustDown(this.powerKeys.up)) {
      this.shotPowerMultiplier = Phaser.Math.Clamp(
        this.shotPowerMultiplier + shotPowerTuning.step,
        shotPowerTuning.min,
        shotPowerTuning.max,
      )
    } else if (Phaser.Input.Keyboard.JustDown(this.powerKeys.down)) {
      this.shotPowerMultiplier = Phaser.Math.Clamp(
        this.shotPowerMultiplier - shotPowerTuning.step,
        shotPowerTuning.min,
        shotPowerTuning.max,
      )
    }

    this.hitDurationRemainingMs = Math.max(0, this.hitDurationRemainingMs - deltaMs)
    this.hitCooldownRemainingMs = Math.max(0, this.hitCooldownRemainingMs - deltaMs)
    this.applyMovementBounds()
  }

  public getAimDirection(): Phaser.Math.Vector2 {
    return this.aimDirection.clone()
  }

  public getAimAngleDegrees(): number {
    return Phaser.Math.RadToDeg(this.aimDirection.angle())
  }

  public isHitting(): boolean {
    return this.hitDurationRemainingMs > 0
  }

  public wasHitTriggeredThisFrame(): boolean {
    return this.hitTriggeredThisFrame
  }

  public getHitCooldownRemainingMs(): number {
    return this.hitCooldownRemainingMs
  }

  public setMovementBounds(bounds: Phaser.Geom.Rectangle): void {
    this.movementBounds = bounds
    this.applyMovementBounds()
  }

  public setMovementSpeedMultiplier(multiplier: number): void {
    this.movementSpeedMultiplier = Phaser.Math.Clamp(multiplier, 0.75, 1.2)
  }

  public setHitCooldownMultiplier(multiplier: number): void {
    this.hitCooldownMultiplier = Phaser.Math.Clamp(multiplier, 0.8, 1.3)
  }

  public setInjuredMode(enabled: boolean): void {
    this.injuredModeEnabled = enabled
    this.setTexture(enabled ? 'player_achilles' : 'player')
    if (!enabled) {
      this.setAngle(0)
    }
  }

  public getSelectedShotType(): ShotType {
    return this.selectedShotType
  }

  public getShotPowerMultiplier(): number {
    return this.shotPowerMultiplier
  }

  public getLastHitPowerMultiplier(): number {
    return this.lastHitPowerMultiplier
  }

  public getChargeRatio(): number {
    if (!this.isPointerCharging) {
      return 0
    }

    const normalized = (this.pointerChargeMs - shotPowerTuning.holdMinMs) /
      (shotPowerTuning.holdMaxMs - shotPowerTuning.holdMinMs)
    return Phaser.Math.Clamp(normalized, 0, 1)
  }

  private updateAimDirection(): void {
    const pointerWorld = this.scene.input.activePointer.positionToCamera(
      this.scene.cameras.main,
    ) as Phaser.Math.Vector2 | null
    if (!pointerWorld) {
      return
    }

    const pointerDirection = new Phaser.Math.Vector2(pointerWorld.x - this.x, pointerWorld.y - this.y)

    if (pointerDirection.lengthSq() < controlsTuning.aimMinDistance * controlsTuning.aimMinDistance) {
      return
    }

    pointerDirection.normalize()
    this.aimDirection.copy(pointerDirection)
  }

  private triggerHit(powerMultiplier: number): void {
    this.lastHitPowerMultiplier = powerMultiplier
    this.hitTriggeredThisFrame = true
    this.hitDurationRemainingMs = controlsTuning.hitDurationMs
    this.hitCooldownRemainingMs = controlsTuning.hitCooldownMs * this.hitCooldownMultiplier
  }

  private getHoldPowerMultiplier(holdMs: number): number {
    const normalized = (holdMs - shotPowerTuning.holdMinMs) /
      (shotPowerTuning.holdMaxMs - shotPowerTuning.holdMinMs)
    return Phaser.Math.Linear(
      shotPowerTuning.holdMinMultiplier,
      shotPowerTuning.holdMaxMultiplier,
      Phaser.Math.Clamp(normalized, 0, 1),
    )
  }

  private applyMovementBounds(): void {
    if (!this.movementBounds) {
      return
    }

    const clampedX = Phaser.Math.Clamp(this.x, this.movementBounds.left, this.movementBounds.right)
    const clampedY = Phaser.Math.Clamp(this.y, this.movementBounds.top, this.movementBounds.bottom)

    if (clampedX !== this.x) {
      this.x = clampedX
      this.setVelocityX(0)
    }
    if (clampedY !== this.y) {
      this.y = clampedY
      this.setVelocityY(0)
    }
  }

  private updateInjuredPose(): void {
    if (!this.injuredModeEnabled) {
      return
    }

    const body = this.body as Phaser.Physics.Arcade.Body | null
    const speed = body ? body.velocity.length() : 0
    if (speed > 8) {
      this.setAngle(Math.sin(this.scene.time.now * 0.02) * 3.4)
      return
    }

    this.setAngle(-1.5)
  }
}
