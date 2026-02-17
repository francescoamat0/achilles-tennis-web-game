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
  private readonly crowdNoiseBuffer: AudioBuffer | null
  private mix: AudioMixState = { ...audioTuning.defaultMix }
  private ambienceElapsedMs = 0
  private ambiencePulseTargetMs = audioTuning.ambiencePulseMinMs
  private musicElapsedMs = 0
  private musicStepIndex = 0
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
      this.crowdNoiseBuffer = null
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
    this.applyMix()
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled
  }

  public emit(event: AudioEvent): void {
    if (!this.enabled || !this.audioContext || !this.sfxNode || !this.ambienceNode) {
      return
    }

    this.resumeIfNeeded()
    switch (event) {
      case 'serve_hit':
        this.playServeImpact()
        return
      case 'racket_hit':
        this.playRacketImpact()
        return
      case 'ground_bounce':
        this.playBounceImpact()
        return
      case 'net_hit':
        this.playNetImpact()
        return
      case 'out_call':
        this.playOutCall()
        return
      case 'point_win':
        this.playPointWin()
        return
      default:
        this.playProfileEvent(event)
        return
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
    if (!this.enabled || !this.audioContext || !this.ambienceNode || !this.musicNode) {
      return
    }

    if (this.audioContext.state !== 'running') {
      return
    }

    this.ambienceElapsedMs += deltaMs
    if (this.ambienceElapsedMs >= this.ambiencePulseTargetMs) {
      this.ambienceElapsedMs = 0
      this.ambiencePulseTargetMs = Phaser.Math.Between(
        audioTuning.ambiencePulseMinMs,
        audioTuning.ambiencePulseMaxMs,
      )
      this.playAmbiencePulse()
    }

    this.musicElapsedMs += deltaMs
    while (this.musicElapsedMs >= audioTuning.musicStepMs) {
      this.musicElapsedMs -= audioTuning.musicStepMs
      this.playMusicStep()
      this.musicStepIndex += 1
    }
  }

  public destroy(): void {
    if (this.masterNode) this.masterNode.disconnect()
    if (this.sfxNode) this.sfxNode.disconnect()
    if (this.ambienceNode) this.ambienceNode.disconnect()
    if (this.musicNode) this.musicNode.disconnect()
  }

  private playServeImpact(): void {
    if (!this.sfxNode) {
      return
    }

    const profile = audioEventProfile.serve_hit
    const mainFrequency = profile.frequency * Phaser.Math.FloatBetween(0.95, 1.08)
    this.playTone(this.sfxNode, mainFrequency, profile.durationMs, profile.gain, profile.type, mainFrequency * 0.88)
    this.playTone(this.sfxNode, 112 * Phaser.Math.FloatBetween(0.96, 1.04), 70, 0.19, 'sine', 96)
    this.playNoiseBurst(this.sfxNode, 42, 0.05, 2300, 1.8)
  }

  private playRacketImpact(): void {
    if (!this.sfxNode) {
      return
    }

    const profile = audioEventProfile.racket_hit
    const frequency = profile.frequency * Phaser.Math.FloatBetween(0.96, 1.05)
    this.playTone(this.sfxNode, frequency, profile.durationMs, profile.gain, profile.type, frequency * 0.9)
    this.playNoiseBurst(this.sfxNode, 34, 0.035, 1900, 1.6)
  }

  private playBounceImpact(): void {
    if (!this.sfxNode) {
      return
    }

    const profile = audioEventProfile.ground_bounce
    const frequency = profile.frequency * Phaser.Math.FloatBetween(0.92, 1.06)
    this.playTone(this.sfxNode, frequency, profile.durationMs + 20, profile.gain, 'sine', frequency * 0.74)
  }

  private playNetImpact(): void {
    if (!this.sfxNode) {
      return
    }

    const profile = audioEventProfile.net_hit
    const frequency = profile.frequency * Phaser.Math.FloatBetween(0.94, 1.04)
    this.playTone(this.sfxNode, frequency, profile.durationMs, profile.gain, 'square', frequency * 1.18)
    this.playNoiseBurst(this.sfxNode, 84, 0.07, 1400, 2.4)
  }

  private playOutCall(): void {
    if (!this.sfxNode || !this.ambienceNode) {
      return
    }

    const profile = audioEventProfile.out_call
    const frequency = profile.frequency * Phaser.Math.FloatBetween(0.96, 1.03)
    this.playTone(this.sfxNode, frequency * 1.02, profile.durationMs + 24, profile.gain, profile.type, frequency * 0.9)
    this.playCrowdReaction(0.34)
  }

  private playPointWin(): void {
    if (!this.sfxNode || !this.ambienceNode) {
      return
    }

    const profile = audioEventProfile.point_win
    const baseFrequency = profile.frequency * Phaser.Math.FloatBetween(0.98, 1.04)
    this.playTone(this.sfxNode, baseFrequency, profile.durationMs + 40, profile.gain, 'triangle', baseFrequency * 1.03)
    this.playTone(this.sfxNode, baseFrequency * 1.25, profile.durationMs + 30, profile.gain * 0.64, 'triangle')
    this.playCrowdReaction(0.7)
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
    const murmurGain = Phaser.Math.Clamp(0.09 + jitter, 0.05, 0.15)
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

    const clampedIntensity = Phaser.Math.Clamp(intensity, 0.2, 1)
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
