import Phaser from 'phaser'
import { audioSampleConfig } from '../assets/audioSampleConfig'
import type { AssetPackMode } from '../config/matchConfig'
import {
  audioEventProfile,
  audioTuning,
  type AudioEvent,
  type AudioEventContext,
  type AudioMixState,
} from '../config/audioConfig'

type AudioSystemOptions = {
  assetPackMode?: AssetPackMode
}

type CrowdPhase = 'in_point' | 'between_points'

export class AudioSystem {
  private readonly scene: Phaser.Scene
  private readonly audioContext: AudioContext | null
  private readonly masterNode: GainNode | null
  private readonly sfxNode: GainNode | null
  private readonly ambienceNode: GainNode | null
  private readonly musicNode: GainNode | null
  private readonly crowdNoiseBuffer: AudioBuffer | null

  private mix: AudioMixState = { ...audioTuning.defaultMix }
  private assetPackMode: AssetPackMode
  private enabled = true

  private ambienceElapsedMs = 0
  private ambiencePulseTargetMs = audioTuning.ambiencePulseMinMs
  private musicElapsedMs = 0
  private musicStepIndex = 0

  private crowdBedLoop: Phaser.Sound.BaseSound | null = null
  private musicLoop: Phaser.Sound.BaseSound | null = null
  private currentMusicLoopKey: string | null = null
  private sampleStemElapsedMs = 0
  private sampleStemTargetMs = 0
  private sampleLoopSwapElapsedMs = 0
  private sampleLoopSwapTargetMs = 0
  private readonly activeCrowdReactions = new Set<Phaser.Sound.BaseSound>()
  private readonly crowdReactionFadeTweens = new Map<Phaser.Sound.BaseSound, Phaser.Tweens.Tween>()
  private crowdPhase: CrowdPhase = 'between_points'
  private crowdBedLevelCurrent = 1
  private crowdBedLevelTarget = 1

  constructor(scene: Phaser.Scene, options?: AudioSystemOptions) {
    this.scene = scene
    this.assetPackMode = options?.assetPackMode ?? 'legacy'

    const manager = scene.sound as Phaser.Sound.WebAudioSoundManager | undefined
    const context = manager && 'context' in manager ? (manager.context as AudioContext) : null
    this.audioContext = context ?? null

    if (!this.audioContext) {
      this.masterNode = null
      this.sfxNode = null
      this.ambienceNode = null
      this.musicNode = null
      this.crowdNoiseBuffer = null
      this.resetSampleTargets()
      return
    }

    this.masterNode = this.audioContext.createGain()
    this.sfxNode = this.audioContext.createGain()
    this.ambienceNode = this.audioContext.createGain()
    this.musicNode = this.audioContext.createGain()

    this.sfxNode.connect(this.masterNode)
    this.ambienceNode.connect(this.masterNode)
    this.musicNode.connect(this.masterNode)
    this.masterNode.connect(this.audioContext.destination)

    this.crowdNoiseBuffer = this.createNoiseBuffer(2.2)
    this.ambiencePulseTargetMs = Phaser.Math.Between(
      audioTuning.ambiencePulseMinMs,
      audioTuning.ambiencePulseMaxMs,
    )
    this.resetSampleTargets()
    this.applyMix()
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (!enabled) {
      this.stopSampleLoops()
      return
    }
    this.resetSampleTargets()
  }

  public setAssetPackMode(mode: AssetPackMode): void {
    if (this.assetPackMode === mode) {
      return
    }
    this.assetPackMode = mode
    this.stopSampleLoops()
    this.resetSampleTargets()
  }

  public setCrowdPhase(phase: CrowdPhase): void {
    try {
      if (this.crowdPhase === phase) {
        return
      }
      this.crowdPhase = phase
      if (phase === 'in_point') {
        this.crowdBedLevelTarget = 0.08
        this.fadeOutActiveCrowdReactions(2850)
        return
      }
      this.crowdBedLevelTarget = 1
    } catch {
      // Audio state transitions must be fail-safe for gameplay.
    }
  }

  public getAssetPackMode(): AssetPackMode {
    return this.assetPackMode
  }

