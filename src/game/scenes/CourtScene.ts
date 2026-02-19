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
import { ballTuning } from '../config/ballConfig'
import { type VisualSampleCue, resolveVisualSampleKey } from '../assets/visualSampleConfig'
import { ScoringSystem, type Side } from '../systems/ScoringSystem'
import {
  advancedShotTuning,
  shotPressureResponseTuning,
  type ShotType,
  type TimingQuality,
  shotPowerTuning,
} from '../config/shotConfig'
import { ReadabilitySystem } from '../systems/ReadabilitySystem'
import { InputMappingSystem, type FrameInputState } from '../systems/InputMappingSystem'
import { AITacticsSystem } from '../systems/AITacticsSystem'
import { CoachingSystem } from '../systems/CoachingSystem'
import { ContactSystem, type TimingEvaluation } from '../systems/ContactSystem'
import { RulesEngine, type ServiceBox } from '../systems/RulesEngine'
import { OpponentAISystem } from '../systems/OpponentAISystem'
import { CoachOverlay } from '../ui/CoachOverlay'
import { PauseMenu, type PauseMenuAction } from '../ui/PauseMenu'
import { AudioSystem } from '../systems/AudioSystem'
import { loadPersistedMatchOptions, persistMatchOptions } from '../persistence/matchOptionsStorage'
import { cloneMatchOptions, createDefaultMatchOptions, type MatchOptions } from '../types/MatchOptions'
import type { AudioMixState } from '../config/audioConfig'

export class CourtScene extends Phaser.Scene {
  private player!: Player
  private opponent!: Opponent
  private ball!: Ball
  private inputMapping!: InputMappingSystem
  private readabilitySystem!: ReadabilitySystem
  private contactSystem!: ContactSystem
  private rulesEngine!: RulesEngine
  private aiTacticsSystem!: AITacticsSystem
  private opponentAISystem!: OpponentAISystem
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
  private aimGuideReticleIcon: Phaser.GameObjects.Image | null = null
  private bounceIndicator!: Phaser.GameObjects.Graphics
  private readonly arenaDecorVisuals: Phaser.GameObjects.GameObject[] = []
  private modifierPromptBg!: Phaser.GameObjects.Rectangle
  private modifierPromptText!: Phaser.GameObjects.Text
  private onboardingHudBg!: Phaser.GameObjects.Rectangle
  private onboardingHudText!: Phaser.GameObjects.Text
  private onboardingHudHintText!: Phaser.GameObjects.Text
  private helpToggleKey: Phaser.Input.Keyboard.Key | null = null
  private showOnboardingHud = false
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
  private lastShotQuality = 0
  private lastIncomingPressure = 0
  private lastAppliedJitterDeg = 0
  private lastPowerPenalty = 0
  private lastForcedDefensiveReply = false
  private lastPlayerShotQuality = 0
  private lastOpponentShotQuality = 0

  private aiState: AIState = 'reposition'
  private aiDifficulty: AIDifficulty = aiTuning.defaultDifficulty
  private aiReactionRemainingMs = 0
  private aiTargetRefreshRemainingMs = 0
  private aiPrepareArmed = false
  private aiCommitLockRemainingMs = 0
  private aiRecoveryRemainingMs = 0
  private readonly aiPrepareTarget = new Phaser.Math.Vector2()
  private pendingPlayerSwingMs = 0
  private pendingPlayerSwingPowerMul = 1
  private playerSpinBias = 0
  private paceModifierActive = false
  private safetyModifierActive = false
  private wasPaceModifierActive = false
  private wasSafetyModifierActive = false
  private modifierPromptRemainingMs = 0
  private readonly modifierPromptDurationMs = 1900
  private pendingSceneTransition: 'menu' | null = null
  private achillesModeEnabled: boolean = achillesModeTuning.defaultEnabled
  private cc0TrailSampleRemainingMs = 0

  private readonly scoring = new ScoringSystem()

  constructor() {
    super('CourtScene')
  }

