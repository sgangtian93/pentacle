import React, { useState, useEffect, useRef } from 'react'
import { soundManager } from '../utils/audio'

export type GameMode = 'local' | 'cpu'
export type CpuDifficulty = 'level1' | 'level2' | 'level3' | 'level4' | 'level5' | 'level6'
export type TurnOrder = 'first' | 'second' | 'random'

type Props = {
  onStart: (mode: GameMode, difficulty?: CpuDifficulty, turnOrder?: TurnOrder) => void
}

type Step = 'mode' | 'difficulty'

export const TitleScreen: React.FC<Props> = ({ onStart }) => {
  const [step, setStep] = useState<Step>('mode')
  const [hoveredBtn, setHoveredBtn] = useState<string | null>(null)
  const [turnOrder, setTurnOrder] = useState<TurnOrder>('random')

  // ドラッグスクロール管理
  const diffListRef = useRef<HTMLDivElement>(null)
  const isDraggingRef = useRef(false)
  const dragInfoRef = useRef({ startY: 0, scrollTop: 0, isMoved: false })

  // タイトル画面表示時にBGMを開始
  useEffect(() => {
    soundManager.ensureBgmStarted()
  }, [])

  const handleSelectMode = (mode: GameMode) => {
    soundManager.playClick()
    if (mode === 'local') {
      onStart('local')
    } else {
      setStep('difficulty')
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = diffListRef.current
    if (!container) return
    isDraggingRef.current = true
    dragInfoRef.current = {
      startY: e.clientY,
      scrollTop: container.scrollTop,
      isMoved: false
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return
    const container = diffListRef.current
    if (!container) return

    const dy = e.clientY - dragInfoRef.current.startY
    if (Math.abs(dy) > 5) {
      dragInfoRef.current.isMoved = true
    }
    container.scrollTop = dragInfoRef.current.scrollTop - dy
  }

  const handlePointerUp = () => {
    isDraggingRef.current = false
  }

  const handleSelectDifficulty = (difficulty: CpuDifficulty) => {
    // ドラッグ移動中の誤タップを防止
    if (dragInfoRef.current.isMoved) {
      dragInfoRef.current.isMoved = false
      return
    }
    soundManager.playClick()
    onStart('cpu', difficulty, turnOrder)
  }

  const handleSelectTurnOrder = (order: TurnOrder) => {
    soundManager.playSelect()
    setTurnOrder(order)
  }

  const handleBack = () => {
    soundManager.playClick()
    setStep('mode')
  }

  const difficultyConfig = [
    {
      id: 'level1' as CpuDifficulty,
      label: 'レベル１',
      sublabel: 'Easy',
      emoji: '🟢',
      color: '#16a34a',
      glow: 'rgba(22,163,74,0.5)',
      border: '#4ade80'
    },
    {
      id: 'level2' as CpuDifficulty,
      label: 'レベル２',
      sublabel: 'Casual',
      emoji: '🔵',
      color: '#0284c7',
      glow: 'rgba(2,132,199,0.5)',
      border: '#38bdf8'
    },
    {
      id: 'level3' as CpuDifficulty,
      label: 'レベル３',
      sublabel: 'Normal',
      emoji: '🟡',
      color: '#d97706',
      glow: 'rgba(217,119,6,0.5)',
      border: '#fbbf24'
    },
    {
      id: 'level4' as CpuDifficulty,
      label: 'レベル４',
      sublabel: 'Hard',
      emoji: '🔴',
      color: '#dc2626',
      glow: 'rgba(220,38,38,0.5)',
      border: '#f87171'
    },
    {
      id: 'level5' as CpuDifficulty,
      label: 'レベル５',
      sublabel: 'Master',
      emoji: '🟣',
      color: '#9333ea',
      glow: 'rgba(147,51,234,0.5)',
      border: '#c084fc'
    },
    {
      id: 'level6' as CpuDifficulty,
      label: 'レベル６',
      sublabel: 'God',
      emoji: '👑',
      color: '#e11d48',
      glow: 'rgba(225,29,72,0.5)',
      border: '#fb7185'
    }
  ]

  return (
    <div className="title-screen">
      {/* 星パーティクル背景 */}
      <div className="title-stars" aria-hidden="true">
        {Array.from({ length: 60 }).map((_, i) => (
          <div
            key={i}
            className="title-star"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 4}s`,
              animationDuration: `${2 + Math.random() * 3}s`,
              width: `${1 + Math.random() * 2.5}px`,
              height: `${1 + Math.random() * 2.5}px`,
            }}
          />
        ))}
      </div>

      {/* メインカード */}
      <div className="title-card">
        {/* ロゴ */}
        <div className="title-logo-area">
          <div className="title-pentacle-icon">⭐</div>
          <h1 className="title-game-name">PENTACLE III</h1>
          <p className="title-catchcopy">5連を作れ — 知略の盤上対決</p>
        </div>

        {/* ステップ：モード選択 */}
        {step === 'mode' && (
          <div className="title-section">
            <p className="title-section-label">▼ モードを選択</p>
            <div className="title-mode-buttons">
              <button
                className={`title-mode-btn title-mode-btn--local${hoveredBtn === 'local' ? ' hovered' : ''}`}
                onClick={() => handleSelectMode('local')}
                onMouseEnter={() => setHoveredBtn('local')}
                onMouseLeave={() => setHoveredBtn(null)}
                id="btn-mode-local"
              >
                <span className="title-mode-btn__icon">👥</span>
                <span className="title-mode-btn__text">
                  <span className="title-mode-btn__main">2人対戦</span>
                  <span className="title-mode-btn__sub">Local 2 Players</span>
                </span>
              </button>

              <button
                className={`title-mode-btn title-mode-btn--cpu${hoveredBtn === 'cpu' ? ' hovered' : ''}`}
                onClick={() => handleSelectMode('cpu')}
                onMouseEnter={() => setHoveredBtn('cpu')}
                onMouseLeave={() => setHoveredBtn(null)}
                id="btn-mode-cpu"
              >
                <span className="title-mode-btn__icon">🤖</span>
                <span className="title-mode-btn__text">
                  <span className="title-mode-btn__main">CPU対戦</span>
                  <span className="title-mode-btn__sub">vs Computer</span>
                </span>
              </button>
            </div>
          </div>
        )}

        {/* ステップ：難易度選択 */}
        {step === 'difficulty' && (
          <div className="title-section">
            {/* 手番選択 */}
            <div className="title-turn-section">
              <p className="title-section-label">▼ あなたの手番を選択</p>
              <div className="title-turn-group">
                <button
                  type="button"
                  className={`title-turn-btn${turnOrder === 'first' ? ' active' : ''}`}
                  onClick={() => handleSelectTurnOrder('first')}
                  id="btn-turn-first"
                >
                  <span className="title-turn-icon">⚔️</span>
                  <span className="title-turn-label">先攻 (あなた)</span>
                </button>
                <button
                  type="button"
                  className={`title-turn-btn${turnOrder === 'random' ? ' active' : ''}`}
                  onClick={() => handleSelectTurnOrder('random')}
                  id="btn-turn-random"
                >
                  <span className="title-turn-icon">🎲</span>
                  <span className="title-turn-label">ランダム</span>
                </button>
                <button
                  type="button"
                  className={`title-turn-btn${turnOrder === 'second' ? ' active' : ''}`}
                  onClick={() => handleSelectTurnOrder('second')}
                  id="btn-turn-second"
                >
                  <span className="title-turn-icon">🛡️</span>
                  <span className="title-turn-label">後攻 (CPU先手)</span>
                </button>
              </div>
            </div>

            <div className="title-diff-header">
              <span className="title-section-label" style={{ margin: 0 }}>▼ 難易度を選択</span>
              <span className="title-scroll-hint">↕ 上下にスクロール</span>
            </div>
            <div className="title-difficulty-wrapper">
              <div
                ref={diffListRef}
                className="title-difficulty-buttons"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                {difficultyConfig.map(d => (
                  <button
                    key={d.id}
                    className={`title-diff-btn${hoveredBtn === d.id ? ' hovered' : ''}`}
                    style={{
                      '--diff-color': d.color,
                      '--diff-glow': d.glow,
                      '--diff-border': d.border,
                    } as React.CSSProperties}
                    onClick={() => handleSelectDifficulty(d.id)}
                    onMouseEnter={() => setHoveredBtn(d.id)}
                    onMouseLeave={() => setHoveredBtn(null)}
                    id={`btn-difficulty-${d.id}`}
                  >
                    <span className="title-diff-btn__emoji">{d.emoji}</span>
                    <span className="title-diff-btn__labels">
                      <span className="title-diff-btn__main">{d.label} <span className="title-diff-btn__en">({d.sublabel})</span></span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <button
              className="title-back-btn"
              onClick={handleBack}
              id="btn-difficulty-back"
            >
              ← 戻る
            </button>
          </div>
        )}

        {/* フッター */}
        <p className="title-footer">11×14 盤面 ｜ 9種カード ｜ 5連勝利</p>
      </div>
    </div>
  )
}