  public emit(event: AudioEvent, context?: AudioEventContext): void {
    try {
      if (!this.enabled || !this.audioContext || !this.sfxNode || !this.ambienceNode) {
        return
      }

      this.resumeIfNeeded()
      if (this.assetPackMode === 'cc0') {
        const handledBySample = this.playSampleEvent(event, context)
        if (handledBySample) {
          return
        }
      }
      this.playLegacyEvent(event, context)
    } catch {
      // Audio failures should never break gameplay flow.
    }
  }

  public setMix(mix: AudioMixState): void {
    this.mix = {
      master: Phaser.Math.Clamp(mix.master, 0, 1),
      sfx: Phaser.Math.Clamp(mix.sfx, 0, 1),
      ambience: Phaser.Math.Clamp(mix.ambience, 0, 1),
      music: Phaser.Math.Clamp(mix.music, 0, 1),
    }
    this.applyMix()
  }

  public getMix(): AudioMixState {
    return { ...this.mix }
  }

  public update(deltaMs: number): void {
    try {
      if (!this.enabled || !this.audioContext || !this.ambienceNode || !this.musicNode) {
        return
      }

      if (this.audioContext.state !== 'running') {
        return
      }

      if (!audioTuning.musicEnabled) {
        this.stopSampleMusicLoop()
        this.musicElapsedMs = 0
      }

      if (this.assetPackMode === 'cc0') {
        const hasCrowdBed = this.ensureCrowdBedLoop()
        this.updateCrowdBedLevel(deltaMs)
        const hasMusicLoop = audioTuning.musicEnabled ? this.ensureMusicLoop() : false
        if (audioTuning.musicEnabled) {
          this.updateSampleMusicVariation(deltaMs)
        }
        this.updateLegacyAmbienceAndMusic(deltaMs, !hasCrowdBed, audioTuning.musicEnabled && !hasMusicLoop)
        return
      }

      this.updateLegacyAmbienceAndMusic(deltaMs, true, audioTuning.musicEnabled)
    } catch {
      // Keep scene update alive if an audio object misbehaves.
    }
  }

  public destroy(): void {
    this.stopSampleLoops()
    if (this.masterNode) this.masterNode.disconnect()
    if (this.sfxNode) this.sfxNode.disconnect()
    if (this.ambienceNode) this.ambienceNode.disconnect()
    if (this.musicNode) this.musicNode.disconnect()
  }

  private playSampleEvent(event: AudioEvent, context?: AudioEventContext): boolean {
    const profile = audioEventProfile[event]
    const intensity = Phaser.Math.Clamp(context?.intensity ?? 0.55, 0, 1)
    const shapedIntensity = Phaser.Math.Clamp(Math.pow(intensity, audioTuning.impactIntensityCurve), 0, 1)
    const eventGain = Phaser.Math.Clamp(profile.gain * Phaser.Math.Linear(1.35, 2.24, shapedIntensity), 0.08, 0.98)
    const sfxVolume = eventGain * this.channelMix('sfx')
    const playedPrimary = this.playSampleOneShot(audioSampleConfig.sfx[event], sfxVolume, 0.03)

    if (!playedPrimary) {
      return false
    }

    if (event === 'out_call') {
      this.playSampleCrowdCue('ooh', Phaser.Math.Clamp(intensity, 0.25, 0.7))
      return true
    }
    if (event === 'point_win') {
      if (context?.winner === 'player') {
        this.playSampleCrowdCue('cheer', Phaser.Math.Clamp(0.58 + intensity * 0.35, 0.6, 1))
      } else {
        this.playSampleCrowdCue('applause', Phaser.Math.Clamp(0.45 + intensity * 0.3, 0.45, 0.9))
      }
      return true
    }
    if (event === 'net_hit' && intensity > 0.56) {
      this.playSampleCrowdCue('ooh', Phaser.Math.Clamp(intensity * 0.7, 0.3, 0.55))
    }

    return true
  }

  private playSampleCrowdCue(kind: 'ooh' | 'applause' | 'cheer', intensity: number): boolean {
    const volume =
      audioTuning.sampleCrowdReactionBaseVolume *
      Phaser.Math.Clamp(intensity, 0.2, 1) *
      this.channelMix('ambience') *
      this.getCrowdActivityMultiplier()
    return this.playManagedCrowdCue(audioSampleConfig.crowd[kind], volume, 0.02)
  }

