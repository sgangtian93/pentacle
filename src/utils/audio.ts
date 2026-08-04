/**
 * Web Audio API を使用した効果音 (SE) ＆ BGM 音声合成マネージャー
 * 外部アセットファイルがなくても100%確実に再生・音量制御ができるスタンドアロン音響エンジン
 */

export type SoundPreset = 'standard' | 'retro' | 'fantasy' | 'cyber'

export interface SoundPresetInfo {
  id: SoundPreset
  name: string
  icon: string
  description: string
}

export const SOUND_PRESETS: SoundPresetInfo[] = [
  { id: 'standard', name: 'スタンダード', icon: '🎵', description: '澄んだ優しいアンビエント音' },
  { id: 'retro', name: 'レトロ 8-Bit', icon: '👾', description: 'ピコピコ鳴る懐かしいゲーム機風' },
  { id: 'fantasy', name: 'ファンタジー', icon: '✨', description: 'ベル・オルゴール調の透明感ある響き' },
  { id: 'cyber', name: 'サイバー SF', icon: '⚡', description: 'SF・フューチャーテイストの電子音' }
]

class SoundManager {
  private ctx: AudioContext | null = null
  private bgmGain: GainNode | null = null
  private isBgmPlaying: boolean = false // デフォルトでBGMはOFF
  private bgmIntervalId: number | null = null

  // 設定値（デフォルト: SE・BGMともに50%、プリセット: standard）
  private seVolume: number = 0.5
  private bgmVolume: number = 0.5
  private isMuted: boolean = false
  private currentPreset: SoundPreset = 'standard'

  constructor() {
    this.loadSettings()
  }

  /**
   * LocalStorage から設定を読み込み
   */
  private loadSettings() {
    try {
      const savedSe = localStorage.getItem('pentacle_se_vol_v2')
      const savedBgm = localStorage.getItem('pentacle_bgm_vol_v2')
      const savedMute = localStorage.getItem('pentacle_muted_v2')
      const savedBgmPlaying = localStorage.getItem('pentacle_bgm_playing_v2')
      const savedPreset = localStorage.getItem('pentacle_sound_preset_v2') as SoundPreset | null

      if (savedSe !== null) this.seVolume = parseFloat(savedSe)
      if (savedBgm !== null) this.bgmVolume = parseFloat(savedBgm)
      if (savedMute !== null) this.isMuted = savedMute === 'true'
      if (savedBgmPlaying !== null) this.isBgmPlaying = savedBgmPlaying === 'true'
      if (savedPreset && SOUND_PRESETS.some(p => p.id === savedPreset)) {
        this.currentPreset = savedPreset
      }
    } catch (_) {}
  }

  /**
   * 設定を LocalStorage に保存
   */
  private saveSettings() {
    try {
      localStorage.setItem('pentacle_se_vol_v2', this.seVolume.toString())
      localStorage.setItem('pentacle_bgm_vol_v2', this.bgmVolume.toString())
      localStorage.setItem('pentacle_muted_v2', this.isMuted.toString())
      localStorage.setItem('pentacle_bgm_playing_v2', this.isBgmPlaying.toString())
      localStorage.setItem('pentacle_sound_preset_v2', this.currentPreset)
    } catch (_) {}
  }

