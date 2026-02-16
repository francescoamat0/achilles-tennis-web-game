import Phaser from 'phaser'
import { Player } from '../entities/Player'
import { Ball } from '../entities/Ball'
import { Opponent } from '../entities/Opponent'
import { courtDimensions, courtPalette, playerTuning, worldBounds } from '../config/gameConfig'
import { controlsTuning } from '../config/controlsConfig'
import { rulesTuning } from '../config/rulesConfig'
import { aiDifficultyTuning, aiTuning, type AIDifficulty, type AIState } from '../config/aiConfig'
import { matchTuning, type MatchPhase, type TrajectoryAidIntensity } from '../config/matchConfig'
import { achillesModeTuning } from '../config/achillesConfig'
import { ScoringSystem, type Side } from '../systems/ScoringSystem'
import {
  precisionModeTuning,
  shotContextTuning,
  type ShotType,
  type TimingQuality,
  shotTypeTuning,
  timingQualityTuning,
  shotPowerTuning,
} from '../config/shotConfig'
import { ReadabilitySystem } from '../systems/ReadabilitySystem'
import { InputMappingSystem, type FrameInputState } from '../systems/InputMappingSystem'
import { AITacticsSystem } from '../systems/AITacticsSystem'
import { CoachingSystem } from '../systems/CoachingSystem'
import { CoachOverlay } from '../ui/CoachOverlay'
import { PauseMenu, type PauseMenuAction } from '../ui/PauseMenu'
import { AudioSystem } from '../systems/AudioSystem'
import { createDefaultMatchOptions, type MatchOptions } from '../types/MatchOptions'
import type { AudioMixState } from '../config/audioConfig'

type ServiceBox = 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right'

type TimingEvaluation = {
  quality: TimingQuality
  severity: number
  delta: number
}

export class CourtScene extends Phaser.Scene {
  private player!: Player
  private opponent!: Opponent
  private ball!: Ball
  private inputMapping!: InputMappingSystem
  private readabilitySystem!: ReadabilitySystem
  private aiTacticsSystem!: AITacticsSystem
  private coachingSystem!: CoachingSystem
  private coachOverlay!: CoachOverlay
  private pauseMenu!: PauseMenu
  private audioSystem!: AudioSystem
  private debugPanel!: Phaser.GameObjects.Rectangle
  private arenaTitleText!: Phaser.GameObjects.Text
  private debugText!: Phaser.GameObjects.Text
  private scorePlayerRowBg!: Phaser.GameObjects.Rectangle
  private scoreOpponentRowBg!: Phaser.GameObjects.Rectangle
  private scorePlayerNameText!: Phaser.GameObjects.Text
  private scoreOpponentNameText!: Phaser.GameObjects.Text
  private scorePlayerSetText!: Phaser.GameObjects.Text
  private scoreOpponentSetText!: Phaser.GameObjects.Text
  private scorePlayerPointsText!: Phaser.GameObjects.Text
  private scoreOpponentPointsText!: Phaser.GameObjects.Text
  private scorePlayerServeDot!: Phaser.GameObjects.Arc
  private scoreOpponentServeDot!: Phaser.GameObjects.Arc
  private aimGuide!: Phaser.GameObjects.Graphics
  private bounceIndicator!: Phaser.GameObjects.Graphics
  private matchOptions: MatchOptions = createDefaultMatchOptions()
  private trajectoryAidIntensity: TrajectoryAidIntensity = this.matchOptions.trajectoryAidIntensity
  private precisionModeEnabled = false
  private isPaused = false
  private debugEnabled = true
  private hitFlashRemainingMs = 0
  private bounceFlashMs = 0
  private readonly lastBounceVisualPoint = new Phaser.Math.Vector2()

  private playerMovementBounds!: Phaser.Geom.Rectangle
  private opponentMovementBounds!: Phaser.Geom.Rectangle

  private matchPhase: MatchPhase = 'pre_serve'
  private serverSide: Side = 'player'
  private expectedHitter: Side = 'player'
  private rallyLastHitter: Side = 'player'
  private serveIsDeuceCourt = true
  private expectedServeBox: ServiceBox = 'top_left'
  private shotActive = false
  private currentShotIsServe = true
  private currentShotBounceCount = 0
  private serveAttempt: 1 | 2 = 1
  private pendingPointResetMs = 0

  private ruleState = 'INIT'
  private ruleDetail = ''
  private lastTimingQuality: TimingQuality = 'perfect'
  private lastShotType: ShotType = 'flat'

  private aiState: AIState = 'reposition'
  private aiDifficulty: AIDifficulty = aiTuning.defaultDifficulty
  private aiReactionRemainingMs = 0
  private aiTargetRefreshRemainingMs = 0
  private aiPrepareArmed = false
  private readonly aiPrepareTarget = new Phaser.Math.Vector2()
  private pendingPlayerSwingMs = 0
  private pendingPlayerSwingPowerMul = 1
  private achillesModeEnabled: boolean = achillesModeTuning.defaultEnabled

  private readonly scoring = new ScoringSystem()

  constructor() {
    super('CourtScene')
  }

  public init(data?: { options?: MatchOptions }): void {
    this.matchOptions = data?.options ? { ...data.options, audioMix: { ...data.options.audioMix } } : createDefaultMatchOptions()
    this.aiDifficulty = this.matchOptions.difficulty
    this.achillesModeEnabled = this.matchOptions.achillesMode
    this.trajectoryAidIntensity = this.matchOptions.trajectoryAidIntensity
    this.precisionModeEnabled = this.matchOptions.precisionMode
    this.debugEnabled = this.matchOptions.debugEnabled
    this.isPaused = false
  }