  private playSampleOneShot(keys: readonly string[], volume: number, rateJitter: number): boolean {
    const key = this.pickLoadedAudioKey(keys)
    if (!key) {
      return false
    }

    try {
      this.scene.sound.play(key, {
        volume: Phaser.Math.Clamp(volume, 0, 1),
        rate: Phaser.Math.FloatBetween(1 - rateJitter, 1 + rateJitter),
      })
      return true
    } catch {
      return false
    }
  }

  private ensureCrowdBedLoop(): boolean {
    if (this.crowdBedLoop && this.crowdBedLoop.isPlaying) {
      return true
    }

    const key = this.pickLoadedAudioKey(audioSampleConfig.crowd.bedLoop)
    if (!key) {
      return false
    }

    this.crowdBedLoop = this.scene.sound.add(key, {
      loop: true,
      volume: this.getCrowdBedLoopVolume(),
    })
    this.crowdBedLoop.play()
    this.applyMix()
    return true
  }

  private ensureMusicLoop(): boolean {
    if (this.musicLoop && this.musicLoop.isPlaying) {
      return true
    }

    const key = this.pickLoadedAudioKey(audioSampleConfig.music.loops)
    if (!key) {
      return false
    }

    this.startMusicLoop(key)
    return true
  }

  private updateSampleMusicVariation(deltaMs: number): void {
    if (!this.musicLoop || !this.musicLoop.isPlaying) {
      return
    }

    this.sampleStemElapsedMs += deltaMs
    if (this.sampleStemElapsedMs >= this.sampleStemTargetMs) {
      this.sampleStemElapsedMs = 0
      this.sampleStemTargetMs = Phaser.Math.Between(audioTuning.sampleMusicStemMinMs, audioTuning.sampleMusicStemMaxMs)
      const stemVolume = audioTuning.sampleMusicStemBaseVolume * this.channelMix('music')
      this.playSampleOneShot(audioSampleConfig.music.stems, stemVolume, 0.025)
    }

    const availableLoops = this.getLoadedAudioKeys(audioSampleConfig.music.loops)
    if (availableLoops.length <= 1) {
      return
    }

    this.sampleLoopSwapElapsedMs += deltaMs
    if (this.sampleLoopSwapElapsedMs < this.sampleLoopSwapTargetMs) {
      return
    }

    this.sampleLoopSwapElapsedMs = 0
    this.sampleLoopSwapTargetMs = Phaser.Math.Between(
      audioTuning.sampleMusicLoopSwapMinMs,
      audioTuning.sampleMusicLoopSwapMaxMs,
    )
    const alternatives = availableLoops.filter((key) => key !== this.currentMusicLoopKey)
    if (alternatives.length === 0) {
      return
    }

    const nextKey = Phaser.Utils.Array.GetRandom(alternatives)
    this.startMusicLoop(nextKey)
  }

  private startMusicLoop(key: string): void {
    if (this.musicLoop) {
      this.musicLoop.stop()
      this.musicLoop.destroy()
      this.musicLoop = null
    }

    this.musicLoop = this.scene.sound.add(key, {
      loop: true,
      volume: this.getMusicLoopVolume(),
    })
    this.musicLoop.play()
    this.currentMusicLoopKey = key
    this.sampleLoopSwapElapsedMs = 0
    this.sampleStemElapsedMs = 0
    this.applyMix()
  }

  private stopSampleLoops(): void {
    this.stopAllCrowdReactions()
    if (this.crowdBedLoop) {
      try {
        this.crowdBedLoop.stop()
        this.crowdBedLoop.destroy()
      } catch {
        // Ignore disposal errors from stale sound instances.
      }
      this.crowdBedLoop = null
    }
    this.stopSampleMusicLoop()
  }

  private stopSampleMusicLoop(): void {
    if (this.musicLoop) {
      try {
        this.musicLoop.stop()
        this.musicLoop.destroy()
      } catch {
        // Ignore disposal errors from stale sound instances.
      }
      this.musicLoop = null
    }
    this.currentMusicLoopKey = null
  }

