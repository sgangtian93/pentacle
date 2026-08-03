import React, { useState, useRef } from 'react'
import { soundManager, SOUND_PRESETS, SoundPreset } from '../utils/audio'

type Props = {
  isOpen: boolean
  onClose: () => void
  showStoneText?: boolean
  onToggleShowStoneText?: (show: boolean) => void
  confirmAction?: boolean
  onToggleConfirmAction?: (confirm: boolean) => void
  confirmRotate?: boolean
  onToggleConfirmRotate?: (confirm: boolean) => void
  showLastActionHighlight?: boolean
  onToggleShowLastActionHighlight?: (show: boolean) => void
}

export const SettingsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  showStoneText = false,
  onToggleShowStoneText,
  confirmAction: confirmActionProp,
  onToggleConfirmAction,
  confirmRotate = true,
  onToggleConfirmRotate,
  showLastActionHighlight = false,
  onToggleShowLastActionHighlight
}) => {
  const confirmAction = confirmActionProp !== undefined ? confirmActionProp : confirmRotate
  const handleToggleConfirmAction = onToggleConfirmAction || onToggleConfirmRotate
  const [seVol, setSeVol] = useState(soundManager.getSeVolume())
  const [bgmVol, setBgmVol] = useState(soundManager.getBgmVolume())
  const [isMuted, setIsMuted] = useState(soundManager.getIsMuted())
  const [isBgmPlaying, setIsBgmPlaying] = useState(soundManager.getIsBgmPlaying())
  const [currentPreset, setCurrentPreset] = useState<SoundPreset>(soundManager.getPreset())

  // 折りたたみ（アコーディオン）状態（デフォルトで折りたたむ）
  const [isGameSettingsOpen, setIsGameSettingsOpen] = useState(false)
  const [isSoundSettingsOpen, setIsSoundSettingsOpen] = useState(false)

  // ドラッグスクロール用
  const contentRef = useRef<HTMLDivElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const dragInfo = useRef({ startY: 0, scrollTop: 0 })

  if (!isOpen) return null

  const handleClose = () => {
    soundManager.playClick()
    onClose()
  }

  const toggleGameSettings = () => {
    soundManager.playClick()
    setIsGameSettingsOpen(prev => !prev)
  }

  const toggleSoundSettings = () => {
    soundManager.playClick()
    setIsSoundSettingsOpen(prev => !prev)
  }

  const handlePresetSelect = (preset: SoundPreset) => {
    setCurrentPreset(preset)
    soundManager.setPreset(preset)
    soundManager.playPlaceCard() // 新テーマの配置音をサンプル再生
  }

  const handleSeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value)
    setSeVol(val)
    soundManager.setSeVolume(val)
  }

  const handleBgmChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value)
    setBgmVol(val)
    soundManager.setBgmVolume(val)
  }

  const handleToggleMute = () => {
    const nextMute = soundManager.toggleMute()
    setIsMuted(nextMute)
    setIsBgmPlaying(soundManager.getIsBgmPlaying())
  }

  const handleToggleBgm = () => {
    const playing = soundManager.toggleBgm()
    setIsBgmPlaying(playing)
  }

  const handleTestSe = () => {
    soundManager.playPlaceCard()
  }

  // ドラッグスクロールハンドラー
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement
    // スライダーやボタンクリック時はドラッグ移動を開始しない
    if (target.tagName === 'INPUT' || target.tagName === 'BUTTON' || target.closest('button') || target.closest('input')) {
      return
    }
    const container = contentRef.current
    if (!container) return

    setIsDragging(true)
    dragInfo.current = {
      startY: e.clientY,
      scrollTop: container.scrollTop
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return
    const container = contentRef.current
    if (!container) return

    const dy = e.clientY - dragInfo.current.startY
    container.scrollTop = dragInfo.current.scrollTop - dy
  }

  const handlePointerUp = () => {
    setIsDragging(false)
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        boxSizing: 'border-box'
      }}
      onClick={handleClose}
    >
      <div
        ref={contentRef}
        className="scrollable"
        data-scrollable="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchMove={e => e.stopPropagation()}
        style={{
          backgroundColor: '#1f2937',
          color: '#f9fafb',
          borderRadius: '16px',
          border: '1px solid #374151',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.3)',
          maxWidth: '440px',
          width: '100%',
          maxHeight: '85vh',
          overflowY: 'auto',
          padding: '0 20px 20px 20px',
          boxSizing: 'border-box',
          position: 'relative',
          cursor: isDragging ? 'grabbing' : 'grab',
          userSelect: isDragging ? 'none' : 'auto'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* 固定ヘッダー（スクロール時も最上部に固定され、閉じるボタンが隠れない） */}
        <div
          style={{
            position: 'sticky',
            top: 0,
            backgroundColor: '#1f2937',
            paddingTop: '20px',
            paddingBottom: '12px',
            marginBottom: '16px',
            borderBottom: '1px solid #374151',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            zIndex: 20
          }}
        >
          <h2 style={{ margin: 0, fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px', color: '#93c5fd' }}>
            <span>⚙️</span> 設定
          </h2>
          <button
            onClick={handleClose}
            style={{
              background: '#374151',
              border: '1px solid #4b5563',
              color: '#f3f4f6',
              fontSize: '18px',
              cursor: 'pointer',
              padding: '4px 10px',
              borderRadius: '6px',
              lineHeight: 1,
              fontWeight: 'bold',
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
            }}
            title="設定を閉じる"
          >
            ✕
          </button>
        </div>

        {/* コントロール群 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', fontSize: '14px' }}>

          {/* 🔊 サウンド設定 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3
              onClick={toggleSoundSettings}
              style={{
                margin: 0,
                fontSize: '13px',
                fontWeight: 'bold',
                color: '#60a5fa',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid #374151',
                paddingBottom: '6px',
                cursor: 'pointer',
                userSelect: 'none'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🔊</span> サウンド設定
              </div>
              <span style={{ fontSize: '11px', color: '#9ca3af', fontWeight: 'normal' }}>
                {isSoundSettingsOpen ? '▲ 折りたたむ' : '▼ 展開する'}
              </span>
            </h3>

            {isSoundSettingsOpen && (
              <>
                {/* ミュート切替 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111827', padding: '12px 14px', borderRadius: '10px' }}>
                  <div>
                    <div style={{ fontWeight: 'bold' }}>サウンドマスター</div>
                    <div style={{ fontSize: '11px', color: '#9ca3af' }}>すべての音声のON / OFF</div>
                  </div>
                  <button
                    onClick={handleToggleMute}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '20px',
                      border: 'none',
                      backgroundColor: isMuted ? '#ef4444' : '#10b981',
                      color: '#ffffff',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: isMuted ? '0 0 10px rgba(239, 68, 68, 0.4)' : '0 0 10px rgba(16, 185, 129, 0.4)'
                    }}
                  >
                    {isMuted ? '🔇 消音中' : '🔊 サウンドON'}
                  </button>
                </div>

                {/* サウンドテーマ (プリセット) 選択 */}
                <div style={{ backgroundColor: '#111827', padding: '14px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 'bold', color: '#f3f4f6' }}>🎵 サウンドテーマ</span>
                    <span style={{ fontSize: '11px', color: '#9ca3af' }}>効果音・BGMの音色を変更</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {SOUND_PRESETS.map(preset => {
                      const isSelected = currentPreset === preset.id
                      return (
                        <button
                          key={preset.id}
                          onClick={() => handlePresetSelect(preset.id)}
                          disabled={isMuted}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'flex-start',
                            padding: '10px 12px',
                            borderRadius: '8px',
                            border: isSelected ? '2px solid #3b82f6' : '1px solid #374151',
                            backgroundColor: isSelected ? '#1e3a8a' : '#1f2937',
                            color: isSelected ? '#ffffff' : '#d1d5db',
                            cursor: isMuted ? 'not-allowed' : 'pointer',
                            transition: 'all 0.15s ease',
                            textAlign: 'left',
                            position: 'relative'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold', fontSize: '13px' }}>
                            <span style={{ fontSize: '15px' }}>{preset.icon}</span>
                            <span>{preset.name}</span>
                          </div>
                          <div style={{ fontSize: '10px', color: isSelected ? '#bfdbfe' : '#9ca3af', marginTop: '4px', lineHeight: 1.2 }}>
                            {preset.description}
                          </div>
                          {isSelected && (
                            <span style={{
                              position: 'absolute',
                              top: '6px',
                              right: '8px',
                              fontSize: '10px',
                              backgroundColor: '#3b82f6',
                              color: '#fff',
                              borderRadius: '10px',
                              padding: '1px 6px',
                              fontWeight: 'bold'
                            }}>
                              選択中
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* SE音量 */}
                <div style={{ backgroundColor: '#111827', padding: '14px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 'bold' }}>効果音 (SE) 音量</span>
                    <span style={{ fontSize: '12px', color: '#60a5fa', fontWeight: 'bold' }}>{Math.round(seVol * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={seVol}
                    onChange={handleSeChange}
                    disabled={isMuted}
                    style={{ width: '100%', accentColor: '#2563eb', cursor: isMuted ? 'not-allowed' : 'pointer' }}
                  />
                  <div style={{ textAlign: 'right' }}>
                    <button
                      onClick={handleTestSe}
                      disabled={isMuted}
                      style={{
                        padding: '4px 12px',
                        fontSize: '11px',
                        backgroundColor: '#374151',
                        color: '#e5e7eb',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: isMuted ? 'not-allowed' : 'pointer'
                      }}
                    >
                      🔊 効果音テスト
                    </button>
                  </div>
                </div>

                {/* BGM音量 ＆ 再生トグル */}
                <div style={{ backgroundColor: '#111827', padding: '14px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 'bold' }}>BGM (背景音) 音量</span>
                    <span style={{ fontSize: '12px', color: '#60a5fa', fontWeight: 'bold' }}>{Math.round(bgmVol * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={bgmVol}
                    onChange={handleBgmChange}
                    disabled={isMuted}
                    style={{ width: '100%', accentColor: '#2563eb', cursor: isMuted ? 'not-allowed' : 'pointer' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                    <span style={{ fontSize: '11px', color: '#9ca3af' }}>テーマに連動した背景BGM</span>
                    <button
                      onClick={handleToggleBgm}
                      disabled={isMuted}
                      style={{
                        padding: '5px 12px',
                        fontSize: '11px',
                        backgroundColor: isBgmPlaying ? '#d97706' : '#2563eb',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: isMuted ? 'not-allowed' : 'pointer',
                        fontWeight: 'bold'
                      }}
                    >
                      {isBgmPlaying ? '⏸ BGM 停止' : '▶ BGM 再生'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* 🎮 ゲーム設定 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3
              onClick={toggleGameSettings}
              style={{
                margin: 0,
                fontSize: '13px',
                fontWeight: 'bold',
                color: '#60a5fa',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid #374151',
                paddingBottom: '6px',
                cursor: 'pointer',
                userSelect: 'none'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🎮</span> ゲーム設定
              </div>
              <span style={{ fontSize: '11px', color: '#9ca3af', fontWeight: 'normal' }}>
                {isGameSettingsOpen ? '▲ 折りたたむ' : '▼ 展開する'}
              </span>
            </h3>

            {isGameSettingsOpen && (
              <>
                {/* 石のテキスト表示設定 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111827', padding: '12px 14px', borderRadius: '10px' }}>
                  <div>
                    <div style={{ fontWeight: 'bold', color: '#f3f4f6' }}>石にテキストを表示</div>
                    <div style={{ fontSize: '11px', color: '#9ca3af' }}>石の中に「Ｒ」「Ｙ」「Ｂ」を表示します</div>
                  </div>
                  <button
                    onClick={() => {
                      soundManager.playClick()
                      onToggleShowStoneText?.(!showStoneText)
                    }}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '20px',
                      border: 'none',
                      backgroundColor: showStoneText ? '#10b981' : '#4b5563',
                      color: '#ffffff',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: showStoneText ? '0 0 10px rgba(16, 185, 129, 0.4)' : 'none'
                    }}
                  >
                    {showStoneText ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* カード設置・回転時の確認表示設定 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111827', padding: '12px 14px', borderRadius: '10px' }}>
                  <div>
                    <div style={{ fontWeight: 'bold', color: '#f3f4f6' }}>カード設置・回転時の確認表示</div>
                    <div style={{ fontSize: '11px', color: '#9ca3af' }}>
                      {confirmAction ? '選択後にボタンで設置・回転を確定します' : 'マスやカードのタップ時に即座に設置・回転を行います'}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      soundManager.playClick()
                      handleToggleConfirmAction?.(!confirmAction)
                    }}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '20px',
                      border: 'none',
                      backgroundColor: confirmAction ? '#10b981' : '#4b5563',
                      color: '#ffffff',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: confirmAction ? '0 0 10px rgba(16, 185, 129, 0.4)' : 'none'
                    }}
                  >
                    {confirmAction ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* 直前カードのハイライト設定 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111827', padding: '12px 14px', borderRadius: '10px' }}>
                  <div>
                    <div style={{ fontWeight: 'bold', color: '#f3f4f6' }}>直前カードのハイライト</div>
                    <div style={{ fontSize: '11px', color: '#9ca3af' }}>直前に設置・回転されたカードを色強調します</div>
                  </div>
                  <button
                    onClick={() => {
                      soundManager.playClick()
                      onToggleShowLastActionHighlight?.(!showLastActionHighlight)
                    }}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '20px',
                      border: 'none',
                      backgroundColor: showLastActionHighlight ? '#10b981' : '#4b5563',
                      color: '#ffffff',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: showLastActionHighlight ? '0 0 10px rgba(16, 185, 129, 0.4)' : 'none'
                    }}
                  >
                    {showLastActionHighlight ? 'ON' : 'OFF'}
                  </button>
                </div>
              </>
            )}
          </div>



        </div>

        {/* フッター */}
        <div style={{ marginTop: '20px', textAlign: 'center' }}>
          <button
            onClick={handleClose}
            style={{
              padding: '8px 28px',
              backgroundColor: '#374151',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 'bold',
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  )
}