  /**
   * AudioContext の初期化（ユーザー操作時にブラウザの音声制限を解除）
   */
  public initContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (AudioCtx) {
        this.ctx = new AudioCtx()
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume()
    }
    return this.ctx
  }

  /**
   * ユーザー初回操作時にBGMがON設定かつ未再生なら自動スタートする
   */
  public ensureBgmStarted() {
    this.initContext()
    if (this.isBgmPlaying && this.bgmIntervalId === null && !this.isMuted) {
      this.isBgmPlaying = false
      this.startBgm()
    }
  }

  // --- ゲッター / セッター ---
  public getSeVolume(): number { return this.seVolume }
  public getBgmVolume(): number { return this.bgmVolume }
  public getIsMuted(): boolean { return this.isMuted }
  public getPreset(): SoundPreset { return this.currentPreset }

  public setPreset(preset: SoundPreset) {
    if (this.currentPreset === preset) return
    this.currentPreset = preset
    this.saveSettings()

    // BGM再生中の場合は新プリセットのBGMにシームレス再スタート
    if (this.isBgmPlaying && !this.isMuted) {
      this.stopBgm()
      this.startBgm()
    }
  }

  public setSeVolume(vol: number) {
    this.seVolume = Math.max(0, Math.min(1, vol))
    this.saveSettings()
  }

  public setBgmVolume(vol: number) {
    this.bgmVolume = Math.max(0, Math.min(1, vol))
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setValueAtTime(this.isMuted ? 0 : this.bgmVolume * 0.9, this.ctx.currentTime)
    }
    this.saveSettings()
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted
    this.saveSettings()
    if (this.isMuted) {
      this.stopBgm()
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.isMuted)
    return this.isMuted
  }

  /**
   * 効果音再生用のゲインノードを作成
   */
  private createSeGain(): GainNode | null {
    if (this.isMuted || this.seVolume <= 0) return null
    const ctx = this.initContext()
    if (!ctx) return null

    const gain = ctx.createGain()
    gain.gain.value = this.seVolume
    gain.connect(ctx.destination)
    return gain
  }

  // ===== 効果音 (SE) 各種メソッド (プリセット対応) =====

  /**
   * ボタンクリック音
   */
  public playClick() {
    const gain = this.createSeGain()
    if (!gain || !this.ctx) return
    const now = this.ctx.currentTime

    if (this.currentPreset === 'retro') {
      // レトロ: Square波での8-bitピコッ
      const osc = this.ctx.createOscillator()
      osc.type = 'square'
      osc.frequency.setValueAtTime(900, now)
      osc.frequency.setValueAtTime(1200, now + 0.02)
      gain.gain.setValueAtTime(this.seVolume * 0.4, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.04)
    } else if (this.currentPreset === 'fantasy') {
      // ファンタジー: ハープ/チリーン音
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(1046.5, now) // C6
      osc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.05) // E6
      gain.gain.setValueAtTime(this.seVolume * 0.4, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.08)
    } else if (this.currentPreset === 'cyber') {
      // サイバー: デジタルピピ
      const osc = this.ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(1500, now)
      osc.frequency.exponentialRampToValueAtTime(600, now + 0.03)
      gain.gain.setValueAtTime(this.seVolume * 0.35, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.04)
    } else {
      // スタンダード: 軽快なカチッ音
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(800, now)
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.04)
      gain.gain.setValueAtTime(this.seVolume * 0.5, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.04)
    }
  }

  /**
   * カード配置音
   */
  public playPlaceCard() {
    const gain = this.createSeGain()
    if (!gain || !this.ctx) return
    const now = this.ctx.currentTime

    if (this.currentPreset === 'retro') {
      // レトロ: ポコッ (Square/Triangle重なり)
      const osc = this.ctx.createOscillator()
      osc.type = 'square'
      osc.frequency.setValueAtTime(300, now)
      osc.frequency.setValueAtTime(150, now + 0.04)
      gain.gain.setValueAtTime(this.seVolume * 0.7, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.08)
    } else if (this.currentPreset === 'fantasy') {
      // ファンタジー: クリスタルポトン（倍音共鳴）
      const osc1 = this.ctx.createOscillator()
      const osc2 = this.ctx.createOscillator()
      osc1.type = 'sine'
      osc1.frequency.setValueAtTime(523.25, now) // C5
      osc1.frequency.exponentialRampToValueAtTime(261.63, now + 0.1)

      osc2.type = 'triangle'
      osc2.frequency.setValueAtTime(1567.98, now) // G6 (輝き)
      osc2.frequency.exponentialRampToValueAtTime(783.99, now + 0.08)

      gain.gain.setValueAtTime(this.seVolume * 0.8, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12)
      osc1.connect(gain)
      osc2.connect(gain)
      osc1.start(now)
      osc2.start(now)
      osc1.stop(now + 0.12)
      osc2.stop(now + 0.12)
    } else if (this.currentPreset === 'cyber') {
      // サイバー: 重圧なビーム着地音 (Saw + Drop)
      const osc = this.ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(800, now)
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.08)
      gain.gain.setValueAtTime(this.seVolume * 0.6, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.09)
    } else {
      // スタンダード: ポトン・厚みのある着石音
      const osc1 = this.ctx.createOscillator()
      const osc2 = this.ctx.createOscillator()
      osc1.type = 'triangle'
      osc1.frequency.setValueAtTime(440, now)
      osc1.frequency.exponentialRampToValueAtTime(150, now + 0.08)
      osc2.type = 'sine'
      osc2.frequency.setValueAtTime(880, now)
      osc2.frequency.exponentialRampToValueAtTime(300, now + 0.06)
      gain.gain.setValueAtTime(this.seVolume * 0.9, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
      osc1.connect(gain)
      osc2.connect(gain)
      osc1.start(now)
      osc2.start(now)
      osc1.stop(now + 0.09)
      osc2.stop(now + 0.09)
    }
  }

  /**
   * カード回転音
   */
  public playRotateCard() {
    const gain = this.createSeGain()
    if (!gain || !this.ctx) return
    const now = this.ctx.currentTime

    if (this.currentPreset === 'retro') {
      // レトロ: テレレ (短音2段階ピッチ)
      const osc = this.ctx.createOscillator()
      osc.type = 'square'
      osc.frequency.setValueAtTime(400, now)
      osc.frequency.setValueAtTime(800, now + 0.04)
      gain.gain.setValueAtTime(this.seVolume * 0.6, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.09)
    } else if (this.currentPreset === 'fantasy') {
      // ファンタジー: 風鈴のような回旋音
      const osc = this.ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(659.25, now)
      osc.frequency.exponentialRampToValueAtTime(1318.51, now + 0.08)
      osc.frequency.exponentialRampToValueAtTime(987.77, now + 0.12)
      gain.gain.setValueAtTime(this.seVolume * 0.6, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.13)
    } else if (this.currentPreset === 'cyber') {
      // サイバー: ウィーン（SF回転効果音）
      const osc = this.ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(200, now)
      osc.frequency.exponentialRampToValueAtTime(1400, now + 0.08)
      gain.gain.setValueAtTime(this.seVolume * 0.5, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.11)
    } else {
      // スタンダード: シュッ
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(300, now)
      osc.frequency.exponentialRampToValueAtTime(900, now + 0.07)
      osc.frequency.exponentialRampToValueAtTime(500, now + 0.12)
      gain.gain.setValueAtTime(this.seVolume * 0.7, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.13)
    }
  }

  /**
   * カード選択音
   */
  public playSelect() {
    const gain = this.createSeGain()
    if (!gain || !this.ctx) return
    const now = this.ctx.currentTime

    if (this.currentPreset === 'retro') {
      const osc = this.ctx.createOscillator()
      osc.type = 'square'
      osc.frequency.setValueAtTime(500, now)
      osc.frequency.setValueAtTime(1000, now + 0.03)
      gain.gain.setValueAtTime(this.seVolume * 0.5, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.06)
    } else if (this.currentPreset === 'fantasy') {
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(880, now)
      osc.frequency.setValueAtTime(1320, now + 0.03)
      gain.gain.setValueAtTime(this.seVolume * 0.5, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.07)
    } else if (this.currentPreset === 'cyber') {
      const osc = this.ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(1200, now)
      osc.frequency.setValueAtTime(1800, now + 0.02)
      gain.gain.setValueAtTime(this.seVolume * 0.4, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.05)
    } else {
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(600, now)
      osc.frequency.setValueAtTime(900, now + 0.03)
      gain.gain.setValueAtTime(this.seVolume * 0.5, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.07)
    }
  }

  /**
   * 一手戻す音 (Undo)
   */
  public playUndo() {
    const gain = this.createSeGain()
    if (!gain || !this.ctx) return
    const now = this.ctx.currentTime

    if (this.currentPreset === 'retro') {
      const osc = this.ctx.createOscillator()
      osc.type = 'square'
      osc.frequency.setValueAtTime(600, now)
      osc.frequency.setValueAtTime(300, now + 0.05)
      gain.gain.setValueAtTime(this.seVolume * 0.6, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.09)
    } else if (this.currentPreset === 'fantasy') {
      const osc = this.ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(783.99, now)
      osc.frequency.exponentialRampToValueAtTime(392.00, now + 0.1)
      gain.gain.setValueAtTime(this.seVolume * 0.6, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.1)
    } else if (this.currentPreset === 'cyber') {
      const osc = this.ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(1000, now)
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.08)
      gain.gain.setValueAtTime(this.seVolume * 0.5, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.08)
    } else {
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(650, now)
      osc.frequency.exponentialRampToValueAtTime(250, now + 0.1)
      gain.gain.setValueAtTime(this.seVolume * 0.6, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
      osc.connect(gain)
      osc.start(now)
      osc.stop(now + 0.1)
    }
  }

  /**
   * リスタート音
   */
  public playReset() {
    const gain = this.createSeGain()
    if (!gain || !this.ctx) return
    const now = this.ctx.currentTime

    const notes = this.currentPreset === 'retro'
      ? [261.63, 329.63, 392.00, 523.25]
      : this.currentPreset === 'fantasy'
      ? [523.25, 659.25, 783.99, 1046.5]
      : this.currentPreset === 'cyber'
      ? [400, 600, 900, 1400]
      : [300, 450, 600]

    const waveType: OscillatorType = this.currentPreset === 'retro' ? 'square'
      : this.currentPreset === 'cyber' ? 'sawtooth'
      : 'triangle'

    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator()
      osc.type = waveType
      osc.frequency.setValueAtTime(freq, now + idx * 0.04)

      const subGain = this.ctx!.createGain()
      subGain.gain.setValueAtTime(this.seVolume * 0.5, now + idx * 0.04)
      subGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.07)

      osc.connect(subGain)
      subGain.connect(gain)

      osc.start(now + idx * 0.04)
      osc.stop(now + idx * 0.04 + 0.07)
    })
  }

  /**
   * 勝利ファンファーレ
   */
  public playWinFanfare() {
    const gain = this.createSeGain()
    if (!gain || !this.ctx) return
    const now = this.ctx.currentTime

    let notes: { freq: number; time: number; duration?: number }[] = []
    let waveType: OscillatorType = 'triangle'

    if (this.currentPreset === 'retro') {
      waveType = 'square'
      notes = [
        { freq: 261.63, time: 0.0 }, // C4
        { freq: 329.63, time: 0.08 }, // E4
        { freq: 392.00, time: 0.16 }, // G4
        { freq: 523.25, time: 0.24 }, // C5
        { freq: 659.25, time: 0.32 }, // E5
        { freq: 783.99, time: 0.44, duration: 0.6 } // G5
      ]
    } else if (this.currentPreset === 'fantasy') {
      waveType = 'sine'
      notes = [
        { freq: 523.25, time: 0.0 }, // C5
        { freq: 659.25, time: 0.1 }, // E5
        { freq: 783.99, time: 0.2 }, // G5
        { freq: 987.77, time: 0.3 }, // B5
        { freq: 1046.5, time: 0.42, duration: 0.9 } // C6
      ]
    } else if (this.currentPreset === 'cyber') {
      waveType = 'sawtooth'
      notes = [
        { freq: 440.0, time: 0.0 },
        { freq: 554.37, time: 0.08 },
        { freq: 659.25, time: 0.16 },
        { freq: 880.0, time: 0.26 },
        { freq: 1108.73, time: 0.38, duration: 0.7 }
      ]
    } else {
      waveType = 'triangle'
      notes = [
        { freq: 523.25, time: 0.0 },
        { freq: 659.25, time: 0.1 },
        { freq: 783.99, time: 0.2 },
        { freq: 1046.5, time: 0.35, duration: 0.8 }
      ]
    }

    notes.forEach(n => {
      const osc = this.ctx!.createOscillator()
      osc.type = waveType
      osc.frequency.setValueAtTime(n.freq, now + n.time)

      const subGain = this.ctx!.createGain()
      const dur = n.duration || 0.15
      subGain.gain.setValueAtTime(this.seVolume * 0.8, now + n.time)
      subGain.gain.exponentialRampToValueAtTime(0.001, now + n.time + dur)

      osc.connect(subGain)
      subGain.connect(gain)

      osc.start(now + n.time)
      osc.stop(now + n.time + dur)
    })
  }

  /**
   * 引き分け効果音
   */
  public playDraw() {
    const gain = this.createSeGain()
    if (!gain || !this.ctx) return
    const now = this.ctx.currentTime

    const notes = [440, 392, 349.23, 293.66]
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator()
      osc.type = this.currentPreset === 'retro' ? 'square' : 'triangle'
      osc.frequency.setValueAtTime(freq, now + idx * 0.09)

      const subGain = this.ctx!.createGain()
      subGain.gain.setValueAtTime(this.seVolume * 0.6, now + idx * 0.09)
      subGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.16)

      osc.connect(subGain)
      subGain.connect(gain)

      osc.start(now + idx * 0.09)
      osc.stop(now + idx * 0.09 + 0.16)
    })
  }

  // ===== BGM システム (テーマ別コード進行＆サウンドスタイル) =====

  /**
   * BGM の再生開始 / 停止トグル
   */
  public toggleBgm(): boolean {
    if (this.isBgmPlaying) {
      this.stopBgm()
      return false
    } else {
      this.startBgm()
      return true
    }
  }

  public startBgm() {
    if (this.isBgmPlaying || this.isMuted) return
    const ctx = this.initContext()
    if (!ctx) return

    this.isBgmPlaying = true
    this.saveSettings()
    this.bgmGain = ctx.createGain()
    this.bgmGain.gain.setValueAtTime(this.bgmVolume * 0.9, ctx.currentTime)
    this.bgmGain.connect(ctx.destination)

    // テーマ別BGMデータ構成
    let chordProgressions: { base: number[]; arp: number[] }[] = []
    let baseWave: OscillatorType = 'sine'
    let arpWave: OscillatorType = 'triangle'
    let intervalMs = 2500

    if (this.currentPreset === 'retro') {
      // レトロ 8-bit: ポップで元気なピコピココード (C -> G -> Am -> F)
      intervalMs = 1800
      baseWave = 'square'
      arpWave = 'square'
      chordProgressions = [
        { base: [261.63, 329.63], arp: [523.25, 659.25, 783.99, 1046.5] }, // C
        { base: [196.00, 246.94], arp: [392.00, 493.88, 587.33, 783.99] }, // G
        { base: [220.00, 261.63], arp: [440.00, 523.25, 659.25, 880.00] }, // Am
        { base: [174.61, 220.00], arp: [349.23, 440.00, 523.25, 698.46] }  // F
      ]
    } else if (this.currentPreset === 'fantasy') {
      // ファンタジー: 幻想的なオーケストリック・ベル (Fmaj7 -> G -> Em -> Am)
      intervalMs = 2800
      baseWave = 'triangle'
      arpWave = 'sine'
      chordProgressions = [
        { base: [174.61, 220.00, 261.63, 329.63], arp: [698.46, 880.00, 1046.5] }, // Fmaj7
        { base: [196.00, 246.94, 293.66], arp: [783.99, 987.77, 1174.66] },        // G
        { base: [164.81, 196.00, 246.94, 293.66], arp: [659.25, 783.99, 987.77] }, // Em7
        { base: [220.00, 261.63, 329.63, 392.00], arp: [880.00, 1046.5, 1318.5] }  // Am7
      ]
    } else if (this.currentPreset === 'cyber') {
      // サイバー SF: ディープ電子ドローン (Am9 -> Fmaj7 -> Dm9 -> E7alt)
      intervalMs = 2600
      baseWave = 'sawtooth'
      arpWave = 'triangle'
      chordProgressions = [
        { base: [110.00, 220.00, 261.63, 329.63], arp: [440.00, 493.88, 659.25] }, // Am9
        { base: [87.31, 174.61, 220.00, 261.63], arp: [349.23, 440.00, 523.25] },  // Fmaj7
        { base: [146.83, 220.00, 261.63, 349.23], arp: [587.33, 698.46, 880.00] }, // Dm9
        { base: [164.81, 207.65, 246.94, 311.13], arp: [659.25, 830.61, 987.77] }  // E7alt
      ]
    } else {
      // スタンダード: 落ち着いたアンビエント (Cmaj7 -> Am7 -> Fmaj7 -> G7)
      intervalMs = 2500
      baseWave = 'sine'
      arpWave = 'triangle'
      chordProgressions = [
        { base: [261.63, 329.63, 392.00, 493.88], arp: [523.25, 659.25] }, // Cmaj7
        { base: [220.00, 261.63, 329.63, 392.00], arp: [440.00, 659.25] }, // Am7
        { base: [174.61, 220.00, 261.63, 329.63], arp: [349.23, 523.25] }, // Fmaj7
        { base: [196.00, 246.94, 293.66, 349.23], arp: [392.00, 587.33] }  // G7
      ]
    }

    let chordIdx = 0

    const playNextChord = () => {
      if (!this.isBgmPlaying || !this.ctx || !this.bgmGain) return

      if (this.ctx.state === 'suspended') {
        this.ctx.resume()
      }

      const now = this.ctx.currentTime
      const currentEntry = chordProgressions[chordIdx]
      chordIdx = (chordIdx + 1) % chordProgressions.length

      // ベース和音
      currentEntry.base.forEach(freq => {
        const osc = this.ctx!.createOscillator()
        osc.type = baseWave
        osc.frequency.setValueAtTime(freq, now)

        const noteGain = this.ctx!.createGain()
        noteGain.gain.setValueAtTime(0.001, now)
        const peak = baseWave === 'sawtooth' ? 0.15 : baseWave === 'square' ? 0.12 : 0.35
        noteGain.gain.linearRampToValueAtTime(peak, now + 0.3)
        noteGain.gain.linearRampToValueAtTime(0.001, now + (intervalMs / 1000 - 0.1))

        osc.connect(noteGain)
        noteGain.connect(this.bgmGain!)

        osc.start(now)
        osc.stop(now + intervalMs / 1000)
      })

      // アルペジオ
      const stepTime = (intervalMs / 1000) / (currentEntry.arp.length + 1)
      currentEntry.arp.forEach((freq, i) => {
        const osc = this.ctx!.createOscillator()
        osc.type = arpWave
        const startTime = now + 0.2 + i * stepTime
        osc.frequency.setValueAtTime(freq, startTime)

        const noteGain = this.ctx!.createGain()
        const peak = arpWave === 'square' ? 0.12 : 0.25
        noteGain.gain.setValueAtTime(0.001, startTime)
        noteGain.gain.linearRampToValueAtTime(peak, startTime + 0.08)
        noteGain.gain.linearRampToValueAtTime(0.001, startTime + stepTime * 1.2)

        osc.connect(noteGain)
        noteGain.connect(this.bgmGain!)

        osc.start(startTime)
        osc.stop(startTime + stepTime * 1.3)
      })
    }

    playNextChord()
    this.bgmIntervalId = window.setInterval(playNextChord, intervalMs)
  }

  public stopBgm() {
    this.isBgmPlaying = false
    if (this.bgmIntervalId !== null) {
      clearInterval(this.bgmIntervalId)
      this.bgmIntervalId = null
    }
    this.saveSettings()
  }

  public getIsBgmPlaying(): boolean {
    return this.isBgmPlaying
  }
}

export const soundManager = new SoundManager()