  private updateLegacyAmbienceAndMusic(
    deltaMs: number,
    enableAmbience: boolean,
    enableMusic: boolean,
  ): void {
    if (enableAmbience) {
      this.ambienceElapsedMs += deltaMs
      if (this.ambienceElapsedMs >= this.ambiencePulseTargetMs) {
        this.ambienceElapsedMs = 0
        this.ambiencePulseTargetMs = Phaser.Math.Between(
          audioTuning.ambiencePulseMinMs,
          audioTuning.ambiencePulseMaxMs,
        )
        this.playAmbiencePulse()
      }
    }

    if (enableMusic) {
      this.musicElapsedMs += deltaMs
      while (this.musicElapsedMs >= audioTuning.musicStepMs) {
        this.musicElapsedMs -= audioTuning.musicStepMs
        this.playMusicStep()
        this.musicStepIndex += 1
      }
    }
  }

  private playLegacyEvent(event: AudioEvent, context?: AudioEventContext): void {
    switch (event) {
      case 'serve_hit':
        this.playServeImpact(context)
        return
      case 'racket_hit':
        this.playRacketImpact(context)
        return
      case 'ground_bounce':
        this.playBounceImpact(context)
        return
      case 'net_hit':
        this.playNetImpact(context)
        return
      case 'out_call':
        this.playOutCall(context)
        return
      case 'point_win':
        this.playPointWin(context)
        return
      default:
        this.playProfileEvent(event)
        return
    }
  }

  private playServeImpact(context?: AudioEventContext): void {
    if (!this.sfxNode) {
      return
    }

    const intensity = Phaser.Math.Clamp(context?.intensity ?? 0.65, 0, 1)
    const shapedIntensity = Phaser.Math.Clamp(Math.pow(intensity, audioTuning.impactIntensityCurve), 0, 1)
    const profile = audioEventProfile.serve_hit
    const mainFrequency = profile.frequency * Phaser.Math.FloatBetween(0.95, 1.08)
    this.playTone(
      this.sfxNode,
      mainFrequency,
      profile.durationMs * Phaser.Math.Linear(0.92, 1.18, shapedIntensity),
      profile.gain * Phaser.Math.Linear(0.9, audioTuning.serveImpactGainMax, shapedIntensity),
      profile.type,
      mainFrequency * 0.88,
    )
    this.playTone(
      this.sfxNode,
      112 * Phaser.Math.FloatBetween(0.96, 1.04),
      Phaser.Math.Linear(62, 86, shapedIntensity),
      Phaser.Math.Linear(0.17, 0.24, shapedIntensity),
      'sine',
      96,
    )
    this.playNoiseBurst(
      this.sfxNode,
      Phaser.Math.Linear(32, 56, shapedIntensity),
      Phaser.Math.Linear(0.044, audioTuning.serveNoiseGainMax, shapedIntensity),
      Phaser.Math.Linear(2000, 3000, shapedIntensity),
      Phaser.Math.Linear(1.45, 2.25, shapedIntensity),
    )
  }

  private playRacketImpact(context?: AudioEventContext): void {
    if (!this.sfxNode) {
      return
    }

    const intensity = Phaser.Math.Clamp(context?.intensity ?? 0.58, 0, 1)
    const shapedIntensity = Phaser.Math.Clamp(Math.pow(intensity, audioTuning.impactIntensityCurve), 0, 1)
    const profile = audioEventProfile.racket_hit
    const frequency = profile.frequency * Phaser.Math.FloatBetween(0.96, 1.05)
    this.playTone(
      this.sfxNode,
      frequency,
      profile.durationMs * Phaser.Math.Linear(0.92, 1.15, shapedIntensity),
      profile.gain * Phaser.Math.Linear(0.9, audioTuning.racketImpactGainMax, shapedIntensity),
      profile.type,
      frequency * 0.9,
    )
    this.playNoiseBurst(
      this.sfxNode,
      Phaser.Math.Linear(28, 46, shapedIntensity),
      Phaser.Math.Linear(0.032, audioTuning.racketNoiseGainMax, shapedIntensity),
      Phaser.Math.Linear(1700, 2500, shapedIntensity),
      Phaser.Math.Linear(1.35, 1.95, shapedIntensity),
    )
  }

