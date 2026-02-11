import Phaser from 'phaser'
import { playerTuning } from '../config/gameConfig'
import { controlsTuning } from '../config/controlsConfig'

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
  private movementBounds: Phaser.Geom.Rectangle | null = null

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
  }

  public update(deltaMs: number): void {
    const direction = new Phaser.Math.Vector2(0, 0)

    if (this.movementKeys.W.isDown) direction.y -= 1
    if (this.movementKeys.S.isDown) direction.y += 1
    if (this.movementKeys.A.isDown) direction.x -= 1
    if (this.movementKeys.D.isDown) direction.x += 1

    if (direction.lengthSq() > 0) {
      direction.normalize().scale(playerTuning.speed)
    }

    this.setVelocity(direction.x, direction.y)

    this.updateAimDirection()

    this.hitTriggeredThisFrame = false
    const isPointerDown = this.scene.input.activePointer.leftButtonDown()
    const isPointerJustDown = isPointerDown && !this.wasPointerDown
    this.wasPointerDown = isPointerDown
    const wasHitPressed =
      Phaser.Input.Keyboard.JustDown(this.hitKey) || isPointerJustDown

    if (wasHitPressed && this.hitCooldownRemainingMs <= 0) {
      this.hitTriggeredThisFrame = true
      this.hitDurationRemainingMs = controlsTuning.hitDurationMs
      this.hitCooldownRemainingMs = controlsTuning.hitCooldownMs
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
}
