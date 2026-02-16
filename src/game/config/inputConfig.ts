export type InputAction =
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

export const inputTuning = {
  keyboard: {
    moveUp: 'W',
    moveDown: 'S',
    moveLeft: 'A',
    moveRight: 'D',
    hit: 'SPACE',
    shotFlat: 'ONE',
    shotTopspin: 'TWO',
    shotSlice: 'THREE',
    spinAdjustLeft: 'Q',
    spinAdjustRight: 'E',
    paceModifier: 'SHIFT',
    safetyModifier: 'CTRL',
    pause: 'ESC',
    toggleMode: 'I',
    toggleDebug: 'F3',
  },
  gamepad: {
    moveAxisX: 0,
    moveAxisY: 1,
    aimAxisX: 2,
    aimAxisY: 3,
    chargeButton: 7,
    hitButton: 0,
    shotFlatButton: 2,
    shotTopspinButton: 3,
    shotSliceButton: 1,
    spinAdjustLeftButton: 4,
    spinAdjustRightButton: 5,
    paceModifierButton: 6,
    safetyModifierButton: 10,
    pauseButton: 9,
    deadzone: 0.24,
    aimDeadzone: 0.2,
  },
  pointer: {
    minAimDistance: 8,
  },
} as const
