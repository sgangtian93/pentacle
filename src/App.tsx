import React, { useState, useMemo, useRef, useEffect } from 'react'
import { BoardView } from './components/BoardView'
import { NextCardsView } from './components/NextCardsView'
import { HelpModal } from './components/HelpModal'
import { SettingsModal } from './components/SettingsModal'
import { TurnBanner } from './components/TurnBanner'
import { Confetti } from './components/Confetti'
import { CardFlyAnimation } from './components/CardFlyAnimation'
import { soundManager } from './utils/audio'
import {
  setupInitialGame,
  placeCard,
  checkWinAfterUpdate,
  getUpdatedCellsForCard,
  getValidPlacementCells,
  drawRandomCardData,
  WIDTH,
  HEIGHT,
  WIN_LENGTH,
  Card,
  CardData,
  Color
} from './game'

const _initialGame = setupInitialGame()
const _initialGameState = (({ generateId: _, ...rest }) => rest)(_initialGame)
const _initialGenerateId = _initialGame.generateId

// history に保存するゲーム状態のスナップショット型
type GameSnapshot = Omit<ReturnType<typeof setupInitialGame>, 'generateId'>

export default function App() {
  // ゲーム全体の状態
  const [game, setGame] = useState(() => _initialGameState)

  // モーダル表示状態・音声状態
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isMuted, setIsMuted] = useState(soundManager.getIsMuted())
  const [isBgmPlaying, setIsBgmPlaying] = useState(soundManager.getIsBgmPlaying())

  // 石のテキスト（Ｒ・Ｇ・Ｂ）表示フラグ（デフォルト: false）
  const [showStoneText, setShowStoneText] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('pentacle_show_stone_text')
      return saved === 'true'
    } catch (_) {
      return false
    }
  })

  const handleToggleShowStoneText = (val: boolean) => {
    setShowStoneText(val)
    try {
      localStorage.setItem('pentacle_show_stone_text', String(val))
    } catch (_) {}
  }

  // 回転選択時の確認表示フラグ（デフォルト: true）
  const [confirmRotate, setConfirmRotate] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('pentacle_confirm_rotate')
      return saved === null ? true : saved === 'true'
    } catch (_) {
      return true
    }
  })

  const handleToggleConfirmRotate = (val: boolean) => {
    setConfirmRotate(val)
    try {
      localStorage.setItem('pentacle_confirm_rotate', String(val))
    } catch (_) {}
  }

  // カード配置アニメーション状態（初期配置 ＆ 毎ターンの配置演出共通）
  const [activeFly, setActiveFly] = useState<{
    cardData: CardData
    targetX: number
    targetY: number
    isInitial?: boolean
  } | null>(() => ({
    cardData: _initialGame.nextCards[0],
    targetX: _initialGame.initialCard.x,
    targetY: _initialGame.initialCard.y,
    isInitial: true
  }))

  // 初期配置用カードの参照
  const initialCardRef = useRef<Card>(_initialGame.initialCard)

  // iOSでページ全体がドラッグスクロールされないようにtouchmoveをグローバルに無効化（モーダル内は除外）
  useEffect(() => {
    const preventScroll = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null
      if (target && target.closest('.scrollable, [data-scrollable="true"]')) {
        return // モーダル内部などのスクロール可能要素内のタッチはスクロールを許可
      }
      e.preventDefault()
    }
    const handleFirstUserInteraction = () => {
      soundManager.ensureBgmStarted()
      setIsBgmPlaying(soundManager.getIsBgmPlaying())
    }

    document.addEventListener('touchmove', preventScroll, { passive: false })
    window.addEventListener('click', handleFirstUserInteraction, { once: true })
    window.addEventListener('touchstart', handleFirstUserInteraction, { once: true })
    window.addEventListener('pointerdown', handleFirstUserInteraction, { once: true })

    return () => {
      document.removeEventListener('touchmove', preventScroll)
      window.removeEventListener('click', handleFirstUserInteraction)
      window.removeEventListener('touchstart', handleFirstUserInteraction)
      window.removeEventListener('pointerdown', handleFirstUserInteraction)
    }
  }, [])

  // generateId は useRef で管理
  const generateIdRef = useRef<() => string>(_initialGenerateId)

  // ゲームの履歴スタック（「一手戻す」機能用）
  const [history, setHistory] = useState<GameSnapshot[]>([])

  // ターン終了まで隠しておく次のネクストカード
  const [pendingNextCard, setPendingNextCard] = useState<CardData | null>(null)

  // 回転フェーズで選択中のカードID
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  // 回転アニメーション実行中のカードID
  const [animatingRotateCardId, setAnimatingRotateCardId] = useState<string | null>(null)

  // 履歴保存処理
  const saveHistory = () => {
    setHistory(prev => [...prev, JSON.parse(JSON.stringify(game))])
  }

  // 「一手戻す」処理
  const handleUndo = () => {
    if (history.length === 0) return
    soundManager.playUndo()
    const previousGame = history[history.length - 1]
    setHistory(prev => prev.slice(0, -1))
    setGame(previousGame)
    setSelectedCardId(null)
    setPendingNextCard(null) // 一手戻す時はネクスト補充もキャンセル
  }

  // ゲーム状態の分割
  const { board, nextCards, placedCards, gameState } = game

  // 配置可能マスを計算
  const validPlacements = useMemo(() => {
    if (gameState.phase !== 'place') return []
    return getValidPlacementCells(board)
  }, [board, gameState.phase])

  // ユーザーが配置可能マスをタップした時の処理（アニメーションを起動）
  const handlePlaceCard = (x: number, y: number) => {
    if (gameState.phase !== 'place') return
    if (activeFly !== null) return // アニメーション進行中の重複タップを防止

    const currentCardData = nextCards[0]
    if (!currentCardData) return

    // アニメーションを起動
    setActiveFly({
      cardData: currentCardData,
      targetX: x,
      targetY: y,
      isInitial: false
    })
  }

  // アニメーションカードが盤面ターゲットに到着した時の着弾処理
  const handleFlyImpact = () => {
    if (!activeFly) return

    // ① 初期中央配置の場合
    if (activeFly.isInitial) {
      const cardToPlace = initialCardRef.current
      if (!cardToPlace) return

      const newBoard = board.map(row => row.map(cell => ({ ...cell })))
      const res = placeCard(newBoard, cardToPlace)

      if (res.ok) {
        const newPlacedCards = [cardToPlace]
        const drawnCard = drawRandomCardData(generateIdRef.current)
        setPendingNextCard(drawnCard) // 初期回転フェーズ終了まで隠す

        setGame({
          ...game,
          board: newBoard,
          placedCards: newPlacedCards,
          nextCards: nextCards.slice(1) // 先頭(NEXT1=initialCard)を消費するだけ
        })
      }
      return
    }

    // ② 通常の手番での配置の場合
    saveHistory()

    const cardToPlace: Card = {
      ...activeFly.cardData,
      x: activeFly.targetX,
      y: activeFly.targetY,
      isRotated: false
    }

    const newBoard = board.map(row => row.map(cell => ({ ...cell })))
    const res = placeCard(newBoard, cardToPlace)

    if (res.ok) {
      const newPlacedCards = [...placedCards, cardToPlace]

      // 勝敗判定
      const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(cardToPlace))

      if (win.win) {
        soundManager.playWinFanfare()
        setGame({
          ...game,
          board: newBoard,
          placedCards: newPlacedCards,
          gameState: {
            ...gameState,
            phase: 'gameover',
            winner: gameState.currentPlayer,
            winningColor: win.color || null
          }
        })
      } else {
        // 配置後は回転フェーズへ移行。次のネクストはターン終了まで隠す
        const drawnCard = drawRandomCardData(generateIdRef.current)
        setPendingNextCard(drawnCard)

        setGame({
          ...game,
          board: newBoard,
          placedCards: newPlacedCards,
          nextCards: nextCards.slice(1), // 先頭を消費するだけ（補充はターン終了時）
          gameState: {
            ...gameState,
            phase: 'rotate'
          }
        })
      }
    }
  }

  // ターン終了処理（回転スキップ時などの交代）
  const handleEndTurn = (updatedBoard = board, updatedPlaced = placedCards) => {
    // ターン終了時に隠していた次のネクストカードを補充する
    const newNextCards = pendingNextCard
      ? [...game.nextCards, pendingNextCard]
      : game.nextCards
    setPendingNextCard(null)

    setGame({
      ...game,
      board: updatedBoard,
      placedCards: updatedPlaced,
      nextCards: newNextCards,
      gameState: {
        currentPlayer: gameState.currentPlayer === 1 ? 2 : 1,
        phase: 'place',
        winner: null,
        winningColor: null
      }
    })
  }

  // カード選択（回転フェーズ）
  const handleSelectCard = (cardId: string | null) => {
    if (gameState.phase !== 'rotate') return

    if (!confirmRotate) {
      // 回転確認がオフの場合：カードタップ時に即座に回転アニメーション→回転確定してターン終了
      if (cardId) {
        if (animatingRotateCardId) return
        const card = placedCards.find(c => c.id === cardId)
        if (!card) return

        const cardToRotate = cardId
        setSelectedCardId(cardToRotate)
        setAnimatingRotateCardId(cardToRotate)
        soundManager.playRotateCard()

        setTimeout(() => {
          handleRotateCard(cardToRotate)
          setAnimatingRotateCardId(null)
          setSelectedCardId(null)
        }, 450)
      } else {
        setSelectedCardId(null)
      }
    } else {
      // 回転確認がオンの場合：従来通り選択状態にして確定ボタンを待つ
      if (cardId) {
        soundManager.playSelect()
      }
      setSelectedCardId(cardId)
    }
  }

  // 選択中のカードを回転してターン終了
  const handleConfirmRotate = () => {
    if (animatingRotateCardId) return

    if (selectedCardId) {
      if (gameState.phase !== 'rotate') return
      const card = placedCards.find(c => c.id === selectedCardId)
      if (!card) return

      const cardToRotate = selectedCardId
      setAnimatingRotateCardId(cardToRotate)
      soundManager.playRotateCard()

      setTimeout(() => {
        handleRotateCard(cardToRotate)
        setAnimatingRotateCardId(null)
        setSelectedCardId(null)
      }, 450)
    } else {
      soundManager.playClick()
      if (gameState.isInitialRotation) {
        handleSkipInitialRotation()
      } else {
        handleEndTurn()
      }
    }
  }

  const handleRotateCard = (cardId: string) => {
    if (gameState.phase !== 'rotate') return

    const card = placedCards.find(c => c.id === cardId)
    if (!card) return

    saveHistory()

    const newBoard = board.map(row => row.map(cell => ({ ...cell })))
    const updatedCard: Card = {
      ...card,
      topColor: card.bottomColor,
      bottomColor: card.topColor,
      isRotated: !card.isRotated
    }
    const top = newBoard[updatedCard.y][updatedCard.x]
    const bottom = newBoard[updatedCard.y + 1][updatedCard.x]
    if (top && bottom) {
      newBoard[updatedCard.y][updatedCard.x] = { ...top, stone: { color: updatedCard.topColor, cardId: updatedCard.id } }
      newBoard[updatedCard.y + 1][updatedCard.x] = { ...bottom, stone: { color: updatedCard.bottomColor, cardId: updatedCard.id } }
    }
    const newPlacedCards = placedCards.map(c => c.id === cardId ? updatedCard : c)

    const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(updatedCard))

    if (win.win) {
      soundManager.playWinFanfare()
      setGame({
        ...game,
        board: newBoard,
        placedCards: newPlacedCards,
        gameState: {
          ...gameState,
          phase: 'gameover',
          winner: gameState.currentPlayer,
          winningColor: win.color || null
        }
      })
    } else if (gameState.isInitialRotation) {
      // 初期回転完了 → プレイヤー2の配置フェーズへ。ここでネクスト補充
      const newNextCards = pendingNextCard
        ? [...game.nextCards, pendingNextCard]
        : game.nextCards
      setPendingNextCard(null)

      setGame({
        ...game,
        board: newBoard,
        placedCards: newPlacedCards,
        nextCards: newNextCards,
        gameState: {
          currentPlayer: 2,
          phase: 'place',
          winner: null,
          winningColor: null,
          isInitialRotation: false
        }
      })
    } else {
      handleEndTurn(newBoard, newPlacedCards)
    }
  }

  // 初期回転フェーズをスキップ
  const handleSkipInitialRotation = () => {
    saveHistory()
    // スキップ時もネクスト補充を行う
    const newNextCards = pendingNextCard
      ? [...game.nextCards, pendingNextCard]
      : game.nextCards
    setPendingNextCard(null)

    setGame({
      ...game,
      nextCards: newNextCards,
      gameState: {
        currentPlayer: 2,
        phase: 'place',
        winner: null,
        winningColor: null,
        isInitialRotation: false
      }
    })
  }

  // リスタート
  const handleReset = () => {
    soundManager.playReset()
    const fresh = setupInitialGame()
    const { generateId: freshGenId, initialCard: freshInitialCard, ...freshGameState } = fresh
    generateIdRef.current = freshGenId
    initialCardRef.current = freshInitialCard
    setGame({ initialCard: freshInitialCard, ...freshGameState })
    setHistory([])
    setPendingNextCard(null)
    setActiveFly({
      cardData: fresh.nextCards[0],
      targetX: freshInitialCard.x,
      targetY: freshInitialCard.y,
      isInitial: true
    })
  }

  // ミュート切り替え
  const handleToggleMute = () => {
    const muted = soundManager.toggleMute()
    setIsMuted(muted)
    setIsBgmPlaying(soundManager.getIsBgmPlaying())
  }

  // BGM トグル
  const handleToggleBgm = () => {
    soundManager.initContext()
    const playing = soundManager.toggleBgm()
    setIsBgmPlaying(playing)
  }

  // 色名の日本語ラベル
  const colorLabels: Record<Color, string> = {
    red: '赤',
    blue: '青',
    yellow: '黄'
  }

  return (
    <div className="app-container">
      {/* ネクスト1から盤面ターゲットセルへの移動アニメーション */}
      {activeFly && (
        <CardFlyAnimation
          key={`${activeFly.targetX}-${activeFly.targetY}-${activeFly.cardData.id}`}
          cardData={activeFly.cardData}
          targetX={activeFly.targetX}
          targetY={activeFly.targetY}
          onImpact={handleFlyImpact}
          onComplete={() => setActiveFly(null)}
          showStoneText={showStoneText}
        />
      )}

      {/* 勝利時の紙吹雪演出 */}
      {gameState.phase === 'gameover' && <Confetti />}

      {/* ターン交代時の通知バナー */}
      <TurnBanner currentPlayer={gameState.currentPlayer} phase={gameState.phase} />

      {/* ヘルプ & 設定 モーダル */}
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        showStoneText={showStoneText}
        onToggleShowStoneText={handleToggleShowStoneText}
        confirmRotate={confirmRotate}
        onToggleConfirmRotate={handleToggleConfirmRotate}
      />

      {/* ヘッダー */}
      <header className="game-header" style={{ marginBottom: '16px', borderBottom: '1px solid #374151', paddingBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: '0 0 4px 0', fontSize: '22px', color: '#f3f4f6', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>⭐</span> PENTACLE III — ブラウザ対戦
          </h1>
          <p style={{ margin: 0, fontSize: '12px', color: '#9ca3af' }}>
            {WIDTH} × {HEIGHT} 盤面 | 2人ローカル対戦モード
          </p>
        </div>

        {/* コントロールボタン群 */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            onClick={handleToggleBgm}
            disabled={isMuted}
            style={{
              padding: '6px 12px',
              fontSize: '12px',
              backgroundColor: isBgmPlaying ? '#d97706' : '#374151',
              color: '#ffffff',
              border: '1px solid #4b5563',
              borderRadius: '8px',
              cursor: isMuted ? 'not-allowed' : 'pointer',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
            title={isBgmPlaying ? 'BGMを停止' : 'BGMを再生'}
          >
            <span>{isBgmPlaying ? '⏸' : '🎵'}</span>
            <span>{isBgmPlaying ? 'BGM 演奏中' : 'BGM 再生'}</span>
          </button>

          <button
            onClick={handleToggleMute}
            style={{
              padding: '6px 12px',
              fontSize: '12px',
              backgroundColor: isMuted ? '#ef4444' : '#374151',
              color: '#ffffff',
              border: '1px solid #4b5563',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
            title={isMuted ? '音声を有効化' : '消音'}
          >
            <span>{isMuted ? '🔇' : '🔊'}</span>
            <span>{isMuted ? '消音中' : 'SE ON'}</span>
          </button>

          <button
            onClick={() => { soundManager.playClick(); setIsHelpOpen(true) }}
            style={{
              padding: '6px 12px',
              fontSize: '12px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <span>❓</span>
            <span>ルール</span>
          </button>

          <button
            onClick={() => { soundManager.playClick(); setIsSettingsOpen(true) }}
            style={{
              padding: '6px 12px',
              fontSize: '12px',
              backgroundColor: '#374151',
              color: '#ffffff',
              border: '1px solid #4b5563',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <span>⚙️</span>
            <span>設定</span>
          </button>
        </div>
      </header>

      <div className="game-layout">
        {/* 盤面描画（メインコンテンツ） */}
        <div className="main-content">
          <BoardView
            board={board}
            phase={gameState.phase}
            validPlacements={validPlacements}
            placedCards={placedCards}
            selectedCardId={selectedCardId}
            animatingRotateCardId={animatingRotateCardId}
            onCellClick={handlePlaceCard}
            onSelectCard={handleSelectCard}
            showStoneText={showStoneText}
          />
        </div>

        {/* 操作・状態（サイドバー） */}
        <div className="sidebar-content">
          {/* スマホ用上部グループ（ネクストカード表示 + スマホ用ルール・設定ボタン） */}
          <div className="mobile-top-group">
            <NextCardsView
              nextCards={nextCards}
              currentPlayer={gameState.currentPlayer}
              phase={gameState.phase}
              isInitialRotation={!!gameState.isInitialRotation}
              showStoneText={showStoneText}
            />

            {/* スマホ時のみ右上表示される設定・ヘルプボタン（上が設定、下がルール） */}
            <div className="mobile-header-buttons">
              <button
                onClick={() => { soundManager.playClick(); setIsSettingsOpen(true) }}
                className="mobile-header-btn mobile-header-btn-settings"
                title="設定メニューを開く"
              >
                <span>⚙️</span>
                <span>設定</span>
              </button>
              <button
                onClick={() => { soundManager.playClick(); setIsHelpOpen(true) }}
                className="mobile-header-btn mobile-header-btn-help"
                title="ルール説明を表示"
              >
                <span>❓</span>
                <span>ルール</span>
              </button>
            </div>
          </div>

          {/* スマホ用下部グループ（手番・フェーズ表示 ＋ リスタート・一手戻すボタン） */}
          <div className="mobile-bottom-group">
            {/* 勝敗表示 */}
            {gameState.phase === 'gameover' && (
              <div
                className="glass-panel"
                style={{
                  backgroundColor: 'rgba(20, 83, 45, 0.95)',
                  border: '2px solid #22c55e',
                  borderRadius: '12px',
                  padding: '14px',
                  textAlign: 'center',
                  color: '#ffffff',
                  pointerEvents: 'auto',
                  boxShadow: '0 0 20px rgba(34,197,94,0.4)'
                }}
              >
                <h2 style={{ margin: '0 0 6px 0', color: '#4ade80', fontSize: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                  🎉 プレイヤー{gameState.winner === 1 ? '１' : '２'} の勝利！
                </h2>
                <p style={{ margin: '0 0 12px 0', color: '#dcfce7', fontSize: '13px' }}>
                  【{colorLabels[gameState.winningColor || 'red']}】の色で{WIN_LENGTH}連が成立しました！
                </p>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                  <button
                    onClick={handleUndo}
                    disabled={history.length === 0}
                    style={{
                      padding: '8px 14px',
                      backgroundColor: history.length === 0 ? '#374151' : '#1e3a8a',
                      color: history.length === 0 ? '#9ca3af' : '#93c5fd',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      cursor: history.length === 0 ? 'not-allowed' : 'pointer'
                    }}
                  >
                    ↺ 一手戻す
                  </button>
                  <button
                    onClick={handleReset}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      cursor: 'pointer',
                      boxShadow: '0 2px 8px rgba(22,163,74,0.4)'
                    }}
                  >
                    もう一度遊ぶ（リスタート）
                  </button>
                </div>
              </div>
            )}

            {/* 手番・フェーズ表示 */}
            {gameState.phase !== 'gameover' && (
              <div
                className="mobile-turn-panel glass-panel"
                style={{
                  backgroundColor: gameState.currentPlayer === 1 ? 'rgba(30, 58, 138, 0.95)' : 'rgba(120, 53, 15, 0.95)',
                  border: `2px solid ${gameState.currentPlayer === 1 ? '#3b82f6' : '#f59e0b'}`,
                  borderRadius: '12px',
                  padding: '10px 14px'
                }}
              >
                {/* プレイヤー表示 ＋ フェーズ ＋ アクションボタン群 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'nowrap' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 1, minWidth: 0, flexWrap: 'nowrap' }}>
                    <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#ffffff', whiteSpace: 'nowrap' }}>
                      プレイヤー{gameState.currentPlayer === 1 ? '１' : '２'}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: 'bold', color: gameState.phase === 'place' ? '#60a5fa' : '#fbbf24', whiteSpace: 'nowrap' }}>
                      {gameState.isInitialRotation
                        ? '【初期回転】'
                        : gameState.phase === 'place'
                        ? '【配置】'
                        : '【回転】'}
                    </span>
                  </div>

                  {/* 一手戻す ＆ リスタートボタン */}
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                    <button
                      onClick={handleUndo}
                      disabled={history.length === 0}
                      style={{
                        padding: '4px 8px',
                        fontSize: '11px',
                        backgroundColor: history.length === 0 ? '#374151' : '#1e3a8a',
                        color: history.length === 0 ? '#6b7280' : '#93c5fd',
                        border: `1px solid ${history.length === 0 ? '#4b5563' : '#2563eb'}`,
                        borderRadius: '6px',
                        cursor: history.length === 0 ? 'not-allowed' : 'pointer',
                        fontWeight: 'bold'
                      }}
                      title="1手前の状態に戻します"
                    >
                      ↺ 戻す
                    </button>

                    <button
                      onClick={handleReset}
                      style={{
                        padding: '4px 8px',
                        fontSize: '11px',
                        backgroundColor: '#7f1d1d',
                        color: '#fca5a5',
                        border: '1px solid #991b1b',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold'
                      }}
                      title="最初からやり直します"
                    >
                      リセット
                    </button>
                  </div>
                </div>

                {/* 説明文 */}
                <div style={{ marginTop: '6px', fontSize: '11px', color: '#d1d5db', lineHeight: '1.3' }}>
                  {gameState.isInitialRotation ? (
                    <span>初期カードを回転するか、スキップして進んでください。</span>
                  ) : gameState.phase === 'place' ? (
                    <span>配置可能マス（青破線）をタップしてカードを置きます。</span>
                  ) : (
                    <span>
                      {confirmRotate
                        ? '盤面のカードをタップして回転するか、そのまま終了してください。'
                        : '盤面のカードをタップすると回転してターン終了します。'}
                    </span>
                  )}
                </div>

                {/* 回転フェーズのボタン */}
                {gameState.phase === 'rotate' && (
                  <div style={{ marginTop: '8px', textAlign: 'right' }}>
                    <button
                      onClick={handleConfirmRotate}
                      disabled={!!animatingRotateCardId}
                      style={{
                        padding: '6px 12px',
                        fontSize: '12px',
                        backgroundColor: selectedCardId ? '#16a34a' : '#d97706',
                        color: '#ffffff',
                        border: selectedCardId ? '2px solid #4ade80' : 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        cursor: animatingRotateCardId ? 'wait' : 'pointer',
                        opacity: animatingRotateCardId ? 0.7 : 1,
                        boxShadow: selectedCardId
                          ? '0 0 10px rgba(74,222,128,0.6)'
                          : '0 2px 4px rgba(0,0,0,0.2)'
                      }}
                    >
                      {animatingRotateCardId ? '回転中...' : selectedCardId ? '回転してターン終了 ➔' : '回転せずにターン終了 ➔'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