  public create(): void {
    this.scoring.reset()
    this.physics.world.setBounds(0, 0, worldBounds.width, worldBounds.height)
    this.playerMovementBounds = this.getPlayerMovementBounds()
    this.opponentMovementBounds = this.getOpponentMovementBounds()

    this.createPlayerTexture()
    this.createOpponentTexture()
    this.drawCourt()

    this.player = new Player(this, worldBounds.width / 2, worldBounds.height - 180)
    this.opponent = new Opponent(this, worldBounds.width / 2, worldBounds.height / 2 - aiTuning.homeYOffset)
    this.ball = new Ball(this, worldBounds.width / 2, worldBounds.height - 250)
    this.inputMapping = new InputMappingSystem(this)
    this.readabilitySystem = new ReadabilitySystem(this)
    this.aiTacticsSystem = new AITacticsSystem()
    this.coachingSystem = new CoachingSystem()
    this.coachOverlay = new CoachOverlay(this)
    this.pauseMenu = new PauseMenu(this)
    this.audioSystem = new AudioSystem(this)
    this.audioSystem.setMix(this.matchOptions.audioMix)
    this.coachingSystem.setEnabled(this.matchOptions.coachHints)
    this.applyAchillesMode(this.achillesModeEnabled, true)

    this.cameras.main.setBounds(0, 0, worldBounds.width, worldBounds.height)
    this.cameras.main.setScroll(0, 0)

    this.createDebugOverlay()
    this.createScoreboardOverlay()
    this.createAimGuide()
    this.createBounceIndicator()
    this.setDebugVisibility(this.debugEnabled)

    this.beginPoint(true)
    this.coachingSystem.pushEvent({ type: 'match_start' }, this.time.now)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.audioSystem.destroy()
    })
  }

  public update(_: number, delta: number): void {
    this.player.clearFrameFlags()
    this.inputMapping.update(delta, new Phaser.Math.Vector2(this.player.x, this.player.y), shotPowerTuning.holdMaxMs)
    const input = this.inputMapping.getFrameInput()
    this.handleGlobalInput(input)

    if (this.isPaused) {
      this.aimGuide.clear()
      this.resolvePauseMenuInput()
      this.updateCoachPrompt()
      this.updateDebugText()
      this.updateScoreboardText()
      return
    }

    this.player.setMoveIntent(input.move)
    this.player.setAimDirection(input.aimDirection)
    this.player.setChargeState(!input.chargeRelease && input.chargeRatio > 0, input.chargeRatio)
    if (input.shotTypeSelection) {
      this.player.setSelectedShotType(input.shotTypeSelection)
    }
    if (input.chargeRelease) {
      this.player.triggerChargeReleaseHit(input.chargeRatio)
    } else if (input.hitTap) {
      this.player.triggerTapHit()
    }

    this.player.update(delta)

    if (this.matchPhase === 'between_points') {
      this.updateBetweenPoints(delta)
      this.updateOpponentReposition(delta)
    } else {
      if (this.matchPhase === 'pre_serve' && !this.shotActive) {
        this.syncBallToServer()
      }
      this.handlePlayerHitInput()
      this.updateOpponentAI(delta)

      if (this.shotActive) {
        this.ball.update(delta)
        this.resolveNetCollisionAndRules()
        this.resolveBounceRules()
      }
    }

    this.audioSystem.update(delta)
    const readabilityBallState = {
      position: this.ball.getPosition(),
      velocity: this.ball.getVelocity(),
      height: this.ball.getHeight(),
      active: this.shotActive,
      bouncedThisFrame: this.ball.didBounceThisFrame(),
      lastBouncePosition: this.ball.getLastBouncePosition(),
    }
    this.readabilitySystem.update(delta, readabilityBallState, {
      aidIntensity: this.trajectoryAidIntensity,
      isInsidePlayableArea: (point) => this.isInsideSinglesCourt(point),
    })
    this.readabilitySystem.render(readabilityBallState, this.trajectoryAidIntensity)
    this.drawAimGuide()
    this.updateBounceIndicator(delta)
    this.updateHitFlash(delta)
    this.updateCoachPrompt()
    this.updateDebugText()
    this.updateScoreboardText()
  }

  private handleGlobalInput(input: FrameInputState): void {
    if (input.toggleMode) {
      this.applyAchillesMode(!this.achillesModeEnabled, false)
    }

    if (input.toggleDebug) {
      this.debugEnabled = !this.debugEnabled
      this.matchOptions.debugEnabled = this.debugEnabled
      this.setDebugVisibility(this.debugEnabled)
    }

    if (!input.pause) {
      return
    }

    if (this.pauseMenu.isOpen()) {
      this.isPaused = false
      this.pauseMenu.close()
      this.physics.world.resume()
      this.audioSystem.emit('pause_close')
    } else {
      this.isPaused = true
      this.physics.world.pause()
      this.player.setMoveIntent(new Phaser.Math.Vector2())
      this.opponent.stopMovement()
      this.pauseMenu.open(this.matchOptions)
      this.audioSystem.emit('pause_open')
    }
  }

  private resolvePauseMenuInput(): void {
    const action = this.pauseMenu.resolveAction()
    if (!action) {
      return
    }
    this.audioSystem.emit('ui_confirm')
    this.applyPauseAction(action)
    if (action !== 'restart') {
      this.pauseMenu.refresh(this.matchOptions)
    }
  }

  private applyPauseAction(action: PauseMenuAction): void {
    const adjustMix = (channel: keyof AudioMixState, delta: number): void => {
      this.matchOptions.audioMix[channel] = Phaser.Math.Clamp(this.matchOptions.audioMix[channel] + delta, 0, 1)
      this.audioSystem.setMix(this.matchOptions.audioMix)
    }

    if (action === 'resume') {
      this.isPaused = false
      this.pauseMenu.close()
      this.physics.world.resume()
      this.audioSystem.emit('pause_close')
      return
    }
    if (action === 'restart') {
      this.scene.restart({ options: this.matchOptions })
      return
    }
    if (action === 'toggle_debug') {
      this.debugEnabled = !this.debugEnabled
      this.matchOptions.debugEnabled = this.debugEnabled
      this.setDebugVisibility(this.debugEnabled)
      return
    }
    if (action === 'toggle_coach') {
      this.matchOptions.coachHints = !this.matchOptions.coachHints
      this.coachingSystem.setEnabled(this.matchOptions.coachHints)
      return
    }
    if (action === 'toggle_precision') {
      this.matchOptions.precisionMode = !this.matchOptions.precisionMode
      this.precisionModeEnabled = this.matchOptions.precisionMode
      return
    }
    if (action === 'cycle_trajectory') {
      this.matchOptions.trajectoryAidIntensity = this.cycleTrajectoryAid(this.matchOptions.trajectoryAidIntensity)
      this.trajectoryAidIntensity = this.matchOptions.trajectoryAidIntensity
      return
    }
    if (action === 'mix_master_up') {
      adjustMix('master', 0.04)
      return
    }
    if (action === 'mix_master_down') {
      adjustMix('master', -0.04)
      return
    }
    if (action === 'mix_sfx_up') {
      adjustMix('sfx', 0.04)
      return
    }
    if (action === 'mix_sfx_down') {
      adjustMix('sfx', -0.04)
      return
    }
    if (action === 'mix_ambience_up') {
      adjustMix('ambience', 0.04)
      return
    }
    if (action === 'mix_ambience_down') {
      adjustMix('ambience', -0.04)
      return
    }
    if (action === 'mix_music_up') {
      adjustMix('music', 0.04)
      return
    }
    if (action === 'mix_music_down') {
      adjustMix('music', -0.04)
    }
  }

  private setDebugVisibility(enabled: boolean): void {
    if (this.debugPanel) {
      this.debugPanel.setVisible(enabled)
    }
    if (this.debugText) {
      this.debugText.setVisible(enabled)
    }
  }

  private updateCoachPrompt(): void {
    if (!this.matchOptions.coachHints || this.isPaused) {
      this.coachOverlay.setPrompt(null)
      return
    }

    const prompt = this.coachingSystem.getActivePrompt(this.time.now)
    this.coachOverlay.setPrompt(prompt ? prompt.text : null)
  }

  private cycleTrajectoryAid(current: TrajectoryAidIntensity): TrajectoryAidIntensity {
    if (current === 'off') return 'normal'
    if (current === 'normal') return 'high'
    return 'off'
  }

  private applyAchillesMode(enabled: boolean, isInitial: boolean): void {
    this.achillesModeEnabled = enabled
    this.matchOptions.achillesMode = enabled

    const movementMul = enabled ? achillesModeTuning.movementSpeedMultiplier : 1
    const hitCooldownMul = enabled ? achillesModeTuning.hitCooldownMultiplier : 1

    this.player.setInjuredMode(enabled)
    this.player.setMovementSpeedMultiplier(movementMul)
    this.player.setHitCooldownMultiplier(hitCooldownMul)

    this.opponent.setInjuredMode(enabled)
    this.opponent.setMovementSpeedMultiplier(movementMul)
    if (this.arenaTitleText) {
      this.arenaTitleText.setText(this.getArenaTitle())
    }

    if (!isInitial) {
      this.ruleState = enabled ? 'ACHILLES_MODE_ON' : 'ACHILLES_MODE_OFF'
      this.ruleDetail = enabled
        ? 'Achilles mode active: visual-only brace + crutch presentation'
        : 'Achilles mode disabled'
    }
  }

  private drawCourt(): void {
    const g = this.add.graphics()
    const stroke = courtDimensions.lineWidth
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const { width, height, singlesWidth, serviceLineOffset, centerMarkLength } = courtDimensions

    const halfOuterW = width / 2
    const halfOuterH = height / 2
    const halfSinglesW = singlesWidth / 2

    g.fillStyle(courtPalette.arenaDark, 1)
    g.fillRect(0, 0, worldBounds.width, worldBounds.height)
    g.fillStyle(courtPalette.arenaMid, 0.9)
    g.fillRoundedRect(
      centerX - halfOuterW - 170,
      centerY - halfOuterH - 112,
      width + 340,
      height + 224,
      42,
    )
    g.fillStyle(courtPalette.arenaGlow, 0.28)
    g.fillRoundedRect(
      centerX - halfOuterW - 120,
      centerY - halfOuterH - 74,
      width + 240,
      height + 148,
      36,
    )

    g.fillStyle(0x081a4a, 0.96)
    g.fillPoints(
      [
        new Phaser.Geom.Point(0, 88),
        new Phaser.Geom.Point(centerX - halfOuterW - 106, centerY - halfOuterH + 36),
        new Phaser.Geom.Point(centerX - halfOuterW - 106, centerY + halfOuterH - 36),
        new Phaser.Geom.Point(0, worldBounds.height - 88),
      ],
      true,
    )
    g.fillPoints(
      [
        new Phaser.Geom.Point(worldBounds.width, 88),
        new Phaser.Geom.Point(centerX + halfOuterW + 106, centerY - halfOuterH + 36),
        new Phaser.Geom.Point(centerX + halfOuterW + 106, centerY + halfOuterH - 36),
        new Phaser.Geom.Point(worldBounds.width, worldBounds.height - 88),
      ],
      true,
    )

    g.fillStyle(0x08153d, 0.95)
    g.fillRoundedRect(centerX - halfOuterW - 132, centerY - halfOuterH - 96, width + 264, 64, 16)

    this.arenaTitleText = this.add
      .text(centerX, centerY - halfOuterH - 82, this.getArenaTitle(), {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#dbe8ff',
      })
      .setOrigin(0.5, 0)
      .setAlpha(0.94)

    this.add
      .text(centerX, centerY - 14, 'TORINO', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#d6e6ff',
      })
      .setOrigin(0.5, 0.5)
      .setAlpha(0.34)

    this.add
      .text(centerX, centerY + halfOuterH - 20, 'TORINO', {
        fontFamily: 'monospace',
        fontSize: '26px',
        color: '#e4edff',
      })
      .setOrigin(0.5, 0.5)
      .setAlpha(0.72)

    g.fillStyle(courtPalette.courtOuter, 1)
    g.fillRoundedRect(centerX - halfOuterW, centerY - halfOuterH, width, height, 20)

    g.fillStyle(courtPalette.courtInner, 1)
    g.fillRoundedRect(centerX - halfSinglesW, centerY - halfOuterH, singlesWidth, height, 16)

    g.lineStyle(stroke, courtPalette.line, 1)

    g.strokeRoundedRect(centerX - halfOuterW, centerY - halfOuterH, width, height, 20)
    g.strokeRoundedRect(centerX - halfSinglesW, centerY - halfOuterH, singlesWidth, height, 16)

    g.lineBetween(centerX - halfSinglesW, centerY, centerX + halfSinglesW, centerY)

    const serviceTopY = centerY - serviceLineOffset
    const serviceBottomY = centerY + serviceLineOffset
    g.lineBetween(centerX - halfSinglesW, serviceTopY, centerX + halfSinglesW, serviceTopY)
    g.lineBetween(centerX - halfSinglesW, serviceBottomY, centerX + halfSinglesW, serviceBottomY)

    g.lineBetween(centerX, serviceTopY, centerX, serviceBottomY)

    g.lineBetween(centerX, centerY - halfOuterH, centerX, centerY - halfOuterH + centerMarkLength)
    g.lineBetween(centerX, centerY + halfOuterH - centerMarkLength, centerX, centerY + halfOuterH)

    const netY = centerY
    const netLeft = centerX - halfOuterW
    const netWidth = width
    const netHeight = 12
    const meshTop = netY - netHeight / 2
    const meshBottom = netY + netHeight / 2

    g.fillStyle(courtPalette.net, 0.95)
    g.fillRect(netLeft, meshTop, netWidth, netHeight)

    g.lineStyle(2, courtPalette.netPost, 1)
    g.lineBetween(netLeft - 6, netY - 28, netLeft - 6, netY + 28)
    g.lineBetween(netLeft + netWidth + 6, netY - 28, netLeft + netWidth + 6, netY + 28)

    g.lineStyle(1, courtPalette.netPost, 0.25)
    for (let x = netLeft + 8; x < netLeft + netWidth; x += 16) {
      g.lineBetween(x, meshTop, x, meshBottom)
    }
    g.lineStyle(1, courtPalette.netPost, 0.35)
    g.lineBetween(netLeft, netY, netLeft + netWidth, netY)

    this.add.rectangle(centerX, centerY + 10, width + 10, 22, 0x0e1730, 0.22).setDepth(-1)
  }

  private createPlayerTexture(): void {
    this.createCharacterTextureSet({
      normalKey: 'player',
      achillesKey: 'player_achilles',
      shadowColor: courtPalette.playerShadow,
      outlineColor: courtPalette.playerOutline,
      shirtColor: 0x66d0ff,
      shirtAccentColor: 0xb2e7ff,
      shortColor: 0x1f385d,
      skinColor: 0xffddb5,
      hairColor: 0x624a39,
      shoeColor: 0xeef6ff,
      braceColor: 0x9dd2ff,
      racketFrameColor: 0xf3f8ff,
      racketStringColor: 0xa8c7f2,
      racketGripColor: 0x394866,
      racketHand: 'right',
      crutchSide: 'left',
    })
  }

  private createOpponentTexture(): void {
    this.createCharacterTextureSet({
      normalKey: 'opponent',
      achillesKey: 'opponent_achilles',
      shadowColor: 0x1f4a67,
      outlineColor: 0x17374f,
      shirtColor: 0x5ab0df,
      shirtAccentColor: 0xa8dfff,
      shortColor: 0x173d64,
      skinColor: 0xffd1ad,
      hairColor: 0x382c26,
      shoeColor: 0xe7f3ff,
      braceColor: 0x9dd2ff,
      racketFrameColor: 0xf1f7ff,
      racketStringColor: 0x9ec0ee,
      racketGripColor: 0x354767,
      racketHand: 'left',
      crutchSide: 'right',
    })
  }

  private createCharacterTextureSet(style: {
    normalKey: string
    achillesKey: string
    shadowColor: number
    outlineColor: number
    shirtColor: number
    shirtAccentColor: number
    shortColor: number
    skinColor: number
    hairColor: number
    shoeColor: number
    braceColor: number
    racketFrameColor: number
    racketStringColor: number
    racketGripColor: number
    racketHand: 'left' | 'right'
    crutchSide: 'left' | 'right'
  }): void {
    if (this.textures.exists(style.normalKey) && this.textures.exists(style.achillesKey)) {
      return
    }

    const size = 64

    const normal = this.add.graphics()
    normal.setVisible(false)
    this.drawCharacterFrame(normal, style, false)
    normal.generateTexture(style.normalKey, size, size)
    normal.destroy()

    const achilles = this.add.graphics()
    achilles.setVisible(false)
    this.drawCharacterFrame(achilles, style, true)
    achilles.generateTexture(style.achillesKey, size, size)
    achilles.destroy()
  }

  private drawCharacterFrame(
    g: Phaser.GameObjects.Graphics,
    style: {
      shadowColor: number
      outlineColor: number
      shirtColor: number
      shirtAccentColor: number
      shortColor: number
      skinColor: number
      hairColor: number
      shoeColor: number
      braceColor: number
      racketFrameColor: number
      racketStringColor: number
      racketGripColor: number
      racketHand: 'left' | 'right'
      crutchSide: 'left' | 'right'
    },
    injured: boolean,
  ): void {
    const centerX = 32
    const bodyShiftX = injured ? (style.crutchSide === 'right' ? -1 : 1) : 0
    const shadowAlpha = injured ? 0.3 : 0.24
    const torsoTopY = injured ? 21 : 22
    const leftKneeY = injured ? 42 : 40
    const leftFootY = injured ? 49 : 50
    const rightKneeY = injured ? 40 : 41
    const rightFootY = 50

    g.fillStyle(style.shadowColor, shadowAlpha)
    g.fillEllipse(centerX + bodyShiftX, 50, 31, 11)

    g.lineStyle(5, style.shortColor, 1)
    g.lineBetween(centerX - 5 + bodyShiftX, 37, centerX - 5 + bodyShiftX, leftKneeY)
    g.lineBetween(centerX + 4 + bodyShiftX, 37, centerX + 4 + bodyShiftX, rightKneeY)
    g.lineStyle(4, style.shortColor, 1)
    g.lineBetween(centerX - 5 + bodyShiftX, leftKneeY, centerX - 6 + bodyShiftX, leftFootY)
    g.lineBetween(centerX + 4 + bodyShiftX, rightKneeY, centerX + 5 + bodyShiftX, rightFootY)

    g.fillStyle(style.shoeColor, 1)
    g.fillRoundedRect(centerX - 11 + bodyShiftX, leftFootY - 1, 10, 4, 1)
    g.fillRoundedRect(centerX + 1 + bodyShiftX, rightFootY - 1, 10, 4, 1)

    g.fillStyle(style.shortColor, 1)
    g.fillRoundedRect(centerX - 10 + bodyShiftX, 33, 20, 7, 2)

    g.fillStyle(style.shirtColor, 1)
    g.fillPoints(
      [
        new Phaser.Geom.Point(centerX - 11 + bodyShiftX, torsoTopY),
        new Phaser.Geom.Point(centerX + 10 + bodyShiftX, torsoTopY + 1),
        new Phaser.Geom.Point(centerX + 9 + bodyShiftX, 35),
        new Phaser.Geom.Point(centerX - 8 + bodyShiftX, 36),
      ],
      true,
    )
    g.lineStyle(2, style.outlineColor, 1)
    g.strokePoints(
      [
        new Phaser.Geom.Point(centerX - 11 + bodyShiftX, torsoTopY),
        new Phaser.Geom.Point(centerX + 10 + bodyShiftX, torsoTopY + 1),
        new Phaser.Geom.Point(centerX + 9 + bodyShiftX, 35),
        new Phaser.Geom.Point(centerX - 8 + bodyShiftX, 36),
      ],
      true,
      true,
    )
    g.fillStyle(style.shirtAccentColor, 0.95)
    g.fillRoundedRect(centerX - 3 + bodyShiftX, torsoTopY + 2, 8, 3, 1)

    const racketHandSign = style.racketHand === 'right' ? 1 : -1
    const shoulderX = centerX + bodyShiftX + 8 * racketHandSign
    const shoulderY = torsoTopY + 7
    const handX = centerX + bodyShiftX + 14 * racketHandSign
    const handY = 35
    const offArmX = centerX + bodyShiftX - 9 * racketHandSign

    g.lineStyle(3.8, style.skinColor, 1)
    g.lineBetween(shoulderX, shoulderY, handX, handY)
    g.lineStyle(3.4, style.skinColor, 0.95)
    g.lineBetween(offArmX, shoulderY + 2, offArmX - 3 * racketHandSign, 35)
    g.fillStyle(style.skinColor, 1)
    g.fillCircle(handX, handY, 2.2)

    const handleEndX = handX + 6 * racketHandSign
    const handleEndY = handY - 8
    const racketCenterX = handX + 9 * racketHandSign
    const racketCenterY = handY - 15
    g.lineStyle(2.4, style.racketGripColor, 1)
    g.lineBetween(handX, handY, handleEndX, handleEndY)
    g.lineStyle(1.8, style.racketFrameColor, 1)
    g.strokeEllipse(racketCenterX, racketCenterY, 11, 15)
    g.lineStyle(1, style.racketStringColor, 0.92)
    g.lineBetween(racketCenterX - 2, racketCenterY - 6, racketCenterX - 2, racketCenterY + 6)
    g.lineBetween(racketCenterX + 2, racketCenterY - 6, racketCenterX + 2, racketCenterY + 6)
    g.lineBetween(racketCenterX - 3, racketCenterY, racketCenterX + 3, racketCenterY)

    g.fillStyle(style.skinColor, 1)
    g.fillCircle(centerX + bodyShiftX, 14, 7)
    g.lineStyle(2, style.outlineColor, 1)
    g.strokeCircle(centerX + bodyShiftX, 14, 7)
    g.fillStyle(style.hairColor, 0.95)
    g.fillEllipse(centerX + bodyShiftX, 10, 9, 4)

    if (injured) {
      const crutchSign = style.crutchSide === 'right' ? 1 : -1
      const braceIsRight = crutchSign === 1
      const braceX = braceIsRight ? centerX + 1 + bodyShiftX : centerX - 11 + bodyShiftX
      const braceY = braceIsRight ? rightFootY - 5 : leftFootY - 5
      g.fillStyle(style.braceColor, 0.98)
      g.fillRoundedRect(braceX, braceY, 9, 4, 1)
      g.lineStyle(1.8, 0xe6f2ff, 1)
      g.lineBetween(braceX + 1, braceY + 2, braceX + 8, braceY + 2)
      const crutchTopX = centerX + bodyShiftX + 12 * crutchSign
      const crutchTopY = 23
      const crutchBottomX = centerX + bodyShiftX + 18 * crutchSign
      const crutchBottomY = 52
      g.lineStyle(2.4, 0xf0f6ff, 1)
      g.lineBetween(crutchTopX, crutchTopY, crutchBottomX, crutchBottomY)
      g.fillStyle(0xf0f6ff, 1)
      g.fillCircle(crutchTopX, crutchTopY, 1.5)
    }
  }

  private createDebugOverlay(): void {
    const panelWidth = 470
    const panelHeight = 162
    const panelX = worldBounds.width - panelWidth - 16
    const panelY = 14
    this.debugPanel = this.add.rectangle(panelX, panelY, panelWidth, panelHeight, 0x0f1b18, 0.76)
    this.debugPanel.setOrigin(0, 0)
    this.debugPanel.setStrokeStyle(2, 0x2a4e45, 1)
    this.debugPanel.setScrollFactor(0)

    this.debugText = this.add
      .text(panelX + 8, panelY + 8, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: courtPalette.debugText,
      })
      .setScrollFactor(0)
  }

  private createScoreboardOverlay(): void {
    const panelX = 20
    const panelY = worldBounds.height - 112
    const panelW = 286
    const panelH = 92
    const headerH = 22
    const rowH = 32
    const nameColW = 178
    const setColW = 46
    const pointsColW = 56
    const firstRowY = panelY + headerH
    const secondRowY = firstRowY + rowH
    const setColX = panelX + nameColW
    const pointsColX = setColX + setColW

    this.add
      .rectangle(panelX, panelY, panelW, panelH, courtPalette.scorePanelBg, 0.92)
      .setOrigin(0, 0)
      .setScrollFactor(0)

    const chrome = this.add.graphics().setScrollFactor(0)
    chrome.lineStyle(2, courtPalette.scorePanelBorder, 0.98)
    chrome.strokeRoundedRect(panelX, panelY, panelW, panelH, 8)
    chrome.lineStyle(1, courtPalette.scorePanelBorder, 0.7)
    chrome.lineBetween(panelX + nameColW, panelY, panelX + nameColW, panelY + panelH)
    chrome.lineBetween(panelX + nameColW + setColW, panelY, panelX + nameColW + setColW, panelY + panelH)
    chrome.lineBetween(panelX, panelY + headerH, panelX + panelW, panelY + headerH)
    chrome.lineBetween(panelX, panelY + headerH + rowH, panelX + panelW, panelY + headerH + rowH)

    this.scorePlayerRowBg = this.add
      .rectangle(panelX + 1, firstRowY + 1, panelW - 2, rowH - 2, courtPalette.scoreRowServing, 0.42)
      .setOrigin(0, 0)
      .setScrollFactor(0)
    this.scoreOpponentRowBg = this.add
      .rectangle(panelX + 1, secondRowY + 1, panelW - 2, rowH - 2, courtPalette.scoreRowNeutral, 0.26)
      .setOrigin(0, 0)
      .setScrollFactor(0)

    this.add
      .rectangle(setColX + 1, firstRowY + 1, setColW - 2, rowH - 2, courtPalette.scoreSetCell, 0.52)
      .setOrigin(0, 0)
      .setScrollFactor(0)
    this.add
      .rectangle(setColX + 1, secondRowY + 1, setColW - 2, rowH - 2, courtPalette.scoreSetCell, 0.42)
      .setOrigin(0, 0)
      .setScrollFactor(0)
    this.add
      .rectangle(pointsColX + 1, firstRowY + 1, pointsColW - 2, rowH - 2, courtPalette.scorePointsCell, 0.65)
      .setOrigin(0, 0)
      .setScrollFactor(0)
    this.add
      .rectangle(pointsColX + 1, secondRowY + 1, pointsColW - 2, rowH - 2, courtPalette.scorePointsCell, 0.58)
      .setOrigin(0, 0)
      .setScrollFactor(0)

    this.add
      .text(setColX + setColW / 2, panelY + 3, 'SET', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: courtPalette.scoreHeaderText,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
    this.add
      .text(pointsColX + pointsColW / 2, panelY + 3, 'PTS', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: courtPalette.scoreHeaderText,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)

    this.scorePlayerServeDot = this.add
      .circle(panelX + 11, firstRowY + rowH / 2, 4.5, courtPalette.scoreServeDot, 0.95)
      .setScrollFactor(0)
    this.scoreOpponentServeDot = this.add
      .circle(panelX + 11, secondRowY + rowH / 2, 4.5, courtPalette.scoreServeDot, 0.22)
      .setScrollFactor(0)

    this.scorePlayerNameText = this.add
      .text(panelX + 24, firstRowY + 7, 'PLAYER', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: courtPalette.scoreNameText,
      })
      .setScrollFactor(0)
    this.scoreOpponentNameText = this.add
      .text(panelX + 24, secondRowY + 7, 'OPPONENT', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: courtPalette.scoreNameText,
      })
      .setScrollFactor(0)

    this.scorePlayerSetText = this.add
      .text(setColX + setColW / 2, firstRowY + 7, '0', {
        fontFamily: 'monospace',
        fontSize: '17px',
        color: courtPalette.scoreValueText,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
    this.scoreOpponentSetText = this.add
      .text(setColX + setColW / 2, secondRowY + 7, '0', {
        fontFamily: 'monospace',
        fontSize: '17px',
        color: courtPalette.scoreValueText,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)

    this.scorePlayerPointsText = this.add
      .text(pointsColX + pointsColW / 2, firstRowY + 7, '0', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: courtPalette.scoreValueText,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
    this.scoreOpponentPointsText = this.add
      .text(pointsColX + pointsColW / 2, secondRowY + 7, '0', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: courtPalette.scoreValueText,
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
  }

  private createAimGuide(): void {
    this.aimGuide = this.add.graphics()
  }

  private createBounceIndicator(): void {
    this.bounceIndicator = this.add.graphics()
  }

  private updateDebugText(): void {
    const ballPosition = this.ball.getPosition()
    const ballVelocity = this.ball.getVelocity()
    this.debugText.setText([
      `FPS: ${Math.round(this.game.loop.actualFps)}`,
      `Phase: ${this.matchPhase} server=${this.serverSide}(${this.getServeAttemptLabel()}) expected=${this.expectedHitter}`,
      `Player: (${this.player.x.toFixed(1)}, ${this.player.y.toFixed(1)}) Aim=${this.player.getAimAngleDegrees().toFixed(1)} deg`,
      `Hit: ${this.getHitStateText()} shot=${this.lastShotType} shotPower=${this.player.getLastHitPowerMultiplier().toFixed(2)} base=${this.player.getShotPowerMultiplier().toFixed(2)} charge=${Math.round(this.player.getChargeRatio() * 100)}% timing=${this.lastTimingQuality}`,
      `Ball: (${ballPosition.x.toFixed(1)}, ${ballPosition.y.toFixed(1)}) z=${this.ball.getHeight().toFixed(1)}`,
      `BallVel: (${ballVelocity.x.toFixed(1)}, ${ballVelocity.y.toFixed(1)}, ${ballVelocity.z.toFixed(1)}) bounces=${this.ball.getBounceCount()}`,
      `Rule: ${this.ruleState}`,
      `RuleDetail: ${this.ruleDetail}`,
      `Mode: ${this.achillesModeEnabled ? 'ACHILLES' : 'NORMAL'} (toggle ${achillesModeTuning.toggleKeyLabel})`,
      `Assist: aid=${this.trajectoryAidIntensity} precision=${this.precisionModeEnabled ? 'on' : 'off'} pause=${this.isPaused ? 'on' : 'off'}`,
      `AI: ${this.aiState} (${this.aiDifficulty}/${this.aiTacticsSystem.getCurrentProfile()}) delay=${Math.ceil(this.aiReactionRemainingMs)}ms`,
    ])
  }

  private updateScoreboardText(): void {
    const winner = this.scoring.getSetWinner()
    const isPlayerServing = this.serverSide === 'player'

    this.scorePlayerSetText.setText(String(this.scoring.getGames('player')))
    this.scoreOpponentSetText.setText(String(this.scoring.getGames('opponent')))

    if (winner) {
      this.scorePlayerPointsText.setText(winner === 'player' ? 'WIN' : '--')
      this.scoreOpponentPointsText.setText(winner === 'opponent' ? 'WIN' : '--')
      this.scorePlayerNameText.setColor(winner === 'player' ? '#ffffff' : '#b4c6e6')
      this.scoreOpponentNameText.setColor(winner === 'opponent' ? '#ffffff' : '#b4c6e6')
    } else {
      this.scorePlayerPointsText.setText(this.scoring.getPointLabel('player'))
      this.scoreOpponentPointsText.setText(this.scoring.getPointLabel('opponent'))
      this.scorePlayerNameText.setColor(courtPalette.scoreNameText)
      this.scoreOpponentNameText.setColor(courtPalette.scoreNameText)
    }

    this.scorePlayerRowBg.setAlpha(isPlayerServing ? 0.5 : 0.24)
    this.scoreOpponentRowBg.setAlpha(isPlayerServing ? 0.24 : 0.5)
    this.scorePlayerServeDot.setAlpha(isPlayerServing ? 0.98 : 0.18)
    this.scoreOpponentServeDot.setAlpha(isPlayerServing ? 0.18 : 0.98)
  }

  private updateBetweenPoints(deltaMs: number): void {
    if (this.scoring.getSetWinner()) {
      return
    }

    this.pendingPointResetMs = Math.max(0, this.pendingPointResetMs - deltaMs)
    if (this.pendingPointResetMs <= 0) {
      this.beginPoint(false)
    }
  }

  private handlePlayerHitInput(): void {
    const justPressed = this.player.wasHitTriggeredThisFrame()
    if (justPressed) {
      this.pendingPlayerSwingMs = 180
      this.pendingPlayerSwingPowerMul = this.player.getLastHitPowerMultiplier()
    } else {
      this.pendingPlayerSwingMs = Math.max(0, this.pendingPlayerSwingMs - this.game.loop.delta)
    }

    if (this.pendingPlayerSwingMs <= 0) {
      return
    }

    if (this.expectedHitter !== 'player') {
      if (justPressed) {
        this.ruleState = 'TURN_WAIT'
        this.ruleDetail = 'Wait for incoming ball'
      }
      return
    }

    if (!this.canSideHitBall('player')) {
      if (justPressed) {
        this.ruleState = 'NO_CONTACT'
        this.ruleDetail = 'Ball not in strike zone'
      }
      return
    }

    const shotType = this.player.getSelectedShotType()
    const timing = this.evaluateTimingForSide('player')
    const isServe = this.matchPhase === 'pre_serve' && this.serverSide === 'player'

    let direction: Phaser.Math.Vector2
    if (isServe) {
      const target = this.getServeTargetPoint('player', this.serveIsDeuceCourt)
      direction = new Phaser.Math.Vector2(target.x - this.player.x, target.y - this.player.y).normalize()
    } else {
      direction = this.player.getAimDirection()
    }

    this.executeStrike(
      'player',
      direction,
      shotType,
      timing,
      isServe,
      0,
      this.pendingPlayerSwingPowerMul,
    )
    this.pendingPlayerSwingMs = 0
    this.pendingPlayerSwingPowerMul = 1
  }

  private updateOpponentAI(deltaMs: number): void {
    const profile = aiDifficultyTuning[this.aiDifficulty]
    this.aiTacticsSystem.updateProfile(deltaMs, this.aiDifficulty, {
      playerPoints: this.scoring.getPoints('player'),
      opponentPoints: this.scoring.getPoints('opponent'),
      serverSide: this.serverSide,
    })
    const homeTarget = new Phaser.Math.Vector2(
      worldBounds.width / 2 + aiTuning.homeXOffset,
      this.opponentMovementBounds.top + aiTuning.defendDepthFromTop,
    )

    if (this.expectedHitter !== 'opponent' || this.matchPhase === 'between_points') {
      this.aiState = 'reposition'
      this.aiReactionRemainingMs = 0
      this.aiTargetRefreshRemainingMs = 0
      this.aiPrepareArmed = false
      this.opponent.moveToward(
        homeTarget,
        profile.moveSpeed,
        aiTuning.moveArriveDistance,
        aiTuning.moveSnapDistance,
      )
      return
    }

    if (this.matchPhase === 'pre_serve' && this.serverSide === 'opponent') {
      const servePosition = this.getServePosition('opponent', this.serveIsDeuceCourt)
      this.aiState = 'prepare'
      this.opponent.moveToward(
        servePosition,
        profile.moveSpeed,
        aiTuning.moveArriveDistance,
        aiTuning.moveSnapDistance,
      )

      if (!this.aiPrepareArmed) {
        this.aiPrepareArmed = true
        this.aiReactionRemainingMs = profile.reactionDelayMs
      }

      this.aiReactionRemainingMs = Math.max(0, this.aiReactionRemainingMs - deltaMs)

      if (!this.canSideHitBall('opponent')) {
        return
      }

      if (this.aiReactionRemainingMs > 0) {
        return
      }

      const target = this.getServeTargetPoint('opponent', this.serveIsDeuceCourt)
      const direction = new Phaser.Math.Vector2(target.x - this.opponent.x, target.y - this.opponent.y).normalize()
      const serveErrorMultiplier =
        this.serveAttempt === 1 ? aiTuning.serveErrorMultiplierFirst : aiTuning.serveErrorMultiplierSecond
      const servePowerMultiplier =
        this.serveAttempt === 1 ? aiTuning.servePowerMultiplierFirst : aiTuning.servePowerMultiplierSecond
      const skillMul = this.aiTacticsSystem.getDifficultySkillMultiplier(this.aiDifficulty)
      this.executeStrike(
        'opponent',
        direction,
        'flat',
        { quality: 'perfect', severity: 0, delta: 0 },
        true,
        profile.errorDeg * serveErrorMultiplier,
        servePowerMultiplier * skillMul,
      )
      this.aiPrepareArmed = false
      return
    }

    const ballPosition = this.ball.getPosition()
    const ballVelocity = this.ball.getVelocity()
    const incomingToOpponent = this.isBallIncomingToOpponent(ballPosition, ballVelocity)

    this.aiState = 'prepare'
    if (!incomingToOpponent) {
      this.aiState = 'reposition'
      this.aiReactionRemainingMs = 0
      this.aiPrepareArmed = false
      this.opponent.moveToward(
        homeTarget,
        profile.moveSpeed,
        aiTuning.moveArriveDistance,
        aiTuning.moveSnapDistance,
      )
      return
    }

    if (!this.aiPrepareArmed) {
      this.aiPrepareArmed = true
      this.aiReactionRemainingMs = profile.reactionDelayMs
    }

    this.aiTargetRefreshRemainingMs -= deltaMs
    if (this.aiTargetRefreshRemainingMs <= 0) {
      this.aiPrepareTarget.copy(
        this.aiTacticsSystem.getPrepareTarget({
          difficulty: this.aiDifficulty,
          ballPosition,
          ballVelocity,
          ballHeight: this.ball.getHeight(),
          opponentBounds: this.opponentMovementBounds,
          netY: worldBounds.height / 2,
        }),
      )
      this.aiTargetRefreshRemainingMs = aiTuning.prepareTargetRefreshMs
    }

    this.opponent.moveToward(
      this.aiPrepareTarget,
      profile.moveSpeed,
      aiTuning.moveArriveDistance,
      aiTuning.moveSnapDistance,
    )

    this.aiReactionRemainingMs = Math.max(0, this.aiReactionRemainingMs - deltaMs)

    if (!this.canSideHitBall('opponent')) {
      return
    }

    if (this.aiReactionRemainingMs > 0) {
      return
    }

    this.aiState = 'hit'
    if (Math.random() < profile.missChance) {
      this.concludePoint('player', 'AI_MISS', 'Opponent mistimed the ball')
      return
    }

    const shotDecision = this.aiTacticsSystem.pickShotDecision({
      difficulty: this.aiDifficulty,
      score: {
        playerPoints: this.scoring.getPoints('player'),
        opponentPoints: this.scoring.getPoints('opponent'),
        serverSide: this.serverSide,
      },
      playerPosition: new Phaser.Math.Vector2(this.player.x, this.player.y),
      opponentPosition: new Phaser.Math.Vector2(this.opponent.x, this.opponent.y),
      opponentBounds: this.opponentMovementBounds,
    })
    const rallyTarget = shotDecision.target
    const targetVector = new Phaser.Math.Vector2(
      rallyTarget.x - this.opponent.x,
      rallyTarget.y - this.opponent.y,
    ).normalize()
    this.executeStrike(
      'opponent',
      targetVector,
      shotDecision.shotType,
      { quality: 'perfect', severity: 0.2, delta: 0 },
      false,
      profile.errorDeg * 0.45 * shotDecision.errorMultiplier,
      shotDecision.powerMultiplier,
    )
    this.aiPrepareArmed = false
  }

  private executeStrike(
    side: Side,
    baseDirection: Phaser.Math.Vector2,
    shotType: ShotType,
    timing: TimingEvaluation,
    isServe: boolean,
    extraErrorDeg: number,
    manualPowerMultiplier = 1,
  ): void {
    const timingProfile = timingQualityTuning[timing.quality]
    const shotProfile = shotTypeTuning[shotType]
    const precisionProfile = this.precisionModeEnabled
      ? precisionModeTuning.precision
      : precisionModeTuning.accessible

    const powerMultiplier =
      Phaser.Math.Linear(1, timingProfile.powerMultiplier, timing.severity) *
      (timing.quality === 'perfect' ? precisionProfile.rewardPowerMultiplier : 1)
    const timingVerticalMultiplier = Phaser.Math.Linear(1, timingProfile.verticalMultiplier, timing.severity)
    const timingJitterDeg =
      Phaser.Math.Linear(0.7, timingProfile.accuracyJitterDeg, timing.severity) *
      precisionProfile.jitterPenaltyMultiplier

    const serveJitterScale = isServe ? 0.72 : 1
    const actor = side === 'player' ? this.player : this.opponent
    const actorBody = actor.body as Phaser.Physics.Arcade.Body | null
    const actorSpeed = actorBody ? actorBody.velocity.length() : 0
    const runPenalty = isServe
      ? 0
      : Phaser.Math.Clamp(actorSpeed / playerTuning.speed, 0, 1) * shotContextTuning.runPenaltyMax
    const ballPosition = this.ball.getPosition()
    const strikeDistance = Phaser.Math.Distance.Between(actor.x, actor.y, ballPosition.x, ballPosition.y)
    const stretchPenalty = isServe
      ? 0
      : Phaser.Math.Clamp(
          (strikeDistance - matchTuning.strikeDistance * 0.45) / (matchTuning.strikeDistance * 0.55),
          0,
          1,
        ) * shotContextTuning.stretchPenaltyMax
    const contextJitterDeg = (runPenalty + stretchPenalty) * 20
    const totalJitterDeg = timingJitterDeg * serveJitterScale + extraErrorDeg + contextJitterDeg
    const jitterRadians = Phaser.Math.DegToRad(Phaser.Math.FloatBetween(-totalJitterDeg, totalJitterDeg))

    const launchDirection = baseDirection.clone().rotate(jitterRadians).normalize()
    if (!isServe && Math.random() < shotContextTuning.variationChance) {
      launchDirection.rotate(
        Phaser.Math.DegToRad(
          Phaser.Math.FloatBetween(-shotContextTuning.variationAngleDeg, shotContextTuning.variationAngleDeg),
        ),
      )
      launchDirection.normalize()
    }

    if (isServe) {
      if (side === 'player' && launchDirection.y > -0.34) {
        launchDirection.y = -0.34
        launchDirection.normalize()
      }
      if (side === 'opponent' && launchDirection.y < 0.34) {
        launchDirection.y = 0.34
        launchDirection.normalize()
      }
    }

    if (!isServe) {
      if (side === 'player' && launchDirection.y > -0.22) {
        launchDirection.y = -0.22
        launchDirection.normalize()
      }
      if (side === 'opponent' && launchDirection.y < 0.24) {
        launchDirection.y = 0.24
        launchDirection.normalize()
      }
    }

    const launchX = actor.x + launchDirection.x * 24
    const launchY = actor.y + launchDirection.y * 24

    const basePowerMul = isServe ? matchTuning.servePowerMultiplier : matchTuning.rallyPowerMultiplier
    const baseVerticalMul = isServe ? matchTuning.serveVerticalMultiplier : matchTuning.rallyVerticalMultiplier
    const serveAttemptPowerMul = isServe
      ? this.serveAttempt === 1
        ? matchTuning.firstServePowerMultiplier
        : matchTuning.secondServePowerMultiplier
      : 1
    const serveAttemptVerticalMul = isServe
      ? this.serveAttempt === 1
        ? matchTuning.firstServeVerticalMultiplier
        : matchTuning.secondServeVerticalMultiplier
      : 1
    const clampedManualPower = Phaser.Math.Clamp(manualPowerMultiplier, 0.78, 1.3)

    this.ball.launch(
      launchX,
      launchY,
      launchDirection,
      shotProfile.speedMultiplier * powerMultiplier * basePowerMul * serveAttemptPowerMul * clampedManualPower,
      shotProfile.verticalMultiplier * timingVerticalMultiplier * baseVerticalMul * serveAttemptVerticalMul,
      shotProfile.bounceMultiplier,
      shotProfile.dragMultiplier,
    )
    this.audioSystem.emit(isServe ? 'serve_hit' : 'racket_hit')
    if (side === 'player') {
      this.coachingSystem.pushEvent({ type: 'shot_used', shotType }, this.time.now)
      if (!isServe && timing.quality !== 'perfect') {
        this.coachingSystem.pushEvent({ type: 'timing', quality: timing.quality }, this.time.now)
      }
    }

    this.shotActive = true
    this.matchPhase = 'rally'
    this.currentShotIsServe = isServe
    this.currentShotBounceCount = 0
    this.rallyLastHitter = side
    this.expectedHitter = this.otherSide(side)
    this.lastShotType = shotType
    this.lastTimingQuality = timing.quality
    this.aiReactionRemainingMs = aiDifficultyTuning[this.aiDifficulty].reactionDelayMs

    this.setRallyMovementBounds()

    this.ruleState = isServe ? 'SERVE_STRIKE' : 'RALLY_STRIKE'
    if (isServe) {
      this.ruleDetail = `${side} ${this.getServeAttemptLabel()} serve`
      return
    }
    this.ruleDetail = `${side} hit ${shotType} (${timing.quality})`
  }

  private resolveNetCollisionAndRules(): void {
    if (!this.shotActive) {
      return
    }

    const netY = worldBounds.height / 2
    const didHitNet = this.ball.resolveNetCollision(
      netY,
      rulesTuning.netHalfThickness,
      rulesTuning.netHeight,
      rulesTuning.netBounceDampingX,
      rulesTuning.netBounceDampingY,
      rulesTuning.netBounceDampingZ,
      rulesTuning.minNetPopHeight,
    )

    if (!didHitNet) {
      return
    }
    this.audioSystem.emit('net_hit')

    if (this.currentShotIsServe) {
      this.handleServeFault('Serve hit net')
      return
    }

    if (this.rallyLastHitter === 'player') {
      this.coachingSystem.pushEvent({ type: 'net_error' }, this.time.now)
    }

    this.concludePoint(this.otherSide(this.rallyLastHitter), 'NET_TOUCH', 'Ball contacted net')
  }

  private resolveBounceRules(): void {
    if (!this.shotActive || !this.ball.didBounceThisFrame()) {
      return
    }
    this.audioSystem.emit('ground_bounce')

    this.currentShotBounceCount += 1
    const bouncePoint = this.ball.getLastBouncePosition()

    if (this.currentShotIsServe && this.currentShotBounceCount === 1) {
      if (!this.isInsideSinglesCourt(bouncePoint)) {
        this.handleServeFault('Serve landed outside singles court')
        return
      }

      if (!this.isInsideServiceBox(bouncePoint, this.expectedServeBox)) {
        this.handleServeFault('Serve missed target service box')
        return
      }

      this.currentShotIsServe = false
      this.ruleState = 'SERVE_IN'
      this.ruleDetail = 'Serve landed in correct service box'
      return
    }

    if (!this.isInsideSinglesCourt(bouncePoint)) {
      this.concludePoint(
        this.otherSide(this.rallyLastHitter),
        'OUT',
        `Bounce out at (${bouncePoint.x.toFixed(0)}, ${bouncePoint.y.toFixed(0)})`,
      )
      return
    }

    if (this.currentShotBounceCount === 1) {
      if (this.isPointOnSide(bouncePoint, this.rallyLastHitter)) {
        this.concludePoint(this.otherSide(this.rallyLastHitter), 'FAULT', 'First bounce on hitter side')
        return
      }

      this.ruleState = 'LEGAL_BOUNCE'
      this.ruleDetail = 'Valid first bounce, return expected'
      return
    }

    this.concludePoint(this.rallyLastHitter, 'DOUBLE_BOUNCE', 'Rally ended on second bounce')
  }

  private concludePoint(winner: Side, state: string, detail: string): void {
    this.ruleState = state
    this.ruleDetail = detail
    if (state === 'OUT' || state === 'FAULT' || state === 'DOUBLE_FAULT') {
      this.audioSystem.emit('out_call')
    }
    this.awardRallyTo(winner)
  }

  private awardRallyTo(side: Side): void {
    const scoringEvent = this.scoring.awardPoint(side)

    this.shotActive = false
    this.matchPhase = 'between_points'
    this.pendingPointResetMs = scoringEvent.setWinner ? 0 : matchTuning.betweenPointsDelayMs
    this.currentShotBounceCount = 0
    this.currentShotIsServe = true
    this.expectedHitter = this.serverSide
    this.rallyLastHitter = side
    this.aiState = 'reposition'
    this.aiReactionRemainingMs = 0
    this.aiTargetRefreshRemainingMs = 0
    this.audioSystem.emit('point_win')
    this.coachingSystem.pushEvent({ type: 'point_reset' }, this.time.now)

    if (scoringEvent.gameWinner) {
      this.serverSide = this.otherSide(this.serverSide)
      this.ruleDetail = `${this.ruleDetail} | Game ${scoringEvent.gameWinner}`
    }

    if (scoringEvent.setWinner) {
      this.ruleDetail = `${this.ruleDetail} | Set ${scoringEvent.setWinner}`
    }
  }

  private beginPoint(isInitial: boolean): void {
    this.serveIsDeuceCourt = this.getServeIsDeuceCourt()
    this.serveAttempt = 1
    const servingSideLabel = this.serverSide === 'player' ? 'Player' : 'Opponent'
    const courtLabel = this.serveIsDeuceCourt ? 'deuce' : 'ad'
    const detail = isInitial
      ? `${servingSideLabel} starts serving (${courtLabel})`
      : `${servingSideLabel} to serve (${courtLabel})`
    this.resetServeSetup('PRE_SERVE', detail)
  }

  private resetServeSetup(ruleState: string, ruleDetail: string): void {
    this.matchPhase = 'pre_serve'
    this.shotActive = false
    this.currentShotIsServe = true
    this.currentShotBounceCount = 0
    this.pendingPlayerSwingMs = 0
    this.pendingPlayerSwingPowerMul = 1
    this.pendingPointResetMs = 0
    this.expectedHitter = this.serverSide
    this.rallyLastHitter = this.serverSide
    this.expectedServeBox = this.getServeTargetBox(this.serverSide, this.serveIsDeuceCourt)

    const playerServePosition = this.getServePosition('player', this.serveIsDeuceCourt)
    const playerReceivePosition = this.getReceivePosition('player', this.serveIsDeuceCourt)
    const opponentServePosition = this.getServePosition('opponent', this.serveIsDeuceCourt)
    const opponentReceivePosition = this.getReceivePosition('opponent', this.serveIsDeuceCourt)

    if (this.serverSide === 'player') {
      this.player.setPosition(playerServePosition.x, playerServePosition.y)
      this.opponent.setPosition(opponentReceivePosition.x, opponentReceivePosition.y)
      this.player.setMovementBounds(this.getServeBounds('player', this.serveIsDeuceCourt))
      this.opponent.setMovementBounds(this.opponentMovementBounds)
    } else {
      this.player.setPosition(playerReceivePosition.x, playerReceivePosition.y)
      this.opponent.setPosition(opponentServePosition.x, opponentServePosition.y)
      this.player.setMovementBounds(this.playerMovementBounds)
      this.opponent.setMovementBounds(this.getServeBounds('opponent', this.serveIsDeuceCourt))
    }

    this.syncBallToServer()
    this.ruleState = ruleState
    this.ruleDetail = ruleDetail

    this.aiReactionRemainingMs = aiDifficultyTuning[this.aiDifficulty].reactionDelayMs
    this.aiTargetRefreshRemainingMs = 0
    this.aiPrepareArmed = false
    this.aiState = 'reposition'
  }

  private handleServeFault(reason: string): void {
    if (this.serverSide === 'player') {
      this.coachingSystem.pushEvent({ type: 'serve_fault' }, this.time.now)
    }
    if (this.serveAttempt === 1) {
      this.serveAttempt = 2
      const servingSideLabel = this.serverSide === 'player' ? 'Player' : 'Opponent'
      const courtLabel = this.serveIsDeuceCourt ? 'deuce' : 'ad'
      this.resetServeSetup(
        'SECOND_SERVE',
        `${reason} | ${servingSideLabel} second serve (${courtLabel})`,
      )
      return
    }

    this.concludePoint(this.otherSide(this.serverSide), 'DOUBLE_FAULT', `${reason} | Double fault`)
  }

  private setRallyMovementBounds(): void {
    this.player.setMovementBounds(this.playerMovementBounds)
    this.opponent.setMovementBounds(this.opponentMovementBounds)
  }

  private syncBallToServer(): void {
    const serverIsRight = this.isSideOnRightCourt(this.serverSide, this.serveIsDeuceCourt)

    if (this.serverSide === 'player') {
      const xOffset = serverIsRight ? 15 : -15
      this.ball.place(this.player.x + xOffset, this.player.y - 18, 14)
      return
    }

    const xOffset = serverIsRight ? 15 : -15
    this.ball.place(this.opponent.x + xOffset, this.opponent.y + 18, 14)
  }

  private drawAimGuide(): void {
    this.aimGuide.clear()

    const aimDirection = this.player.getAimDirection()
    const startX = this.player.x
    const startY = this.player.y
    const endX = startX + aimDirection.x * controlsTuning.aimLineLength
    const endY = startY + aimDirection.y * controlsTuning.aimLineLength
    const isHitActive = this.player.isHitting() || this.hitFlashRemainingMs > 0
    const lineColor = isHitActive ? courtPalette.hitActive : courtPalette.aimGuide

    this.aimGuide.lineStyle(2, lineColor, 0.62)
    this.aimGuide.lineBetween(startX, startY, endX, endY)
    this.aimGuide.lineStyle(1.4, courtPalette.playerOutline, 0.72)
    this.aimGuide.strokeCircle(endX, endY, controlsTuning.reticleRadius)
    this.aimGuide.fillStyle(courtPalette.aimReticle, 0.3)
    this.aimGuide.fillCircle(endX, endY, controlsTuning.reticleRadius * 0.34)
  }

  private updateHitFlash(deltaMs: number): void {
    if (this.player.wasHitTriggeredThisFrame()) {
      this.hitFlashRemainingMs = controlsTuning.hitDurationMs
    } else {
      this.hitFlashRemainingMs = Math.max(0, this.hitFlashRemainingMs - deltaMs)
    }
  }

  private updateBounceIndicator(deltaMs: number): void {
    if (this.ball.didBounceThisFrame()) {
      this.bounceFlashMs = 180
      this.lastBounceVisualPoint.copy(this.ball.getLastBouncePosition())
    } else {
      this.bounceFlashMs = Math.max(0, this.bounceFlashMs - deltaMs)
    }

    this.bounceIndicator.clear()
    if (this.bounceFlashMs <= 0) {
      return
    }

    const t = this.bounceFlashMs / 180
    const radius = Phaser.Math.Linear(22, 6, t)
    const alpha = Phaser.Math.Linear(0, 0.42, t)
    this.bounceIndicator.lineStyle(2, 0xfff2ac, alpha)
    this.bounceIndicator.strokeCircle(this.lastBounceVisualPoint.x, this.lastBounceVisualPoint.y, radius)
  }

  private updateOpponentReposition(deltaMs: number): void {
    const profile = aiDifficultyTuning[this.aiDifficulty]
    const homeTarget = new Phaser.Math.Vector2(
      worldBounds.width / 2 + aiTuning.homeXOffset,
      this.opponentMovementBounds.top + aiTuning.defendDepthFromTop,
    )
    this.aiState = 'reposition'
    this.aiReactionRemainingMs = Math.max(0, this.aiReactionRemainingMs - deltaMs)
    this.opponent.moveToward(
      homeTarget,
      profile.moveSpeed,
      aiTuning.moveArriveDistance,
      aiTuning.moveSnapDistance,
    )
  }

  private getHitStateText(): string {
    if (this.player.isHitting()) {
      return 'ACTIVE'
    }

    const cooldownRemaining = this.player.getHitCooldownRemainingMs()
    if (cooldownRemaining > 0) {
      return `COOLDOWN ${Math.ceil(cooldownRemaining)}ms`
    }

    return 'READY'
  }

  private canSideHitBall(side: Side): boolean {
    if (this.expectedHitter !== side) {
      return false
    }

    if (this.matchPhase === 'pre_serve' && side !== this.serverSide) {
      return false
    }

    if (this.matchPhase === 'rally' && !this.shotActive) {
      return false
    }

    if (this.currentShotIsServe && side !== this.serverSide && this.currentShotBounceCount === 0) {
      return false
    }

    const actor = side === 'player' ? this.player : this.opponent
    const ballPosition = this.ball.getPosition()
    const distance = Phaser.Math.Distance.Between(actor.x, actor.y, ballPosition.x, ballPosition.y)

    if (distance > matchTuning.strikeDistance) {
      return false
    }

    if (this.ball.getHeight() > matchTuning.strikeMaxHeight) {
      return false
    }

    const netY = worldBounds.height / 2
    if (side === 'player' && ballPosition.y < netY - 22) {
      return false
    }

    if (side === 'opponent' && ballPosition.y > netY + 22) {
      return false
    }

    return true
  }

  private evaluateTimingForSide(side: Side): TimingEvaluation {
    if (this.matchPhase === 'pre_serve') {
      return { quality: 'perfect', severity: 0, delta: 0 }
    }

    const actorY = side === 'player' ? this.player.y : this.opponent.y
    const strikeY = actorY + (side === 'player' ? -6 : 6)
    const ballPosition = this.ball.getPosition()
    const ballHeight = this.ball.getHeight()
    const depthDelta = side === 'player' ? ballPosition.y - strikeY : strikeY - ballPosition.y
    const depthAbs = Math.abs(depthDelta)
    const precisionProfile = this.precisionModeEnabled
      ? precisionModeTuning.precision
      : precisionModeTuning.accessible
    const depthTolerance = matchTuning.timingDepthTolerance * precisionProfile.timingDepthToleranceMultiplier
    const heightAbs = Math.abs(ballHeight - matchTuning.strikeHeightPreference)

    if (depthAbs <= depthTolerance && heightAbs <= matchTuning.timingHeightTolerance) {
      return { quality: 'perfect', severity: 0, delta: depthDelta }
    }

    const quality: TimingQuality = depthDelta < 0 ? 'early' : 'late'
    const depthSeverity = depthAbs / (depthTolerance * 3)
    const heightSeverity = heightAbs / (matchTuning.timingHeightTolerance * 3)
    const severity = Phaser.Math.Clamp(Math.max(depthSeverity, heightSeverity), 0.2, 1)

    return { quality, severity, delta: depthDelta }
  }

  private getPlayerMovementBounds(): Phaser.Geom.Rectangle {
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfOuterW = courtDimensions.width / 2
    const halfOuterH = courtDimensions.height / 2
    const minX = centerX - halfOuterW + playerTuning.boundsPadding
    const maxX = centerX + halfOuterW - playerTuning.boundsPadding
    const minY = centerY + playerTuning.netClearance
    const maxY = centerY + halfOuterH - playerTuning.boundsPadding

    return new Phaser.Geom.Rectangle(minX, minY, maxX - minX, maxY - minY)
  }

  private getOpponentMovementBounds(): Phaser.Geom.Rectangle {
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfOuterW = courtDimensions.width / 2
    const halfOuterH = courtDimensions.height / 2
    const minX = centerX - halfOuterW + playerTuning.boundsPadding
    const maxX = centerX + halfOuterW - playerTuning.boundsPadding
    const minY = centerY - halfOuterH + playerTuning.boundsPadding
    const maxY = centerY - playerTuning.netClearance

    return new Phaser.Geom.Rectangle(minX, minY, maxX - minX, maxY - minY)
  }

  private getServeBounds(side: Side, isDeuceCourt: boolean): Phaser.Geom.Rectangle {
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

  private getServePosition(side: Side, isDeuceCourt: boolean): Phaser.Math.Vector2 {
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

  private getReceivePosition(side: Side, isDeuceCourt: boolean): Phaser.Math.Vector2 {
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

  private getServeTargetBox(server: Side, isDeuceCourt: boolean): ServiceBox {
    if (server === 'player') {
      return isDeuceCourt ? 'top_left' : 'top_right'
    }

    return isDeuceCourt ? 'bottom_right' : 'bottom_left'
  }

  private getServeTargetPoint(server: Side, isDeuceCourt: boolean): Phaser.Math.Vector2 {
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

  private isInsideServiceBox(point: Phaser.Math.Vector2, box: ServiceBox): boolean {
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

  private isInsideSinglesCourt(point: Phaser.Math.Vector2): boolean {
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

  private isPointOnSide(point: Phaser.Math.Vector2, side: Side): boolean {
    const netY = worldBounds.height / 2
    if (side === 'player') {
      return point.y >= netY
    }
    return point.y <= netY
  }

  private isBallIncomingToOpponent(
    ballPosition: Phaser.Math.Vector2,
    ballVelocity: Phaser.Math.Vector3,
  ): boolean {
    if (!this.shotActive || this.expectedHitter !== 'opponent') {
      return false
    }

    if (ballVelocity.y >= -20) {
      return false
    }

    return ballPosition.y <= worldBounds.height / 2 + 120 && ballPosition.y >= this.opponentMovementBounds.top - 24
  }

  private isSideOnRightCourt(side: Side, isDeuceCourt: boolean): boolean {
    if (isDeuceCourt) {
      return side === 'player'
    }

    return side === 'opponent'
  }

  private getServeIsDeuceCourt(): boolean {
    const totalPointsInGame = this.scoring.getPoints('player') + this.scoring.getPoints('opponent')
    return totalPointsInGame % 2 === 0
  }

  private getArenaTitle(): string {
    return this.achillesModeEnabled ? "BROKEN ACHILLES' - TORINO FINALS" : 'TORINO FINALS NIGHT'
  }

  private getServeAttemptLabel(): string {
    return this.serveAttempt === 1 ? '1st' : '2nd'
  }

  private otherSide(side: Side): Side {
    return side === 'player' ? 'opponent' : 'player'
  }
}
