import Phaser from 'phaser'
import { inputTuning } from '../config/inputConfig'
import type { ShotType } from '../config/shotConfig'

export type GameAction =
  | 'move'
  | 'aim'
  | 'charge_start'
  | 'charge_release'
  | 'shot_flat'
  | 'shot_topspin'
  | 'shot_slice'
  | 'spin_adjust_left'
  | 'spin_adjust_right'
  | 'pace_modifier'
  | 'safety_modifier'
  | 'pause'
  | 'toggle_mode'
  | 'toggle_debug'

export type FrameInputState = {
  move: Phaser.Math.Vector2
  aimDirection: Phaser.Math.Vector2 | null
  chargeStart: boolean
  chargeRelease: boolean
  hitTap: boolean
  pause: boolean
  toggleMode: boolean
  toggleDebug: boolean
  shotTypeSelection: ShotType | null
  chargeRatio: number
  spinAdjust: -1 | 0 | 1
  paceModifierActive: boolean
  safetyModifierActive: boolean
}

export class InputMappingSystem {
  private readonly scene: Phaser.Scene
  private readonly keys: {
    up: Phaser.Input.Keyboard.Key
    down: Phaser.Input.Keyboard.Key
    left: Phaser.Input.Keyboard.Key
    right: Phaser.Input.Keyboard.Key
    hit: Phaser.Input.Keyboard.Key
    shotFlat: Phaser.Input.Keyboard.Key
    shotTopspin: Phaser.Input.Keyboard.Key
    shotSlice: Phaser.Input.Keyboard.Key
    spinAdjustLeft: Phaser.Input.Keyboard.Key
    spinAdjustRight: Phaser.Input.Keyboard.Key
    paceModifier: Phaser.Input.Keyboard.Key
    safetyModifier: Phaser.Input.Keyboard.Key
    pause: Phaser.Input.Keyboard.Key
    toggleMode: Phaser.Input.Keyboard.Key
    toggleDebug: Phaser.Input.Keyboard.Key
  }
  private frameState: FrameInputState = {
    move: new Phaser.Math.Vector2(),
    aimDirection: null,
    chargeStart: false,
    chargeRelease: false,
    hitTap: false,
    pause: false,
    toggleMode: false,
    toggleDebug: false,
    shotTypeSelection: null,
    chargeRatio: 0,
    spinAdjust: 0,
    paceModifierActive: false,
    safetyModifierActive: false,
  }
  private wasPointerDown = false
  private pointerChargeMs = 0
  private gamepadChargeMs = 0
  private previousPadButtons = new Map<number, boolean>()

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    const keyboard = scene.input.keyboard
    if (!keyboard) {
      throw new Error('Keyboard input is unavailable.')
    }