  private playBounceImpact(context?: AudioEventContext): void {
    if (!this.sfxNode) {
      return
    }

    const intensity = Phaser.Math.Clamp(context?.intensity ?? 0.5, 0, 1)
    const shapedIntensity = Phaser.Math.Clamp(Math.pow(intensity, audioTuning.impactIntensityCurve), 0, 1)
    const profile = audioEventProfile.ground_bounce
    const frequency = profile.frequency * Phaser.Math.FloatBetween(0.92, 1.06)
    this.playTone(
      this.sfxNode,
      frequency,
      (profile.durationMs + 20) * Phaser.Math.Linear(0.92, 1.14, shapedIntensity),
      profile.gain * Phaser.Math.Linear(0.9, audioTuning.bounceImpactGainMax, shapedIntensity),
      'sine',
      frequency * 0.74,
    )
  }

  private playNetImpact(context?: AudioEventContext): void {
    if (!this.sfxNode) {
      return
    }

    const intensity = Phaser.Math.Clamp(context?.intensity ?? 0.6, 0, 1)
    const profile = audioEventProfile.net_hit
    const frequency = profile.frequency * Phaser.Math.FloatBetween(0.94, 1.04)
    this.playTone(
      this.sfxNode,
      frequency,
      profile.durationMs,
      profile.gain * Phaser.Math.Linear(0.92, 1.18, intensity),
      'square',
      frequency * 1.18,
    )
    this.playNoiseBurst(this.sfxNode, 84, 0.07, 1400, 2.4)
  }

  private playOutCall(context?: AudioEventContext): void {
    if (!this.sfxNode || !this.ambienceNode) {
      return
    }

    const intensity = Phaser.Math.Clamp(context?.intensity ?? 0.45, 0, 1)
    const profile = audioEventProfile.out_call
    const frequency = profile.frequency * Phaser.Math.FloatBetween(0.96, 1.03)
    this.playTone(this.sfxNode, frequency * 1.02, profile.durationMs + 24, profile.gain, profile.type, frequency * 0.9)
    this.playCrowdReaction(Phaser.Math.Linear(0.3, 0.6, intensity))
  }

  private playPointWin(context?: AudioEventContext): void {
    if (!this.sfxNode || !this.ambienceNode) {
      return
    }

    const intensity = Phaser.Math.Clamp(context?.intensity ?? 0.7, 0, 1)
    const profile = audioEventProfile.point_win
    const baseFrequency = profile.frequency * Phaser.Math.FloatBetween(0.98, 1.04)
    this.playTone(this.sfxNode, baseFrequency, profile.durationMs + 40, profile.gain, 'triangle', baseFrequency * 1.03)
    this.playTone(this.sfxNode, baseFrequency * 1.25, profile.durationMs + 30, profile.gain * 0.64, 'triangle')
    this.playCrowdReaction(Phaser.Math.Linear(0.56, 0.96, intensity))
  }

  private playProfileEvent(event: AudioEvent): void {
    if (!this.sfxNode) {
      return
    }

    const profile = audioEventProfile[event]
    const frequency = profile.frequency * Phaser.Math.FloatBetween(0.96, 1.05)
    const durationMs = profile.durationMs * Phaser.Math.FloatBetween(0.9, 1.08)
    this.playTone(this.sfxNode, frequency, durationMs, profile.gain, profile.type, frequency * 0.97)
  }

  private playAmbiencePulse(): void {
    if (!this.ambienceNode) {
      return
    }

    const jitter = Phaser.Math.FloatBetween(-audioTuning.ambienceVolumeJitter, audioTuning.ambienceVolumeJitter)
    const murmurGain =
      Phaser.Math.Clamp(0.09 + jitter, 0.05, 0.15) * Phaser.Math.Linear(0.2, 1, this.getCrowdActivityMultiplier())
    this.playNoiseBurst(this.ambienceNode, 720, murmurGain * 0.45, Phaser.Math.FloatBetween(760, 980), 0.8)
    this.playTone(
      this.ambienceNode,
      Phaser.Math.FloatBetween(94, 112),
      560,
      murmurGain,
      'sine',
      Phaser.Math.FloatBetween(90, 106),
    )

    if (Math.random() < 0.22) {
      this.playNoiseBurst(this.ambienceNode, 190, 0.05, Phaser.Math.FloatBetween(1300, 1750), 1.3)
    }
  }

