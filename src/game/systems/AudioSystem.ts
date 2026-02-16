import Phaser from 'phaser'
import {
  audioEventProfile,
  audioTuning,
  type AudioEvent,
  type AudioMixState,
} from '../config/audioConfig'

export class AudioSystem {
  private readonly audioContext: AudioContext | null
  private readonly masterNode: GainNode | null
  private readonly sfxNode: GainNode | null
  private readonly ambienceNode: GainNode | null
  private readonly musicNode: GainNode | null
  private mix: AudioMixState = { ...audioTuning.defaultMix }
  private ambienceElapsedMs = 0
  private musicElapsedMs = 0
  private enabled = true

  constructor(scene: Phaser.Scene) {
    const manager = scene.sound as Phaser.Sound.WebAudioSoundManager | undefined
    const context = manager && 'context' in manager ? (manager.context as AudioContext) : null
    this.audioContext = context ?? null

    if (!this.audioContext) {
      this.masterNode = null
      this.sfxNode = null
      this.ambienceNode = null
      this.musicNode = null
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

    this.applyMix()
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled
  }

  public emit(event: AudioEvent): void {
    if (!this.enabled || !this.audioContext || !this.sfxNode) {
      return
    }

    this.resumeIfNeeded()
    const profile = audioEventProfile[event]
    this.playTone(
      this.sfxNode,
      profile.frequency,
      profile.durationMs,
      profile.gain * this.mix.sfx,
      profile.type,
    )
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
    if (!this.enabled || !this.audioContext || !this.ambienceNode || !this.musicNode) {
      return
    }

    this.ambienceElapsedMs += deltaMs
    this.musicElapsedMs += deltaMs

    if (this.ambienceElapsedMs >= audioTuning.ambiencePulseMs) {
      this.ambienceElapsedMs = 0
      const jitter = Phaser.Math.FloatBetween(-audioTuning.ambienceVolumeJitter, audioTuning.ambienceVolumeJitter)
      this.playTone(
        this.ambienceNode,
        Phaser.Math.FloatBetween(96, 112),
        460,
        Phaser.Math.Clamp(0.1 + jitter, 0.04, 0.16) * this.mix.ambience,
        'sine',
      )
    }

    if (this.musicElapsedMs >= audioTuning.musicPulseMs) {
      this.musicElapsedMs = 0
      this.playTone(this.musicNode, Phaser.Math.FloatBetween(152, 168), 240, 0.12 * this.mix.music, 'triangle')
    }
  }

  public destroy(): void {
    if (this.masterNode) this.masterNode.disconnect()
    if (this.sfxNode) this.sfxNode.disconnect()
    if (this.ambienceNode) this.ambienceNode.disconnect()
    if (this.musicNode) this.musicNode.disconnect()
  }

  private applyMix(): void {
    if (!this.masterNode || !this.sfxNode || !this.ambienceNode || !this.musicNode) {
      return
    }

    this.masterNode.gain.value = this.mix.master
    this.sfxNode.gain.value = this.mix.sfx
    this.ambienceNode.gain.value = this.mix.ambience
    this.musicNode.gain.value = this.mix.music
  }

  private playTone(
    channelNode: GainNode,
    frequency: number,
    durationMs: number,
    gain: number,
    type: OscillatorType,
  ): void {
    if (!this.audioContext) {
      return
    }

    const now = this.audioContext.currentTime
    const oscillator = this.audioContext.createOscillator()
    const envelope = this.audioContext.createGain()

    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, now)
    envelope.gain.setValueAtTime(0, now)
    envelope.gain.linearRampToValueAtTime(gain, now + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000)

    oscillator.connect(envelope)
    envelope.connect(channelNode)
    oscillator.start(now)
    oscillator.stop(now + durationMs / 1000 + 0.02)
  }

  private resumeIfNeeded(): void {
    if (!this.audioContext || this.audioContext.state !== 'suspended') {
      return
    }

    void this.audioContext.resume()
  }
}