    this.keys = {
      up: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.moveUp]),
      down: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.moveDown]),
      left: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.moveLeft]),
      right: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.moveRight]),
      hit: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.hit]),
      shotFlat: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.shotFlat]),
      shotTopspin: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.shotTopspin]),
      shotSlice: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.shotSlice]),
      spinAdjustLeft: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.spinAdjustLeft]),
      spinAdjustRight: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.spinAdjustRight]),
      paceModifier: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.paceModifier]),
      safetyModifier: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.safetyModifier]),
      pause: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.pause]),
      toggleMode: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.toggleMode]),
      toggleDebug: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[inputTuning.keyboard.toggleDebug]),
    }
  }

  public update(deltaMs: number, playerPosition: Phaser.Math.Vector2, holdMaxMs: number): void {
    const pad = this.scene.input.gamepad?.getPad(0) ?? null
    const padMove = this.getPadMoveVector(pad)
    const keyMove = new Phaser.Math.Vector2(
      (this.keys.right.isDown ? 1 : 0) - (this.keys.left.isDown ? 1 : 0),
      (this.keys.down.isDown ? 1 : 0) - (this.keys.up.isDown ? 1 : 0),
    )
    if (keyMove.lengthSq() > 1) {
      keyMove.normalize()
    }

    const combinedMove = keyMove.clone().add(padMove)
    if (combinedMove.lengthSq() > 1) {
      combinedMove.normalize()
    }

    const pointerDirection = this.getPointerAim(playerPosition)
    const padAim = this.getPadAimVector(pad)
    const aimDirection =
      pointerDirection ?? (padAim.lengthSq() > 0 ? padAim.clone().normalize() : null)

    const pointerDown = this.scene.input.activePointer.leftButtonDown()
    const pointerJustDown = pointerDown && !this.wasPointerDown
    const pointerJustUp = !pointerDown && this.wasPointerDown
    this.wasPointerDown = pointerDown

    const padChargeDown = this.isPadChargeDown(pad)
    const padChargeWasDown = this.previousPadButtons.get(inputTuning.gamepad.chargeButton) ?? false
    const padChargeJustDown = padChargeDown && !padChargeWasDown
    const padChargeJustUp = !padChargeDown && padChargeWasDown

    this.previousPadButtons.set(inputTuning.gamepad.chargeButton, padChargeDown)
    if (pointerJustDown || padChargeJustDown) {
      if (pointerJustDown) {
        this.pointerChargeMs = 0
      }
      if (padChargeJustDown) {
        this.gamepadChargeMs = 0
      }
    }

    if (pointerDown) {
      this.pointerChargeMs = Math.min(holdMaxMs, this.pointerChargeMs + deltaMs)
    }
    if (padChargeDown) {
      this.gamepadChargeMs = Math.min(holdMaxMs, this.gamepadChargeMs + deltaMs)
    }

    const chargeRelease = pointerJustUp || padChargeJustUp
    const chargeStart = pointerJustDown || padChargeJustDown
    const rawChargeMs = Math.max(this.pointerChargeMs, this.gamepadChargeMs)
    const chargeRatio = Phaser.Math.Clamp(rawChargeMs / holdMaxMs, 0, 1)

    if (pointerJustUp) {
      this.pointerChargeMs = 0
    }
    if (padChargeJustUp) {
      this.gamepadChargeMs = 0
    }

    const shotTypeSelection = this.resolveShotSelection(pad)
    const spinAdjust = this.resolveSpinAdjust(pad)
    const paceModifierActive =
      this.keys.paceModifier.isDown ||
      this.getPadIsDown(pad, inputTuning.gamepad.paceModifierButton)
    const safetyModifierActive =
      this.keys.safetyModifier.isDown ||
      this.getPadIsDown(pad, inputTuning.gamepad.safetyModifierButton)
    const hitTap =
      Phaser.Input.Keyboard.JustDown(this.keys.hit) || this.getPadJustPressed(pad, inputTuning.gamepad.hitButton)

    this.frameState = {
      move: combinedMove,
      aimDirection,
      chargeStart,
      chargeRelease,
      hitTap,
      pause:
        Phaser.Input.Keyboard.JustDown(this.keys.pause) ||
        this.getPadJustPressed(pad, inputTuning.gamepad.pauseButton),
      toggleMode: Phaser.Input.Keyboard.JustDown(this.keys.toggleMode),
      toggleDebug: Phaser.Input.Keyboard.JustDown(this.keys.toggleDebug),
      shotTypeSelection,
      chargeRatio,
      spinAdjust,
      paceModifierActive,
      safetyModifierActive,
    }
  }

  public getFrameInput(): FrameInputState {
    return {
      ...this.frameState,
      move: this.frameState.move.clone(),
      aimDirection: this.frameState.aimDirection ? this.frameState.aimDirection.clone() : null,
    }
  }

  private resolveShotSelection(pad: Phaser.Input.Gamepad.Gamepad | null): ShotType | null {
    if (Phaser.Input.Keyboard.JustDown(this.keys.shotFlat) || this.getPadJustPressed(pad, inputTuning.gamepad.shotFlatButton)) {
      return 'flat'
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.keys.shotTopspin) ||
      this.getPadJustPressed(pad, inputTuning.gamepad.shotTopspinButton)
    ) {
      return 'topspin'
    }
    if (
      Phaser.Input.Keyboard.JustDown(this.keys.shotSlice) ||
      this.getPadJustPressed(pad, inputTuning.gamepad.shotSliceButton)
    ) {
      return 'slice'
    }

    return null
  }

  private resolveSpinAdjust(pad: Phaser.Input.Gamepad.Gamepad | null): -1 | 0 | 1 {
    const leftPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.spinAdjustLeft) ||
      this.getPadJustPressed(pad, inputTuning.gamepad.spinAdjustLeftButton)
    const rightPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.spinAdjustRight) ||
      this.getPadJustPressed(pad, inputTuning.gamepad.spinAdjustRightButton)
    if (leftPressed === rightPressed) {
      return 0
    }
    return rightPressed ? 1 : -1
  }

  private getPointerAim(playerPosition: Phaser.Math.Vector2): Phaser.Math.Vector2 | null {
    const pointerWorld = this.scene.input.activePointer.positionToCamera(
      this.scene.cameras.main,
    ) as Phaser.Math.Vector2 | null
    if (!pointerWorld) {
      return null
    }

    const aim = new Phaser.Math.Vector2(pointerWorld.x - playerPosition.x, pointerWorld.y - playerPosition.y)
    if (aim.lengthSq() < inputTuning.pointer.minAimDistance * inputTuning.pointer.minAimDistance) {
      return null
    }

    return aim.normalize()
  }

  private getPadMoveVector(pad: Phaser.Input.Gamepad.Gamepad | null): Phaser.Math.Vector2 {
    if (!pad) {
      return new Phaser.Math.Vector2()
    }

    const x = pad.axes[inputTuning.gamepad.moveAxisX]?.getValue() ?? 0
    const y = pad.axes[inputTuning.gamepad.moveAxisY]?.getValue() ?? 0
    const vector = new Phaser.Math.Vector2(x, y)
    if (vector.lengthSq() < inputTuning.gamepad.deadzone * inputTuning.gamepad.deadzone) {
      return new Phaser.Math.Vector2()
    }

    return vector
  }

  private getPadAimVector(pad: Phaser.Input.Gamepad.Gamepad | null): Phaser.Math.Vector2 {
    if (!pad) {
      return new Phaser.Math.Vector2()
    }

    const x = pad.axes[inputTuning.gamepad.aimAxisX]?.getValue() ?? 0
    const y = pad.axes[inputTuning.gamepad.aimAxisY]?.getValue() ?? 0
    const vector = new Phaser.Math.Vector2(x, y)
    if (vector.lengthSq() < inputTuning.gamepad.aimDeadzone * inputTuning.gamepad.aimDeadzone) {
      return new Phaser.Math.Vector2()
    }

    return vector
  }

  private isPadChargeDown(pad: Phaser.Input.Gamepad.Gamepad | null): boolean {
    if (!pad) {
      return false
    }

    const button = pad.buttons[inputTuning.gamepad.chargeButton]
    if (!button) {
      return false
    }

    return button.pressed || button.value > 0.3
  }

  private getPadJustPressed(pad: Phaser.Input.Gamepad.Gamepad | null, buttonIndex: number): boolean {
    if (!pad) {
      return false
    }

    const button = pad.buttons[buttonIndex]
    const isDown = button ? button.pressed || button.value > 0.2 : false
    const key = 1000 + buttonIndex
    const wasDown = this.previousPadButtons.get(key) ?? false
    this.previousPadButtons.set(key, isDown)
    return isDown && !wasDown
  }

  private getPadIsDown(pad: Phaser.Input.Gamepad.Gamepad | null, buttonIndex: number): boolean {
    if (!pad) {
      return false
    }

    const button = pad.buttons[buttonIndex]
    if (!button) {
      return false
    }

    return button.pressed || button.value > 0.2
  }
}