  private playMusicStep(): void {
    if (!this.musicNode) {
      return
    }

    const progression = audioTuning.musicProgression
    const scale = audioTuning.musicScaleHz
    const leadPattern = audioTuning.musicLeadPattern
    const chord = progression[Math.floor(this.musicStepIndex / 4) % progression.length]
    const leadDegree = leadPattern[this.musicStepIndex % leadPattern.length]
    const leadFrequency = scale[leadDegree]

    this.playTone(
      this.musicNode,
      leadFrequency,
      audioTuning.musicStepMs * 0.92,
      audioTuning.musicLeadGain,
      'triangle',
      leadFrequency * 1.01,
    )

    if (this.musicStepIndex % 2 === 0) {
      const padRoot = scale[chord[0]] * 0.5
      this.playTone(
        this.musicNode,
        padRoot,
        audioTuning.musicStepMs * 2.7,
        audioTuning.musicPadGain,
        'sine',
        padRoot * 0.994,
      )
    }

    if (this.musicStepIndex % 4 === 0) {
      const upper = scale[chord[2]]
      this.playTone(
        this.musicNode,
        upper,
        audioTuning.musicStepMs * 1.8,
        audioTuning.musicPadGain * 0.72,
        'triangle',
      )
    }
  }

  private playCrowdReaction(intensity: number): void {
    if (!this.ambienceNode) {
      return
    }

    const clampedIntensity = Phaser.Math.Clamp(intensity, 0.2, 1) * this.getCrowdActivityMultiplier()
    this.playNoiseBurst(
      this.ambienceNode,
      Phaser.Math.Linear(260, 780, clampedIntensity),
      Phaser.Math.Linear(0.045, 0.12, clampedIntensity),
      Phaser.Math.Linear(880, 1300, clampedIntensity),
      Phaser.Math.Linear(0.8, 1.6, clampedIntensity),
    )
    this.playTone(
      this.ambienceNode,
      Phaser.Math.Linear(210, 270, clampedIntensity),
      Phaser.Math.Linear(220, 520, clampedIntensity),
      Phaser.Math.Linear(0.022, 0.055, clampedIntensity),
      'sawtooth',
      Phaser.Math.Linear(190, 230, clampedIntensity),
    )
  }

  private applyMix(): void {
    if (!this.masterNode || !this.sfxNode || !this.ambienceNode || !this.musicNode) {
      return
    }

    this.masterNode.gain.value = this.mix.master
    this.sfxNode.gain.value = this.mix.sfx
    this.ambienceNode.gain.value = this.mix.ambience
    this.musicNode.gain.value = this.mix.music

    if (this.crowdBedLoop) {
      this.setSampleLoopVolume(this.crowdBedLoop, this.getCrowdBedLoopVolume())
    }
    if (this.musicLoop) {
      this.setSampleLoopVolume(this.musicLoop, this.getMusicLoopVolume())
    }
  }

  private getCrowdBedLoopVolume(): number {
    return Phaser.Math.Clamp(
      audioTuning.sampleCrowdBedBaseVolume * this.channelMix('ambience') * this.crowdBedLevelCurrent,
      0,
      1,
    )
  }

  private getMusicLoopVolume(): number {
    return Phaser.Math.Clamp(audioTuning.sampleMusicLoopBaseVolume * this.channelMix('music'), 0, 1)
  }

  private channelMix(channel: 'sfx' | 'ambience' | 'music'): number {
    return Phaser.Math.Clamp(this.mix.master * this.mix[channel], 0, 1)
  }

  private setSampleLoopVolume(sound: Phaser.Sound.BaseSound | null, volume: number): void {
    if (!sound) {
      return
    }

    const candidate = sound as unknown as {
      setVolume?: (value: number) => void
      volume?: number
    }
    if (typeof candidate.setVolume === 'function') {
      candidate.setVolume(volume)
      return
    }
    if (typeof candidate.volume === 'number') {
      candidate.volume = volume
    }
  }