  public init(data?: { options?: MatchOptions }): void {
    const sourceOptions = data?.options ?? loadPersistedMatchOptions()
    this.matchOptions = cloneMatchOptions(sourceOptions)
    this.aiDifficulty = this.matchOptions.difficulty
    this.achillesModeEnabled = this.matchOptions.achillesMode
    this.trajectoryAidIntensity = this.matchOptions.trajectoryAidIntensity
    this.precisionModeEnabled = this.matchOptions.precisionMode
    this.debugEnabled = this.matchOptions.debugEnabled
    this.isPaused = false
    this.paceModifierActive = false
    this.safetyModifierActive = false
    this.wasPaceModifierActive = false
    this.wasSafetyModifierActive = false
    this.modifierPromptRemainingMs = 0
    this.pendingSceneTransition = null
    this.cc0TrailSampleRemainingMs = 0
    this.showOnboardingHud = false
    this.lastShotQuality = 0
    this.lastIncomingPressure = 0
    this.lastAppliedJitterDeg = 0
    this.lastPowerPenalty = 0
    this.lastForcedDefensiveReply = false
    this.lastPlayerShotQuality = 0
    this.lastOpponentShotQuality = 0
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
    this.contactSystem = new ContactSystem()
    this.rulesEngine = new RulesEngine()
    this.aiTacticsSystem = new AITacticsSystem()
    this.opponentAISystem = new OpponentAISystem(this.aiTacticsSystem, this.rulesEngine)
    this.coachingSystem = new CoachingSystem()
    this.coachOverlay = new CoachOverlay(this)
    this.pauseMenu = new PauseMenu(this)
    this.audioSystem = new AudioSystem(this, { assetPackMode: this.matchOptions.assetPackMode })
    this.audioSystem.setMix(this.matchOptions.audioMix)
    this.audioSystem.setCrowdPhase('between_points')
    this.coachingSystem.setEnabled(this.matchOptions.coachHints)
    this.applyAchillesMode(this.achillesModeEnabled, true)

    this.cameras.main.setBounds(0, 0, worldBounds.width, worldBounds.height)
    this.cameras.main.setScroll(0, 0)

    this.createDebugOverlay()
    this.createScoreboardOverlay()
    this.createAimGuide()
    this.createBounceIndicator()
    this.createModifierPrompt()
    this.createOnboardingHud()
    this.refreshVisualAssetPack()
    this.setDebugVisibility(this.debugEnabled)

    this.beginPoint(true)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.clearArenaDecorVisuals()
      this.aimGuideReticleIcon?.destroy()
      this.aimGuideReticleIcon = null
      this.audioSystem.destroy()
    })
  }

  public update(_: number, delta: number): void {
    this.player.clearFrameFlags()
    this.inputMapping.update(delta, new Phaser.Math.Vector2(this.player.x, this.player.y), shotPowerTuning.holdMaxMs)
    const input = this.inputMapping.getFrameInput()
    this.handleGlobalInput(input)
    if (this.processPendingSceneTransition()) {
      return
    }

    if (this.isPaused) {
      this.aimGuide.clear()
      if (this.aimGuideReticleIcon) {
        this.aimGuideReticleIcon.setVisible(false)
      }
      this.resolvePauseMenuInput()
      this.updateModifierPrompt(delta)
      this.updateCoachPrompt()
      this.updateDebugText()
      this.updateScoreboardText()
      this.updateOnboardingHud()
      return
    }

    this.player.setMoveIntent(input.move)
    this.player.setAimDirection(input.aimDirection)
    this.player.setChargeState(!input.chargeRelease && input.chargeRatio > 0, input.chargeRatio)
    if (input.shotTypeSelection) {
      this.player.setSelectedShotType(input.shotTypeSelection)
    }
    if (input.spinAdjust !== 0) {
      this.playerSpinBias = Phaser.Math.Clamp(
        this.playerSpinBias + input.spinAdjust * advancedShotTuning.spinBiasStep,
        -advancedShotTuning.maxSpinBias,
        advancedShotTuning.maxSpinBias,
      )
    }
    this.paceModifierActive = input.paceModifierActive
    this.safetyModifierActive = input.safetyModifierActive
    this.handleModifierFeedback(input)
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
    this.updateCC0TrailEffects(delta)
    this.updateBounceIndicator(delta)
    this.updateModifierPrompt(delta)
    this.updateHitFlash(delta)
    this.updateCoachPrompt()
    this.updateDebugText()
    this.updateScoreboardText()
    this.updateOnboardingHud()
  }

  private handleGlobalInput(input: FrameInputState): void {
    if (this.helpToggleKey && Phaser.Input.Keyboard.JustDown(this.helpToggleKey)) {
      this.showOnboardingHud = !this.showOnboardingHud
      this.ruleState = this.showOnboardingHud ? 'HELP_ON' : 'HELP_OFF'
      this.ruleDetail = this.showOnboardingHud ? 'Control HUD visible' : 'Control HUD hidden'
    }

    if (input.toggleMode) {
      this.applyAchillesMode(!this.achillesModeEnabled, false)
    }

    if (input.toggleDebug) {
      this.debugEnabled = !this.debugEnabled
      this.matchOptions.debugEnabled = this.debugEnabled
      this.setDebugVisibility(this.debugEnabled)
      persistMatchOptions(this.matchOptions)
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
    if (action === 'menu' || action === 'restart') {
      return
    }
    if (this.pauseMenu.isOpen()) {
      this.pauseMenu.refresh(this.matchOptions)
    }
  }

  private applyPauseAction(action: PauseMenuAction): void {
    const adjustMix = (channel: keyof AudioMixState, delta: number): void => {
      this.matchOptions.audioMix[channel] = Phaser.Math.Clamp(this.matchOptions.audioMix[channel] + delta, 0, 1)
      this.audioSystem.setMix(this.matchOptions.audioMix)
      persistMatchOptions(this.matchOptions)
    }

    if (action === 'resume') {
      this.isPaused = false
      this.pauseMenu.close()
      this.physics.world.resume()
      this.audioSystem.emit('pause_close')
      return
    }
    if (action === 'menu') {
      this.isPaused = false
      this.pauseMenu.close()
      this.physics.world.resume()
      persistMatchOptions(this.matchOptions)
      this.input.keyboard?.resetKeys()
      this.pendingSceneTransition = 'menu'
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
      persistMatchOptions(this.matchOptions)
      return
    }
    if (action === 'toggle_coach') {
      this.matchOptions.coachHints = !this.matchOptions.coachHints
      this.coachingSystem.setEnabled(this.matchOptions.coachHints)
      persistMatchOptions(this.matchOptions)
      return
    }
    if (action === 'toggle_precision') {
      this.matchOptions.precisionMode = !this.matchOptions.precisionMode
      this.precisionModeEnabled = this.matchOptions.precisionMode
      persistMatchOptions(this.matchOptions)
      return
    }
    if (action === 'cycle_asset_pack') {
      this.matchOptions.assetPackMode = this.matchOptions.assetPackMode === 'legacy' ? 'cc0' : 'legacy'
      this.audioSystem.setAssetPackMode(this.matchOptions.assetPackMode)
      this.refreshVisualAssetPack()
      this.ruleState = 'ASSET_PACK'
      this.ruleDetail = `Asset pack: ${this.matchOptions.assetPackMode.toUpperCase()}`
      persistMatchOptions(this.matchOptions)
      return
    }
    if (action === 'cycle_trajectory') {
      this.matchOptions.trajectoryAidIntensity = this.cycleTrajectoryAid(this.matchOptions.trajectoryAidIntensity)
      this.trajectoryAidIntensity = this.matchOptions.trajectoryAidIntensity
      persistMatchOptions(this.matchOptions)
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

  private processPendingSceneTransition(): boolean {
    if (!this.pendingSceneTransition) {
      return false
    }

    const transition = this.pendingSceneTransition
    this.pendingSceneTransition = null
    if (transition === 'menu') {
      this.scene.start('MenuScene', { options: cloneMatchOptions(this.matchOptions) })
      return true
    }

    return false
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
      persistMatchOptions(this.matchOptions)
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
    g.fillStyle(0x9ec5ff, 0.06)
    g.fillPoints(
      [
        new Phaser.Geom.Point(centerX - halfOuterW - 200, 0),
        new Phaser.Geom.Point(centerX - halfOuterW - 44, centerY - halfOuterH + 12),
        new Phaser.Geom.Point(centerX - halfOuterW - 8, centerY + halfOuterH + 40),
      ],
      true,
    )
    g.fillPoints(
      [
        new Phaser.Geom.Point(centerX + halfOuterW + 200, 0),
        new Phaser.Geom.Point(centerX + halfOuterW + 44, centerY - halfOuterH + 12),
        new Phaser.Geom.Point(centerX + halfOuterW + 8, centerY + halfOuterH + 40),
      ],
      true,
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
    g.fillRoundedRect(centerX - halfOuterW - 132, centerY + halfOuterH + 32, width + 264, 44, 14)

    const crowd = this.add.graphics()
    crowd.fillStyle(0xb1cbff, 0.14)
    for (let x = centerX - halfOuterW - 112; x <= centerX + halfOuterW + 112; x += 12) {
      const topJitter = Math.sin(x * 0.07) * 1.7
      const bottomJitter = Math.cos(x * 0.08) * 1.4
      crowd.fillCircle(x, centerY - halfOuterH - 48 + topJitter, 1.6)
      crowd.fillCircle(x, centerY + halfOuterH + 52 + bottomJitter, 1.5)
    }
    crowd.fillStyle(0x365693, 0.35)
    crowd.fillRect(centerX - halfOuterW - 132, centerY - halfOuterH - 58, width + 264, 2)
    crowd.fillRect(centerX - halfOuterW - 132, centerY + halfOuterH + 46, width + 264, 2)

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
    g.fillStyle(0xffffff, 0.045)
    g.fillRoundedRect(centerX - halfSinglesW + 4, centerY - halfOuterH + 4, singlesWidth - 8, halfOuterH - 2, 10)
    g.fillStyle(0x0f2d67, 0.1)
    g.fillRoundedRect(centerX - halfSinglesW + 4, centerY, singlesWidth - 8, halfOuterH - 4, 10)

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

    g.fillStyle(courtPalette.net, 0.9)
    g.fillRect(netLeft, meshTop, netWidth, netHeight)
    g.fillStyle(0xf8fcff, 0.96)
    g.fillRect(netLeft, meshTop - 2, netWidth, 3)
    g.fillStyle(0x8fa9d8, 0.36)
    g.fillRect(netLeft, meshBottom - 1, netWidth, 2)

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
    this.add.rectangle(centerX, centerY + halfOuterH + 18, width + 184, 42, 0x081533, 0.24).setDepth(-2)
  }

  private refreshVisualAssetPack(): void {
    this.applyArenaDecorVisuals()
    if (!this.isCC0VisualPackEnabled() && this.aimGuideReticleIcon) {
      this.aimGuideReticleIcon.setVisible(false)
    }
  }

  private clearArenaDecorVisuals(): void {
    for (const visual of this.arenaDecorVisuals) {
      visual.destroy()
    }
    this.arenaDecorVisuals.length = 0
  }

  private applyArenaDecorVisuals(): void {
    this.clearArenaDecorVisuals()
    if (!this.isCC0VisualPackEnabled()) {
      return
    }

    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfOuterH = courtDimensions.height / 2
    const halfSinglesW = courtDimensions.singlesWidth / 2

    const arenaKey = this.resolveCC0VisualCueKey('arena')
    if (arenaKey) {
      const arenaOverlay = this.add
        .tileSprite(centerX, centerY, worldBounds.width - 28, worldBounds.height - 22, arenaKey)
        .setTint(0x87b3ff)
        .setAlpha(0.09)
        .setDepth(2)
      this.arenaDecorVisuals.push(arenaOverlay)
    }

    const decalKey = this.resolveCC0VisualCueKey('arena_decal')
    if (decalKey) {
      const courtDecal = this.add
        .tileSprite(centerX, centerY, courtDimensions.singlesWidth - 26, courtDimensions.height - 24, decalKey)
        .setTint(0x8ab4ff)
        .setAlpha(0.12)
        .setDepth(2)
      this.arenaDecorVisuals.push(courtDecal)
    }

    const crowdKey = this.resolveCC0VisualCueKey('crowd')
    if (crowdKey) {
      const crowdTop = this.add
        .tileSprite(centerX, centerY - halfOuterH - 62, courtDimensions.width + 260, 30, crowdKey)
        .setTint(0x7ca7e8)
        .setAlpha(0.2)
        .setDepth(2)
      const crowdBottom = this.add
        .tileSprite(centerX, centerY + halfOuterH + 58, courtDimensions.width + 260, 30, crowdKey)
        .setTint(0x6b95d6)
        .setAlpha(0.17)
        .setDepth(2)
      this.arenaDecorVisuals.push(crowdTop, crowdBottom)
    }

    const baselineShineTop = this.add
      .rectangle(centerX, centerY - halfOuterH + 8, courtDimensions.singlesWidth - 18, 2, 0xd7e8ff, 0.26)
      .setDepth(3)
    const baselineShineBottom = this.add
      .rectangle(centerX, centerY + halfOuterH - 8, courtDimensions.singlesWidth - 18, 2, 0xd7e8ff, 0.21)
      .setDepth(3)
    const alleyGlowLeft = this.add
      .rectangle(centerX - halfSinglesW - 8, centerY, 4, courtDimensions.height - 22, 0x95beff, 0.1)
      .setDepth(2)
    const alleyGlowRight = this.add
      .rectangle(centerX + halfSinglesW + 8, centerY, 4, courtDimensions.height - 22, 0x95beff, 0.1)
      .setDepth(2)
    this.arenaDecorVisuals.push(baselineShineTop, baselineShineBottom, alleyGlowLeft, alleyGlowRight)
  }

  private isCC0VisualPackEnabled(): boolean {
    return this.matchOptions.assetPackMode === 'cc0'
  }

  private resolveCC0VisualCueKey(cue: VisualSampleCue): string | null {
    if (!this.isCC0VisualPackEnabled()) {
      return null
    }
    return resolveVisualSampleKey(this, cue)
  }

  private getOrCreateAimGuideReticleIcon(textureKey: string): Phaser.GameObjects.Image {
    if (!this.aimGuideReticleIcon) {
      this.aimGuideReticleIcon = this.add
        .image(0, 0, textureKey)
        .setDepth(950)
        .setVisible(false)
        .setBlendMode(Phaser.BlendModes.ADD)
    }
    if (this.aimGuideReticleIcon.texture.key !== textureKey) {
      this.aimGuideReticleIcon.setTexture(textureKey)
    }
    return this.aimGuideReticleIcon
  }

  private spawnCC0Vfx(
    cue: Extract<VisualSampleCue, 'impact' | 'bounce' | 'net' | 'trail'>,
    x: number,
    y: number,
    options: {
      scale: number
      alpha: number
      durationMs: number
      tint?: number
      blendMode?: string | number
    },
  ): void {
    const key = this.resolveCC0VisualCueKey(cue)
    if (!key) {
      return
    }

    const effect = this.add
      .image(x, y, key)
      .setScale(options.scale)
      .setAlpha(options.alpha)
      .setAngle(Phaser.Math.Between(-18, 18))
      .setDepth(y + 18)
    if (options.tint !== undefined) {
      effect.setTint(options.tint)
    }
    if (options.blendMode !== undefined) {
      effect.setBlendMode(options.blendMode)
    }

    this.tweens.add({
      targets: effect,
      alpha: 0,
      scaleX: effect.scaleX * 1.36,
      scaleY: effect.scaleY * 1.36,
      duration: options.durationMs,
      ease: 'Cubic.Out',
      onComplete: () => {
        effect.destroy()
      },
    })
  }

  private updateCC0TrailEffects(deltaMs: number): void {
    if (!this.isCC0VisualPackEnabled()) {
      this.cc0TrailSampleRemainingMs = 0
      return
    }
    if (!this.shotActive) {
      this.cc0TrailSampleRemainingMs = 0
      return
    }

    const speed = this.ball.getVelocity().length()
    if (speed < 340) {
      return
    }

    this.cc0TrailSampleRemainingMs -= deltaMs
    if (this.cc0TrailSampleRemainingMs > 0) {
      return
    }
    this.cc0TrailSampleRemainingMs = 40

    const ballPosition = this.ball.getPosition()
    const trailY = ballPosition.y - this.ball.getHeight() * ballTuning.heightToScreenOffset * 0.84
    const speedMul = Phaser.Math.Clamp((speed - 340) / 820, 0, 1)
    this.spawnCC0Vfx('trail', ballPosition.x, trailY, {
      scale: Phaser.Math.Linear(0.042, 0.104, speedMul),
      alpha: Phaser.Math.Linear(0.14, 0.42, speedMul),
      durationMs: 150,
      tint: 0xbdd8ff,
      blendMode: Phaser.BlendModes.ADD,
    })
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
    const poseVariants = ['idle', 'run_a', 'run_b', 'hit'] as const
    const requiredKeys = poseVariants.flatMap((pose) => {
      if (pose === 'idle') {
        return [style.normalKey, style.achillesKey]
      }
      return [`${style.normalKey}_${pose}`, `${style.achillesKey}_${pose}`]
    })
    if (requiredKeys.every((key) => this.textures.exists(key))) {
      return
    }

    const size = 64

    for (const pose of poseVariants) {
      const normalKey = pose === 'idle' ? style.normalKey : `${style.normalKey}_${pose}`
      if (!this.textures.exists(normalKey)) {
        const normal = this.add.graphics()
        normal.setVisible(false)
        this.drawCharacterFrame(normal, style, false, pose)
        normal.generateTexture(normalKey, size, size)
        normal.destroy()
      }

      const achillesKey = pose === 'idle' ? style.achillesKey : `${style.achillesKey}_${pose}`
      if (!this.textures.exists(achillesKey)) {
        const achilles = this.add.graphics()
        achilles.setVisible(false)
        this.drawCharacterFrame(achilles, style, true, pose)
        achilles.generateTexture(achillesKey, size, size)
        achilles.destroy()
      }
    }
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
    pose: 'idle' | 'run_a' | 'run_b' | 'hit',
  ): void {
    const isRunA = pose === 'run_a'
    const isRunB = pose === 'run_b'
    const isHitPose = pose === 'hit'
    const runStep = isRunA ? -1 : isRunB ? 1 : 0
    const stride = runStep * (injured ? 2.1 : 2.8)
    const torsoLift = isHitPose ? -1 : 0
    const centerX = 32
    const racketHandSign = style.racketHand === 'right' ? 1 : -1
    const bodyShiftX = injured ? (style.crutchSide === 'right' ? -1 : 1) : 0
    const shadowAlpha = injured ? 0.3 : 0.24
    const torsoTopY = (injured ? 21 : 22) + torsoLift
    const leftHipX = centerX - 5 + bodyShiftX - stride * 0.35
    const rightHipX = centerX + 4 + bodyShiftX + stride * 0.35
    const leftKneeY = (injured ? 42 : 40) + (runStep > 0 ? 2 : runStep < 0 ? -1 : 0) + (isHitPose ? 1 : 0)
    const rightKneeY = (injured ? 40 : 41) + (runStep < 0 ? 2 : runStep > 0 ? -1 : 0) + (isHitPose ? 1 : 0)
    const leftFootY = (injured ? 49 : 50) + (runStep > 0 ? 2 : runStep < 0 ? -1 : 0)
    const rightFootY = 50 + (runStep < 0 ? 2 : runStep > 0 ? -1 : 0)
    const leftFootX = centerX - 6 + bodyShiftX - stride
    const rightFootX = centerX + 5 + bodyShiftX + stride

    g.fillStyle(style.shadowColor, shadowAlpha)
    g.fillEllipse(centerX + bodyShiftX, 50, 31 + Math.abs(stride) * 0.7, 10.6 + Math.abs(runStep) * 0.6)

    g.lineStyle(5, style.shortColor, 1)
    g.lineBetween(leftHipX, 37 + torsoLift, leftHipX - stride * 0.2, leftKneeY)
    g.lineBetween(rightHipX, 37 + torsoLift, rightHipX + stride * 0.2, rightKneeY)
    g.lineStyle(4, style.shortColor, 1)
    g.lineBetween(leftHipX - stride * 0.2, leftKneeY, leftFootX, leftFootY)
    g.lineBetween(rightHipX + stride * 0.2, rightKneeY, rightFootX, rightFootY)

    g.fillStyle(style.shoeColor, 1)
    g.fillRoundedRect(leftFootX - 5, leftFootY - 1, 10, 4, 1)
    g.fillRoundedRect(rightFootX - 4, rightFootY - 1, 10, 4, 1)

    g.fillStyle(style.shortColor, 1)
    g.fillRoundedRect(centerX - 10 + bodyShiftX - stride * 0.16, 33 + torsoLift, 20, 7, 2)

    const torsoLeanX = isHitPose ? -2.4 * racketHandSign : -stride * 0.18
    g.fillStyle(style.shirtColor, 1)
    g.fillPoints(
      [
        new Phaser.Geom.Point(centerX - 11 + bodyShiftX + torsoLeanX, torsoTopY),
        new Phaser.Geom.Point(centerX + 10 + bodyShiftX + torsoLeanX, torsoTopY + 1),
        new Phaser.Geom.Point(centerX + 9 + bodyShiftX + torsoLeanX, 35 + torsoLift),
        new Phaser.Geom.Point(centerX - 8 + bodyShiftX + torsoLeanX, 36 + torsoLift),
      ],
      true,
    )
    g.lineStyle(2, style.outlineColor, 1)
    g.strokePoints(
      [
        new Phaser.Geom.Point(centerX - 11 + bodyShiftX + torsoLeanX, torsoTopY),
        new Phaser.Geom.Point(centerX + 10 + bodyShiftX + torsoLeanX, torsoTopY + 1),
        new Phaser.Geom.Point(centerX + 9 + bodyShiftX + torsoLeanX, 35 + torsoLift),
        new Phaser.Geom.Point(centerX - 8 + bodyShiftX + torsoLeanX, 36 + torsoLift),
      ],
      true,
      true,
    )
    g.fillStyle(style.shirtAccentColor, 0.95)
    g.fillRoundedRect(centerX - 3 + bodyShiftX + torsoLeanX, torsoTopY + 2, 8, 3, 1)

    const shoulderX = centerX + bodyShiftX + torsoLeanX + 8 * racketHandSign
    const shoulderY = torsoTopY + 7
    const handX = isHitPose
      ? centerX + bodyShiftX + 19 * racketHandSign
      : centerX + bodyShiftX + (14 + stride * 0.22) * racketHandSign
    const handY = isHitPose ? 28 : 35 - runStep
    const offArmX = centerX + bodyShiftX + torsoLeanX - 9 * racketHandSign + stride * 0.2

    g.lineStyle(3.8, style.skinColor, 1)
    g.lineBetween(shoulderX, shoulderY, handX, handY)
    g.lineStyle(3.4, style.skinColor, 0.95)
    g.lineBetween(offArmX, shoulderY + 2, offArmX - (isHitPose ? 5 : 3) * racketHandSign, isHitPose ? 31 : 35 + runStep)
    g.fillStyle(style.skinColor, 1)
    g.fillCircle(handX, handY, 2.2)

    const handleEndX = handX + (isHitPose ? 8 : 6) * racketHandSign
    const handleEndY = handY - (isHitPose ? 6 : 8)
    const racketCenterX = handX + (isHitPose ? 13 : 9) * racketHandSign
    const racketCenterY = handY - (isHitPose ? 6 : 15)
    const racketWidth = isHitPose ? 12 : 11
    const racketHeight = isHitPose ? 16 : 15
    g.lineStyle(2.4, style.racketGripColor, 1)
    g.lineBetween(handX, handY, handleEndX, handleEndY)
    g.lineStyle(1.8, style.racketFrameColor, 1)
    g.strokeEllipse(racketCenterX, racketCenterY, racketWidth, racketHeight)
    g.lineStyle(1, style.racketStringColor, 0.92)
    g.lineBetween(racketCenterX - 2, racketCenterY - 6, racketCenterX - 2, racketCenterY + 6)
    g.lineBetween(racketCenterX + 2, racketCenterY - 6, racketCenterX + 2, racketCenterY + 6)
    g.lineBetween(racketCenterX - 3, racketCenterY, racketCenterX + 3, racketCenterY)

    const headX = centerX + bodyShiftX + torsoLeanX + (isHitPose ? -0.9 * racketHandSign : 0)
    const headY = 14 + torsoLift
    g.fillStyle(style.skinColor, 1)
    g.fillCircle(headX, headY, 7)
    g.lineStyle(2, style.outlineColor, 1)
    g.strokeCircle(headX, headY, 7)
    g.fillStyle(style.hairColor, 0.95)
    g.fillEllipse(headX, headY - 4, 9, 4)
    g.lineStyle(1, style.outlineColor, 0.45)
    g.lineBetween(headX - 2, headY + 1, headX + 2, headY + 1)

    if (injured) {
      const crutchSign = style.crutchSide === 'right' ? 1 : -1
      const braceIsRight = crutchSign === 1
      const braceX = braceIsRight ? rightFootX - 4 : leftFootX - 4
      const braceY = braceIsRight ? rightFootY - 5 : leftFootY - 5
      g.fillStyle(style.braceColor, 0.98)
      g.fillRoundedRect(braceX, braceY, 9, 4, 1)
      g.lineStyle(1.8, 0xe6f2ff, 1)
      g.lineBetween(braceX + 1, braceY + 2, braceX + 8, braceY + 2)
      const crutchSwing = isHitPose ? -1.2 * crutchSign : stride * 0.74
      const crutchTopX = centerX + bodyShiftX + 12 * crutchSign + crutchSwing
      const crutchTopY = 23 + (isHitPose ? -1 : 0)
      const crutchBottomX = centerX + bodyShiftX + 18 * crutchSign + stride * 1.02
      const crutchBottomY = 52 + (runStep === 0 ? 0 : runStep * (crutchSign === 1 ? -1 : 1))
      g.lineStyle(2.4, 0xf0f6ff, 1)
      g.lineBetween(crutchTopX, crutchTopY, crutchBottomX, crutchBottomY)
      g.fillStyle(0xf0f6ff, 1)
      g.fillCircle(crutchTopX, crutchTopY, 1.5)
    }
  }

  private createDebugOverlay(): void {
    const panelWidth = 356
    const panelHeight = 332
    const panelX = worldBounds.width - panelWidth - 10
    const panelY = 10
    this.debugPanel = this.add.rectangle(panelX, panelY, panelWidth, panelHeight, 0x0f1b18, 0.76)
    this.debugPanel.setOrigin(0, 0)
    this.debugPanel.setStrokeStyle(2, 0x2a4e45, 1)
    this.debugPanel.setScrollFactor(0)

    this.debugText = this.add
      .text(panelX + 8, panelY + 8, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: courtPalette.debugText,
        lineSpacing: 1,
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
      .text(panelX + 24, firstRowY + 7, 'YOU', {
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

  private createModifierPrompt(): void {
    const centerX = worldBounds.width / 2
    const y = worldBounds.height - 100
    this.modifierPromptBg = this.add
      .rectangle(centerX, y, 420, 30, 0x041429, 0.82)
      .setStrokeStyle(1, 0x89b8ff, 0.9)
      .setScrollFactor(0)
      .setDepth(1250)
      .setVisible(false)
    this.modifierPromptText = this.add
      .text(centerX, y, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#e9f4ff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1251)
      .setVisible(false)
  }

  private createOnboardingHud(): void {
    const width = 140
    const height = 262
    const centerX = worldBounds.width - width / 2 - 8
    const centerY = 18 + height / 2

    this.onboardingHudBg = this.add
      .rectangle(centerX, centerY, width, height, 0x031328, 0.78)
      .setStrokeStyle(1, 0x4e76af, 0.88)
      .setScrollFactor(0)
      .setDepth(1180)
    this.onboardingHudText = this.add
      .text(centerX - width / 2 + 8, centerY - height / 2 + 10, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#d6e9ff',
        lineSpacing: 1,
      })
      .setScrollFactor(0)
      .setDepth(1181)
    this.onboardingHudHintText = this.add
      .text(worldBounds.width - 16, worldBounds.height - 18, 'H: show controls', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#b7cff0',
      })
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(1182)
      .setVisible(false)

    this.helpToggleKey = this.input.keyboard
      ? this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.H)
      : null
    this.updateOnboardingHud()
  }

  private updateOnboardingHud(): void {
    if (!this.onboardingHudBg || !this.onboardingHudText || !this.onboardingHudHintText) {
      return
    }

    if (!this.showOnboardingHud) {
      this.onboardingHudBg.setVisible(false)
      this.onboardingHudText.setVisible(false)
      this.onboardingHudHintText.setVisible(true)
      return
    }

    const selectedShot = this.player.getSelectedShotType()
    const shotLabel = selectedShot === 'flat' ? 'flat' : selectedShot === 'topspin' ? 'topspin' : 'slice'
    const spinAbs = Math.round(Math.abs(this.playerSpinBias) * 100)
    const spinLabel =
      spinAbs < 4 ? 'neutral' : this.playerSpinBias > 0 ? `top +${spinAbs}%` : `back +${spinAbs}%`
    const paceLabel = this.paceModifierActive ? 'pace ON' : 'pace off'
    const safetyLabel = this.safetyModifierActive ? 'safety ON' : 'safety off'

    this.onboardingHudBg.setVisible(true)
    this.onboardingHudText.setVisible(true)
    this.onboardingHudHintText.setVisible(false)
    this.onboardingHudText.setText([
      '[H] hide help',
      '[WASD] move',
      '[Mouse] aim',
      '[LMB/SPACE] hit',
      '[1] flat',
      '[2] topspin',
      '[3] slice',
      '[Q/E] spin bias',
      '[SHIFT] pace',
      '[CTRL] safety',
      '[ESC] pause',
      '',
      '-- state --',
      `Shot: ${shotLabel}`,
      `Spin: ${spinLabel}`,
      `Pace: ${paceLabel === 'pace ON' ? 'ON' : 'off'}`,
      `Safety: ${safetyLabel === 'safety ON' ? 'ON' : 'off'}`,
    ])
  }

  private handleModifierFeedback(input: FrameInputState): void {
    if (input.spinAdjust !== 0) {
      const absPercent = Math.round(Math.abs(this.playerSpinBias) * 100)
      if (absPercent < 4) {
        this.showModifierPrompt('spin: neutral', 0x9bcfff)
      } else if (this.playerSpinBias > 0) {
        this.showModifierPrompt(`topspin +${absPercent}%`, 0x9bcfff)
      } else {
        this.showModifierPrompt(`backspin +${absPercent}%`, 0xb7e5ff)
      }
    }

    const paceJustActivated = input.paceModifierActive && !this.wasPaceModifierActive
    const safetyJustActivated = input.safetyModifierActive && !this.wasSafetyModifierActive

    if (paceJustActivated && safetyJustActivated) {
      this.showModifierPrompt('pace + safety', 0xd8dd9d)
    } else if (paceJustActivated) {
      this.showModifierPrompt('pace: on', 0xffb08d)
    } else if (safetyJustActivated) {
      this.showModifierPrompt('safety: on', 0x9fe8c8)
    }

    if (input.shotTypeSelection) {
      if (input.shotTypeSelection === 'flat') {
        this.showModifierPrompt('shot: flat', 0xf6d48a)
      } else if (input.shotTypeSelection === 'topspin') {
        this.showModifierPrompt('shot: topspin', 0x9bcfff)
      } else {
        this.showModifierPrompt('shot: slice', 0xb7e5ff)
      }
    }

    this.wasPaceModifierActive = input.paceModifierActive
    this.wasSafetyModifierActive = input.safetyModifierActive
  }

  private showModifierPrompt(message: string, accentColor: number): void {
    this.modifierPromptText.setText(message)
    const width = Phaser.Math.Clamp(this.modifierPromptText.width + 30, 320, 760)
    this.modifierPromptBg.width = width
    this.modifierPromptBg.setStrokeStyle(1, accentColor, 0.9)
    this.modifierPromptBg.setVisible(true)
    this.modifierPromptText.setVisible(true)
    this.modifierPromptBg.setAlpha(0.82)
    this.modifierPromptText.setAlpha(1)
    this.modifierPromptRemainingMs = this.modifierPromptDurationMs
  }

  private updateModifierPrompt(deltaMs: number): void {
    if (this.modifierPromptRemainingMs <= 0) {
      if (this.modifierPromptBg.visible) {
        this.modifierPromptBg.setVisible(false)
        this.modifierPromptText.setVisible(false)
      }
      return
    }

    this.modifierPromptRemainingMs = Math.max(0, this.modifierPromptRemainingMs - deltaMs)
    const ratio = Phaser.Math.Clamp(this.modifierPromptRemainingMs / this.modifierPromptDurationMs, 0, 1)
    this.modifierPromptBg.setAlpha(0.18 + ratio * 0.64)
    this.modifierPromptText.setAlpha(ratio)
  }

  private updateDebugText(): void {
    const ballPosition = this.ball.getPosition()
    const ballVelocity = this.ball.getVelocity()
    const aiDifficultyProfile = aiDifficultyTuning[this.aiDifficulty]
    const shortRuleDetail =
      this.ruleDetail.length > 44 ? `${this.ruleDetail.slice(0, 41)}...` : this.ruleDetail
    this.debugText.setText([
      `FPS: ${Math.round(this.game.loop.actualFps)}`,
      `Phase: ${this.matchPhase} srv=${this.serverSide}(${this.getServeAttemptLabel()}) exp=${this.expectedHitter}`,
      `Player: x=${this.player.x.toFixed(1)} y=${this.player.y.toFixed(1)} aim=${this.player.getAimAngleDegrees().toFixed(1)}deg`,
      `Hit: ${this.getHitStateText()} type=${this.lastShotType} pwr=${this.player.getLastHitPowerMultiplier().toFixed(2)}`,
      `Hit2: chg=${Math.round(this.player.getChargeRatio() * 100)}% timing=${this.lastTimingQuality}`,
      `ShotEval: q=${Math.round(this.lastShotQuality * 100)}%`,
      `Pressure: recv(last)=${Math.round(this.lastIncomingPressure * 100)}%`,
      `PressFx: jit=±${this.lastAppliedJitterDeg.toFixed(1)}° pPen=${Math.round(this.lastPowerPenalty * 100)}% def=${this.lastForcedDefensiveReply ? 'yes' : 'no'}`,
      `RallyQ: player=${Math.round(this.lastPlayerShotQuality * 100)}% opp=${Math.round(this.lastOpponentShotQuality * 100)}%`,
      `Shape: lift=${this.playerSpinBias.toFixed(2)} pace=${this.paceModifierActive ? 'on' : 'off'} safe=${this.safetyModifierActive ? 'on' : 'off'}`,
      `Ball: x=${ballPosition.x.toFixed(1)} y=${ballPosition.y.toFixed(1)} z=${this.ball.getHeight().toFixed(1)}`,
      `Vel: x=${ballVelocity.x.toFixed(1)} y=${ballVelocity.y.toFixed(1)} z=${ballVelocity.z.toFixed(1)}`,
      `Ball2: b=${this.ball.getBounceCount()} spin=${this.ball.getTopSpin().toFixed(2)}`,
      `Rule: ${this.ruleState}`,
      `RuleD: ${shortRuleDetail}`,
      `Mode: ${this.achillesModeEnabled ? 'ACHILLES' : 'NORMAL'} (toggle ${achillesModeTuning.toggleKeyLabel})`,
      `Assist: aid=${this.trajectoryAidIntensity} precision=${this.precisionModeEnabled ? 'on' : 'off'} pause=${this.isPaused ? 'on' : 'off'}`,
      `AI: ${this.aiState} (${this.aiDifficulty}/${this.aiTacticsSystem.getCurrentProfile()}) dly=${Math.ceil(this.aiReactionRemainingMs)}ms`,
      `AITier: react=${aiDifficultyProfile.reactionDelayMs}ms mov=${aiDifficultyProfile.moveSpeed} err=±${aiDifficultyProfile.errorDeg}°`,
      `AIPrs: ${aiDifficultyProfile.pressureResilience} (${aiDifficultyProfile.label})`,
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
      const target = this.getPlayerServeTargetPoint(
        this.serveIsDeuceCourt,
        this.player.getAimDirection(),
        this.pendingPlayerSwingPowerMul,
      )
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
      this.playerSpinBias,
      this.paceModifierActive,
      this.safetyModifierActive,
    )
    this.pendingPlayerSwingMs = 0
    this.pendingPlayerSwingPowerMul = 1
  }

  private updateOpponentAI(deltaMs: number): void {
    const homeTarget = new Phaser.Math.Vector2(
      worldBounds.width / 2 + aiTuning.homeXOffset,
      this.opponentMovementBounds.top + aiTuning.defendDepthFromTop,
    )
    const ballPosition = this.ball.getPosition()
    const ballVelocity = this.ball.getVelocity()
    const aiStep = this.opponentAISystem.step({
      deltaMs,
      difficulty: this.aiDifficulty,
      score: {
        playerPoints: this.scoring.getPoints('player'),
        opponentPoints: this.scoring.getPoints('opponent'),
        serverSide: this.serverSide,
      },
      serverSide: this.serverSide,
      expectedHitter: this.expectedHitter,
      matchPhase: this.matchPhase,
      serveIsDeuceCourt: this.serveIsDeuceCourt,
      serveAttempt: this.serveAttempt,
      canHitBall: this.canSideHitBall('opponent'),
      incomingToOpponent: this.isBallIncomingToOpponent(ballPosition, ballVelocity),
      ballPosition,
      ballVelocity,
      ballHeight: this.ball.getHeight(),
      playerPosition: new Phaser.Math.Vector2(this.player.x, this.player.y),
      opponentPosition: new Phaser.Math.Vector2(this.opponent.x, this.opponent.y),
      opponentBounds: this.opponentMovementBounds,
      homeTarget,
      state: {
        aiState: this.aiState,
        aiReactionRemainingMs: this.aiReactionRemainingMs,
        aiTargetRefreshRemainingMs: this.aiTargetRefreshRemainingMs,
        aiPrepareArmed: this.aiPrepareArmed,
        aiCommitLockRemainingMs: this.aiCommitLockRemainingMs,
        aiRecoveryRemainingMs: this.aiRecoveryRemainingMs,
        aiPrepareTarget: this.aiPrepareTarget,
      },
    })

    this.aiState = aiStep.state.aiState
    this.aiReactionRemainingMs = aiStep.state.aiReactionRemainingMs
    this.aiTargetRefreshRemainingMs = aiStep.state.aiTargetRefreshRemainingMs
    this.aiPrepareArmed = aiStep.state.aiPrepareArmed
    this.aiCommitLockRemainingMs = aiStep.state.aiCommitLockRemainingMs
    this.aiRecoveryRemainingMs = aiStep.state.aiRecoveryRemainingMs
    this.aiPrepareTarget.copy(aiStep.state.aiPrepareTarget)

    this.opponent.moveToward(
      aiStep.moveTarget,
      aiStep.moveSpeed,
      aiTuning.moveArriveDistance,
      aiTuning.moveSnapDistance,
      deltaMs,
    )

    if (aiStep.aiMiss) {
      this.concludePoint('player', 'AI_MISS', 'Opponent mistimed the ball')
      return
    }

    if (aiStep.strike) {
      this.executeStrike(
        'opponent',
        aiStep.strike.direction,
        aiStep.strike.shotType,
        { quality: 'perfect', severity: aiStep.strike.timingSeverity, delta: 0 },
        aiStep.strike.isServe,
        aiStep.strike.extraErrorDeg,
        aiStep.strike.manualPowerMultiplier,
      )
    }
  }

  private executeStrike(
    side: Side,
    baseDirection: Phaser.Math.Vector2,
    shotType: ShotType,
    timing: TimingEvaluation,
    isServe: boolean,
    extraErrorDeg: number,
    manualPowerMultiplier = 1,
    spinBias = 0,
    paceModifierActive = false,
    safetyModifierActive = false,
  ): void {
    const actor = side === 'player' ? this.player : this.opponent
    const actorBody = actor.body as Phaser.Physics.Arcade.Body | null
    const actorSpeed = actorBody ? actorBody.velocity.length() : 0
    const strike = this.contactSystem.computeStrike({
      side,
      baseDirection,
      shotType,
      timing,
      isServe,
      extraErrorDeg,
      manualPowerMultiplier,
      precisionModeEnabled: this.precisionModeEnabled,
      actorPosition: new Phaser.Math.Vector2(actor.x, actor.y),
      actorSpeed,
      ballPosition: this.ball.getPosition(),
      ballVelocity: this.ball.getVelocity(),
      serveAttempt: this.serveAttempt,
      spinBias,
      paceModifierActive,
      safetyModifierActive,
      incomingShotQuality: side === 'player' ? this.lastOpponentShotQuality : this.lastPlayerShotQuality,
      receiverPressureResistance:
        side === 'player'
          ? shotPressureResponseTuning.playerPressureResponseMultiplier
          : side === 'opponent'
            ? aiDifficultyTuning[this.aiDifficulty].pressureResponseMultiplier
            : 1,
      forcedDefensiveMaxChance:
        side === 'player'
          ? shotPressureResponseTuning.playerForcedDefensiveMaxChance
          : aiDifficultyTuning[this.aiDifficulty].forcedDefensiveReplyMaxChance,
    })

    this.ball.launch(
      strike.launchX,
      strike.launchY,
      strike.launchDirection,
      strike.speedMultiplier,
      strike.verticalMultiplier,
      strike.bounceMultiplier,
      strike.dragMultiplier,
      strike.topSpin,
      strike.sideSpin,
      strike.launchHeight,
    )
    if (isServe) {
      this.audioSystem.setCrowdPhase('in_point')
    }
    if (side === 'opponent') {
      this.opponent.triggerHitPose()
    }
    const spinIntensity = Phaser.Math.Clamp(
      (Math.abs(strike.topSpin) + Math.abs(strike.sideSpin) * 0.7) / 1.45,
      0,
      1,
    )
    const strikeIntensity = Phaser.Math.Clamp(
      (strike.speedMultiplier - (isServe ? 0.72 : 0.84)) * 0.96 +
        strike.shotQuality * 0.42 +
        spinIntensity * 0.18 +
        (isServe ? 0.1 : 0),
      0,
      1,
    )
    this.audioSystem.emit(isServe ? 'serve_hit' : 'racket_hit', {
      actor: side,
      intensity: strikeIntensity,
    })
    this.spawnCC0Vfx('impact', actor.x + strike.launchDirection.x * 12, actor.y + strike.launchDirection.y * 12, {
      scale: Phaser.Math.Linear(
        0.084,
        isServe ? 0.168 : 0.142,
        Phaser.Math.Clamp(strikeIntensity * 0.8 + strike.shotQuality * 0.2, 0, 1),
      ),
      alpha: Phaser.Math.Linear(0.46, 0.68, strikeIntensity),
      durationMs: 170,
      tint: side === 'player' ? 0xcde6ff : 0xb7ddff,
      blendMode: Phaser.BlendModes.ADD,
    })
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
    this.lastShotQuality = strike.shotQuality
    this.lastIncomingPressure = strike.effectiveIncomingPressure
    this.lastAppliedJitterDeg = strike.appliedJitterDeg
    this.lastPowerPenalty = strike.appliedPowerPenalty
    this.lastForcedDefensiveReply = strike.forcedDefensiveReply
    if (side === 'player') {
      this.lastPlayerShotQuality = strike.shotQuality
    } else {
      this.lastOpponentShotQuality = strike.shotQuality
    }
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
    this.audioSystem.emit('net_hit', {
      intensity: Phaser.Math.Clamp(this.ball.getVelocity().length() / 520, 0.25, 1),
    })
    const netHitPoint = this.ball.getPosition()
    this.spawnCC0Vfx('net', netHitPoint.x, worldBounds.height / 2 - 2, {
      scale: 0.125,
      alpha: 0.62,
      durationMs: 200,
      tint: 0xddeeff,
      blendMode: Phaser.BlendModes.ADD,
    })

    const netOutcome = this.rulesEngine.resolveNetContact(this.currentShotIsServe, this.rallyLastHitter)
    if (netOutcome.type === 'serve_fault') {
      this.handleServeFault(netOutcome.reason)
      return
    }

    if (this.rallyLastHitter === 'player') {
      this.coachingSystem.pushEvent({ type: 'net_error' }, this.time.now)
    }

    if (netOutcome.type === 'point_end') {
      this.concludePoint(netOutcome.winner, netOutcome.state, netOutcome.detail)
    }
  }

  private resolveBounceRules(): void {
    if (!this.shotActive || !this.ball.didBounceThisFrame()) {
      return
    }
    const bounceSpin = Phaser.Math.Clamp(Math.abs(this.ball.getTopSpin()) / 1.1, 0, 1)
    this.audioSystem.emit('ground_bounce', {
      intensity: Phaser.Math.Clamp(
        this.ball.getVelocity().length() / 620 + bounceSpin * 0.34 + this.lastShotQuality * 0.16,
        0.2,
        1,
      ),
    })

    this.currentShotBounceCount += 1
    const bouncePoint = this.ball.getLastBouncePosition()
    this.spawnCC0Vfx('bounce', bouncePoint.x, bouncePoint.y - 1, {
      scale: 0.112,
      alpha: 0.5,
      durationMs: 220,
      tint: 0xded6b0,
      blendMode: Phaser.BlendModes.NORMAL,
    })
    const bounceOutcome = this.rulesEngine.resolveBounce({
      currentShotIsServe: this.currentShotIsServe,
      currentShotBounceCount: this.currentShotBounceCount,
      bouncePoint,
      expectedServeBox: this.expectedServeBox,
      rallyLastHitter: this.rallyLastHitter,
    })

    if (bounceOutcome.type === 'serve_fault') {
      this.handleServeFault(bounceOutcome.reason)
      return
    }
    if (bounceOutcome.type === 'serve_in') {
      this.currentShotIsServe = false
      this.ruleState = 'SERVE_IN'
      this.ruleDetail = bounceOutcome.detail
      return
    }
    if (bounceOutcome.type === 'legal_bounce') {
      this.ruleState = 'LEGAL_BOUNCE'
      this.ruleDetail = bounceOutcome.detail
      return
    }

    this.concludePoint(bounceOutcome.winner, bounceOutcome.state, bounceOutcome.detail)
  }

  private concludePoint(winner: Side, state: string, detail: string): void {
    this.ruleState = state
    this.ruleDetail = detail
    this.audioSystem.setCrowdPhase('between_points')
    if (state === 'OUT' || state === 'FAULT' || state === 'DOUBLE_FAULT') {
      this.audioSystem.emit('out_call', {
        actor: this.rallyLastHitter,
        intensity: this.currentShotIsServe ? 0.62 : 0.5,
      })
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
    this.aiCommitLockRemainingMs = 0
    this.aiRecoveryRemainingMs = 0
    this.audioSystem.setCrowdPhase('between_points')
    this.audioSystem.emit('point_win', {
      winner: side,
      intensity: scoringEvent.setWinner ? 1 : scoringEvent.gameWinner ? 0.8 : 0.6,
    })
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
    this.lastShotQuality = 0
    this.lastPlayerShotQuality = 0
    this.lastOpponentShotQuality = 0
    this.lastIncomingPressure = 0
    this.lastAppliedJitterDeg = 0
    this.lastPowerPenalty = 0
    this.lastForcedDefensiveReply = false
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
    this.audioSystem.setCrowdPhase('between_points')

    this.aiReactionRemainingMs = aiDifficultyTuning[this.aiDifficulty].reactionDelayMs
    this.aiTargetRefreshRemainingMs = 0
    this.aiPrepareArmed = false
    this.aiCommitLockRemainingMs = 0
    this.aiRecoveryRemainingMs = 0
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
    const lineColor = isHitActive
      ? courtPalette.hitActive
      : this.paceModifierActive && !this.safetyModifierActive
        ? 0xffb08d
        : this.safetyModifierActive && !this.paceModifierActive
          ? 0x9fe8c8
          : courtPalette.aimGuide

    this.aimGuide.lineStyle(2, lineColor, 0.62)
    this.aimGuide.lineBetween(startX, startY, endX, endY)
    const reticleKey = this.resolveCC0VisualCueKey('ui_icon_target')
    if (reticleKey) {
      const reticle = this.getOrCreateAimGuideReticleIcon(reticleKey)
      reticle.setPosition(endX, endY)
      reticle.setScale(isHitActive ? 0.152 : 0.138)
      reticle.setAlpha(isHitActive ? 0.94 : 0.78)
      reticle.setTint(lineColor)
      reticle.setVisible(true)
      return
    }

    if (this.aimGuideReticleIcon) {
      this.aimGuideReticleIcon.setVisible(false)
    }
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
      deltaMs,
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

    if (side === 'opponent' && this.shouldOpponentLeaveLikelyOutBall()) {
      return false
    }

    const actor = side === 'player' ? this.player : this.opponent
    const ballPosition = this.ball.getPosition()
    const distance = Phaser.Math.Distance.Between(actor.x, actor.y, ballPosition.x, ballPosition.y)
    const strikeDistance =
      side === 'opponent'
        ? matchTuning.strikeDistance * aiDifficultyTuning[this.aiDifficulty].strikeReachMultiplier
        : matchTuning.strikeDistance

    if (distance > strikeDistance) {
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

  private shouldOpponentLeaveLikelyOutBall(): boolean {
    if (
      !this.shotActive ||
      this.matchPhase !== 'rally' ||
      this.expectedHitter !== 'opponent' ||
      this.currentShotBounceCount > 0
    ) {
      return false
    }

    const ballPosition = this.ball.getPosition()
    const ballVelocity = this.ball.getVelocity()
    if (ballVelocity.y > -35) {
      return false
    }

    const predictedBounce = this.predictFirstBouncePoint(
      ballPosition,
      ballVelocity,
      this.ball.getHeight(),
      this.ball.getTopSpin(),
    )
    if (!predictedBounce || this.isInsideSinglesCourt(predictedBounce)) {
      return false
    }

    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfSinglesW = courtDimensions.singlesWidth / 2
    const halfCourtH = courtDimensions.height / 2
    const minX = centerX - halfSinglesW
    const maxX = centerX + halfSinglesW
    const minY = centerY - halfCourtH
    const maxY = centerY + halfCourtH
    const clearMargin = 8

    const clearlyOut =
      predictedBounce.x < minX - clearMargin ||
      predictedBounce.x > maxX + clearMargin ||
      predictedBounce.y < minY - clearMargin ||
      predictedBounce.y > maxY + clearMargin
    if (!clearlyOut) {
      return false
    }

    return predictedBounce.y < centerY - 6
  }

  private predictFirstBouncePoint(
    position: Phaser.Math.Vector2,
    velocity: Phaser.Math.Vector3,
    height: number,
    topSpin: number,
  ): Phaser.Math.Vector2 | null {
    const deltaSeconds = 1 / 120
    let x = position.x
    let y = position.y
    let z = Math.max(0, height)
    let velocityX = velocity.x
    let velocityY = velocity.y
    let velocityZ = velocity.z
    let spin = topSpin

    for (let i = 0; i < 220; i += 1) {
      const previousX = x
      const previousY = y
      const previousZ = z

      const airDragFactor = Math.max(0, 1 - ballTuning.airDragPerSecond * deltaSeconds)
      velocityX *= airDragFactor
      velocityY *= airDragFactor
      velocityZ -= (ballTuning.gravity + spin * ballTuning.topspinGravityInfluence) * deltaSeconds

      x += velocityX * deltaSeconds
      y += velocityY * deltaSeconds
      z += velocityZ * deltaSeconds

      const spinDecay = Phaser.Math.Clamp(ballTuning.spinDecayAirPerSecond * deltaSeconds, 0, 1)
      spin = Phaser.Math.Linear(spin, 0, spinDecay)

      if (z <= 0 && previousZ > 0) {
        const t = previousZ / (previousZ - z)
        return new Phaser.Math.Vector2(
          previousX + (x - previousX) * t,
          previousY + (y - previousY) * t,
        )
      }
    }

    return null
  }

  private evaluateTimingForSide(side: Side): TimingEvaluation {
    if (this.matchPhase === 'pre_serve') {
      return { quality: 'perfect', severity: 0, delta: 0 }
    }

    const actorY = side === 'player' ? this.player.y : this.opponent.y
    const strikeY = actorY + (side === 'player' ? -6 : 6)
    return this.contactSystem.evaluateTiming({
      side,
      strikeY,
      ballPosition: this.ball.getPosition(),
      ballHeight: this.ball.getHeight(),
      precisionModeEnabled: this.precisionModeEnabled,
    })
  }

  private getPlayerMovementBounds(): Phaser.Geom.Rectangle {
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfOuterW = courtDimensions.width / 2
    const halfOuterH = courtDimensions.height / 2
    const baselineRecoveryMargin = 140
    const minX = centerX - halfOuterW + playerTuning.boundsPadding
    const maxX = centerX + halfOuterW - playerTuning.boundsPadding
    const minY = centerY + playerTuning.netClearance
    const maxY = centerY + halfOuterH + baselineRecoveryMargin

    return new Phaser.Geom.Rectangle(minX, minY, maxX - minX, maxY - minY)
  }

  private getOpponentMovementBounds(): Phaser.Geom.Rectangle {
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfOuterW = courtDimensions.width / 2
    const halfOuterH = courtDimensions.height / 2
    const baselineRecoveryMargin = 140
    const minX = centerX - halfOuterW + playerTuning.boundsPadding
    const maxX = centerX + halfOuterW - playerTuning.boundsPadding
    const minY = centerY - halfOuterH - baselineRecoveryMargin
    const maxY = centerY - playerTuning.netClearance

    return new Phaser.Geom.Rectangle(minX, minY, maxX - minX, maxY - minY)
  }

  private getServeBounds(side: Side, isDeuceCourt: boolean): Phaser.Geom.Rectangle {
    return this.rulesEngine.getServeBounds(side, isDeuceCourt)
  }

  private getServePosition(side: Side, isDeuceCourt: boolean): Phaser.Math.Vector2 {
    return this.rulesEngine.getServePosition(side, isDeuceCourt)
  }

  private getReceivePosition(side: Side, isDeuceCourt: boolean): Phaser.Math.Vector2 {
    return this.rulesEngine.getReceivePosition(side, isDeuceCourt)
  }

  private getServeTargetBox(server: Side, isDeuceCourt: boolean): ServiceBox {
    return this.rulesEngine.getServeTargetBox(server, isDeuceCourt)
  }

  private getServeTargetPoint(server: Side, isDeuceCourt: boolean): Phaser.Math.Vector2 {
    return this.rulesEngine.getServeTargetPoint(server, isDeuceCourt)
  }

  private getPlayerServeTargetPoint(
    isDeuceCourt: boolean,
    aimDirection: Phaser.Math.Vector2,
    servePowerMultiplier: number,
  ): Phaser.Math.Vector2 {
    const baseTarget = this.getServeTargetPoint('player', isDeuceCourt)
    const serveBox = this.getServeTargetBox('player', isDeuceCourt)
    const centerX = worldBounds.width / 2
    const centerY = worldBounds.height / 2
    const halfSinglesW = courtDimensions.singlesWidth / 2
    const topServiceY = centerY - courtDimensions.serviceLineOffset
    const boxPadding = 10
    const boxMinX = serveBox === 'top_left' ? centerX - halfSinglesW + boxPadding : centerX + boxPadding
    const boxMaxX = serveBox === 'top_left' ? centerX - boxPadding : centerX + halfSinglesW - boxPadding
    const boxMinY = topServiceY + boxPadding
    const boxMaxY = centerY - boxPadding

    const aim = aimDirection.clone()
    if (aim.lengthSq() < 0.0001 || aim.y >= -0.02) {
      aim.set(baseTarget.x - this.player.x, baseTarget.y - this.player.y)
    }
    aim.normalize()
    const powerRatio = Phaser.Math.Clamp((servePowerMultiplier - 1) / 0.26, 0, 1)
    const forwardIntent = Phaser.Math.Clamp(-aim.y, 0, 1)
    const targetY = Phaser.Math.Clamp(
      Phaser.Math.Linear(boxMaxY - 6, boxMinY + 6, forwardIntent) + Phaser.Math.Linear(8, -20, powerRatio),
      boxMinY,
      boxMaxY,
    )
    const aimY = Math.min(-0.08, aim.y)
    const t = (targetY - this.player.y) / aimY
    const projectedX = this.player.x + aim.x * Math.max(0, t)
    const powerBiasX = Phaser.Math.Linear(5, -7, powerRatio)

    return new Phaser.Math.Vector2(
      Phaser.Math.Clamp(projectedX + powerBiasX, boxMinX, boxMaxX),
      targetY,
    )
  }

  private isInsideSinglesCourt(point: Phaser.Math.Vector2): boolean {
    return this.rulesEngine.isInsideSinglesCourt(point)
  }

  private isBallIncomingToOpponent(
    ballPosition: Phaser.Math.Vector2,
    ballVelocity: Phaser.Math.Vector3,
  ): boolean {
    if (!this.shotActive || this.expectedHitter !== 'opponent') {
      return false
    }

    const netY = worldBounds.height / 2
    if (ballPosition.y > netY + 160) {
      return false
    }

    if (ballPosition.y < this.opponentMovementBounds.top - 30) {
      return false
    }

    if (ballVelocity.y <= 16) {
      return true
    }

    return ballPosition.y <= this.opponent.y + 128
  }

  private isSideOnRightCourt(side: Side, isDeuceCourt: boolean): boolean {
    return this.rulesEngine.isSideOnRightCourt(side, isDeuceCourt)
  }

  private getServeIsDeuceCourt(): boolean {
    const totalPointsInGame = this.scoring.getPoints('player') + this.scoring.getPoints('opponent')
    return this.rulesEngine.getServeIsDeuceCourt(totalPointsInGame)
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