  private getCrowdActivityMultiplier(): number {
    return this.crowdPhase === 'between_points' ? 1 : 0.08
  }

  private updateCrowdBedLevel(deltaMs: number): void {
    const diff = this.crowdBedLevelTarget - this.crowdBedLevelCurrent
    if (Math.abs(diff) < 0.002) {
      this.crowdBedLevelCurrent = this.crowdBedLevelTarget
    } else {
      const step = Phaser.Math.Clamp((deltaMs / 1000) * 1.8, 0, 1)
      this.crowdBedLevelCurrent = Phaser.Math.Linear(this.crowdBedLevelCurrent, this.crowdBedLevelTarget, step)
    }

    if (this.crowdBedLoop) {
      this.setSampleLoopVolume(this.crowdBedLoop, this.getCrowdBedLoopVolume())
    }
  }

  private playManagedCrowdCue(keys: readonly string[], volume: number, rateJitter: number): boolean {
    const key = this.pickLoadedAudioKey(keys)
    if (!key) {
      return false
    }

    try {
      const sound = this.scene.sound.add(key, {
        volume: Phaser.Math.Clamp(volume, 0, 1),
        rate: Phaser.Math.FloatBetween(1 - rateJitter, 1 + rateJitter),
      })
      const cleanup = (): void => {
        this.releaseCrowdReaction(sound, false)
      }
      sound.once('complete', cleanup)
      sound.once('destroy', cleanup)
      this.activeCrowdReactions.add(sound)
      sound.play()
      return true
    } catch {
      return false
    }
  }

  private fadeOutActiveCrowdReactions(durationMs: number): void {
    for (const sound of [...this.activeCrowdReactions]) {
      try {
        this.stopCrowdReactionFadeTween(sound)
        const startVolume = this.getSoundVolume(sound)
        const tween = this.scene.tweens.addCounter({
          from: startVolume,
          to: 0,
          duration: durationMs,
          ease: 'Cubic.Out',
          onUpdate: (activeTween) => {
            const tweenValue = activeTween.getValue()
            if (typeof tweenValue === 'number') {
              this.setSoundVolume(sound, tweenValue)
            }
          },
          onComplete: () => {
            this.stopCrowdReactionFadeTween(sound)
            this.releaseCrowdReaction(sound, true)
          },
        })
        this.crowdReactionFadeTweens.set(sound, tween)
      } catch {
        this.releaseCrowdReaction(sound, true)
      }
    }
  }

  private stopAllCrowdReactions(): void {
    for (const sound of [...this.activeCrowdReactions]) {
      this.releaseCrowdReaction(sound, true)
    }
  }

  private releaseCrowdReaction(sound: Phaser.Sound.BaseSound, stopPlayback: boolean): void {
    if (!this.activeCrowdReactions.has(sound)) {
      return
    }
    this.stopCrowdReactionFadeTween(sound)
    this.activeCrowdReactions.delete(sound)
    const candidate = sound as unknown as {
      stop: () => void
      destroy: () => void
    }
    try {
      if (stopPlayback) {
        candidate.stop()
      }
      candidate.destroy()
    } catch {
      // Ignore disposal errors from already-disposed sound instances.
    }
  }

  private stopCrowdReactionFadeTween(sound: Phaser.Sound.BaseSound): void {
    const tween = this.crowdReactionFadeTweens.get(sound)
    if (!tween) {
      return
    }
    try {
      tween.stop()
      tween.remove()
    } catch {
      // Ignore invalid tween handles.
    }
    this.crowdReactionFadeTweens.delete(sound)
  }

  private getSoundVolume(sound: Phaser.Sound.BaseSound): number {
    const candidate = sound as unknown as {
      getVolume?: () => number
      volume?: number
    }
    if (typeof candidate.getVolume === 'function') {
      return Phaser.Math.Clamp(candidate.getVolume(), 0, 1)
    }
    if (typeof candidate.volume === 'number') {
      return Phaser.Math.Clamp(candidate.volume, 0, 1)
    }
    return 1
  }

  private setSoundVolume(sound: Phaser.Sound.BaseSound, volume: number): void {
    const safeVolume = Phaser.Math.Clamp(volume, 0, 1)
    const candidate = sound as unknown as {
      setVolume?: (value: number) => void
      volume?: number
    }
    try {
      if (typeof candidate.setVolume === 'function') {
        candidate.setVolume(safeVolume)
        return
      }
      if (typeof candidate.volume === 'number') {
        candidate.volume = safeVolume
      }
    } catch {
      this.releaseCrowdReaction(sound, true)
    }
  }

  private pickLoadedAudioKey(keys: readonly string[]): string | null {
    const available = this.getLoadedAudioKeys(keys)
    if (available.length === 0) {
      return null
    }
    return Phaser.Utils.Array.GetRandom(available)
  }

  private getLoadedAudioKeys(keys: readonly string[]): string[] {
    return keys.filter((key) => this.scene.cache.audio.exists(key))
  }

  private resetSampleTargets(): void {
    this.sampleStemElapsedMs = 0
    this.sampleLoopSwapElapsedMs = 0
    this.sampleStemTargetMs = Phaser.Math.Between(audioTuning.sampleMusicStemMinMs, audioTuning.sampleMusicStemMaxMs)
    this.sampleLoopSwapTargetMs = Phaser.Math.Between(
      audioTuning.sampleMusicLoopSwapMinMs,
      audioTuning.sampleMusicLoopSwapMaxMs,
    )
  }

  private playTone(
    channelNode: GainNode,
    frequency: number,
    durationMs: number,
    gain: number,
    type: OscillatorType,
    endFrequency = frequency,
  ): void {
    if (!this.audioContext || gain <= 0 || durationMs <= 0) {
      return
    }

    const now = this.audioContext.currentTime
    const oscillator = this.audioContext.createOscillator()
    const envelope = this.audioContext.createGain()
    const durationSec = durationMs / 1000

    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, now)
    oscillator.frequency.linearRampToValueAtTime(endFrequency, now + durationSec)

    envelope.gain.setValueAtTime(0.0001, now)
    envelope.gain.linearRampToValueAtTime(gain, now + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

    oscillator.connect(envelope)
    envelope.connect(channelNode)
    oscillator.start(now)
    oscillator.stop(now + durationSec + 0.02)
  }

  private playNoiseBurst(
    channelNode: GainNode,
    durationMs: number,
    gain: number,
    centerFrequency: number,
    q: number,
  ): void {
    if (!this.audioContext || !this.crowdNoiseBuffer || gain <= 0 || durationMs <= 0) {
      return
    }

    const now = this.audioContext.currentTime
    const durationSec = durationMs / 1000
    const source = this.audioContext.createBufferSource()
    source.buffer = this.crowdNoiseBuffer

    const filter = this.audioContext.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(centerFrequency, now)
    filter.Q.setValueAtTime(Math.max(0.1, q), now)

    const envelope = this.audioContext.createGain()
    envelope.gain.setValueAtTime(0.0001, now)
    envelope.gain.linearRampToValueAtTime(gain, now + 0.012)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

    const maxOffset = Math.max(0, this.crowdNoiseBuffer.duration - durationSec - 0.04)
    const startOffset = maxOffset > 0 ? Phaser.Math.FloatBetween(0, maxOffset) : 0

    source.connect(filter)
    filter.connect(envelope)
    envelope.connect(channelNode)

    source.start(now, startOffset)
    source.stop(now + durationSec + 0.03)
  }

  private createNoiseBuffer(durationSeconds: number): AudioBuffer | null {
    if (!this.audioContext) {
      return null
    }

    const sampleRate = this.audioContext.sampleRate
    const frameCount = Math.max(1, Math.floor(sampleRate * durationSeconds))
    const buffer = this.audioContext.createBuffer(1, frameCount, sampleRate)
    const channel = buffer.getChannelData(0)
    let accumulator = 0

    for (let i = 0; i < frameCount; i += 1) {
      const white = Math.random() * 2 - 1
      accumulator = accumulator * 0.985 + white * 0.09
      channel[i] = accumulator
    }

    return buffer
  }

  private resumeIfNeeded(): void {
    if (!this.audioContext || this.audioContext.state !== 'suspended') {
      return
    }

    void this.audioContext.resume()
  }
}
