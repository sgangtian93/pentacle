import React, { useState, useMemo, useRef, useEffect } from 'react'
import { BoardView } from './components/BoardView'
import { NextCardsView } from './components/NextCardsView'
import {
  setupInitialGame,
  placeCard,
  checkWinAfterUpdate,
  getUpdatedCellsForCard,
  getValidPlacementCells,
  drawRandomCardData,
  WIDTH,
  HEIGHT,
  NEXT_CARD_COUNT,
  WIN_LENGTH,
  Card,
  Color
} from './game'

const _initialGame = setupInitialGame()
const _initialGameState = (({ generateId: _, ...rest }) => rest)(_initialGame)
const _initialGenerateId = _initialGame.generateId

// history に保存するゲーム状態のスナップショット型
type GameSnapshot = Omit<ReturnType<typeof setupInitialGame>, 'generateId'>

export default function App() {
  // ゲーム全体の状態（generateId は含まない純粋なシリアライズ可能な状態）
  const [game, setGame] = useState(() => _initialGameState)

  // iOSでページ全体がドラッグスクロールされないようにtouchmoveをグローバルに無効化
  useEffect(() => {
    const preventScroll = (e: TouchEvent) => {
      e.preventDefault()
    }
    // passive: false が必須（trueだとpreventDefaultが無効になる）
    document.addEventListener('touchmove', preventScroll, { passive: false })
    return () => {
      document.removeEventListener('touchmove', preventScroll)
    }
  }, [])

  // generateId は JSON シリアライズできないため useRef で管理する
  // Undo しても useRef はリセットされないので安全に使い続けられる
  const generateIdRef = useRef<() => string>(_initialGenerateId)

  // ゲームの履歴スタック（「一手戻す」機能用）
  const [history, setHistory] = useState<GameSnapshot[]>([])

  // 回転フェーズで選択中のカードID
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)

  // 履歴保存処理（generateId を除いた純粋なゲーム状態のみ保存）
  const saveHistory = () => {
    setHistory(prev => [...prev, JSON.parse(JSON.stringify(game))])
  }

  // 「一手戻す」処理（generateId は useRef のまま維持される）
  const handleUndo = () => {
    if (history.length === 0) return
    const previousGame = history[history.length - 1]
    setHistory(prev => prev.slice(0, -1))
    setGame(previousGame)
    setSelectedCardId(null)
  }

  // ゲーム状態を分割して使いやすくする
  const { board, nextCards, placedCards, gameState } = game

  // 配置可能マスを計算（board または phase が変わった時だけ再計算）
  const validPlacements = useMemo(() => {
    if (gameState.phase !== 'place') return []
    return getValidPlacementCells(board)
  }, [board, gameState.phase])


  // カード配置処理
  const handlePlaceCard = (x: number, y: number) => {
    if (gameState.phase !== 'place') return

    const currentCardData = nextCards[0]
    if (!currentCardData) return

    // 現在の状態を履歴に記録
    saveHistory()

    // 配置するカードデータを作成
    const cardToPlace: Card = {
      ...currentCardData,
      x,
      y,
      isRotated: false
    }

    // Cell オブジェクトまで含めた完全な深いコピーを作成する
    // （行コピーのみでは placeCard による Cell の直接変更が履歴を破壊する）
    const newBoard = board.map(row => row.map(cell => ({ ...cell })))
    const res = placeCard(newBoard, cardToPlace)

    if (res.ok) {
      const newPlacedCards = [...placedCards, cardToPlace]

      // 勝敗判定（このカードが影響するセルだけチェック）
      const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(cardToPlace))

      if (win.win) {
        // 勝利時はゲームオーバーへ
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
        // 配置後は回転フェーズへ
        setGame({
          ...game,
          board: newBoard,
          placedCards: newPlacedCards,
          gameState: {
            ...gameState,
            phase: 'rotate'
          }
        })
      }
    }
  }

  // ターン終了処理（カード補充＋プレイヤー交代）
  const handleEndTurn = (updatedBoard = board, updatedPlaced = placedCards) => {
    // 先頭を捨てて末尾に新カードを補充（NEXT_CARD_COUNT 枚を維持）
    const newNextCards = [
      ...nextCards.slice(1),
      drawRandomCardData(generateIdRef.current)
    ]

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
    setSelectedCardId(cardId)
  }

  // 選択中のカードを回転してターン終了
  const handleConfirmRotate = () => {
    if (selectedCardId) {
      handleRotateCard(selectedCardId)
      setSelectedCardId(null)
    } else {
      // カード未選択の場合はそのままターン終了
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

    // 現在の状態を履歴に記録
    saveHistory()

    // Cell オブジェクトまで含めた完全な深いコピー
    const newBoard = board.map(row => row.map(cell => ({ ...cell })))
    // カードオブジェクトをイミュータブルに更新（元の card を直接変更しない）
    const updatedCard: Card = {
      ...card,
      topColor: card.bottomColor,
      bottomColor: card.topColor,
      isRotated: !card.isRotated
    }
    // newBoard の該当セルを新しい stone で更新（Cell 参照を差し替え）
    const top = newBoard[updatedCard.y][updatedCard.x]
    const bottom = newBoard[updatedCard.y + 1][updatedCard.x]
    if (top && bottom) {
      newBoard[updatedCard.y][updatedCard.x] = { ...top, stone: { color: updatedCard.topColor, cardId: updatedCard.id } }
      newBoard[updatedCard.y + 1][updatedCard.x] = { ...bottom, stone: { color: updatedCard.bottomColor, cardId: updatedCard.id } }
    }
    // placedCards も新しいカードオブジェクトで更新
    const newPlacedCards = placedCards.map(c => c.id === cardId ? updatedCard : c)

    const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(updatedCard))

    if (win.win) {
      // 回転で勝利した場合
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
      // 初期カードの回転フェーズは特殊処理：プレイヤー2の配置フェーズへ
      setGame({
        ...game,
        board: newBoard,
        placedCards: newPlacedCards,
        gameState: {
          currentPlayer: 2,
          phase: 'place',
          winner: null,
          winningColor: null,
          isInitialRotation: false
        }
      })
    } else {
      // 通常の回転フェーズはターン終了
      handleEndTurn(newBoard, newPlacedCards)
    }
  }

  // 初期回転フェーズをスキップ
  const handleSkipInitialRotation = () => {
    saveHistory()
    setGame({
      ...game,
      gameState: {
        currentPlayer: 2,
        phase: 'place',
        winner: null,
        winningColor: null,
        isInitialRotation: false
      }
    })
  }

  // リスタート（generateIdRef も新しいIDジェネレーターにリセットする）
  const handleReset = () => {
    const fresh = setupInitialGame()
    const { generateId: freshGenId, ...freshGameState } = fresh
    generateIdRef.current = freshGenId
    setGame(freshGameState)
    setHistory([])
  }

  // 色名の日本語ラベル
  const colorLabels: Record<Color, string> = {
    red: '赤',
    blue: '青',
    yellow: '黄'
  }

  return (
    <div className="app-container">
      {/* ヘッダー */}
      <header className="game-header" style={{ marginBottom: '16px', borderBottom: '1px solid #e5e7eb', paddingBottom: '8px' }}>
        <h1 style={{ margin: '0 0 8px 0', fontSize: '24px', color: '#111827' }}>
          PENTACLE III — ブラウザ対戦
        </h1>
        <p style={{ margin: 0, fontSize: '13px', color: '#6b7280' }}>
          実装盤面: {WIDTH} × {HEIGHT} | 自動中央初期配置済 | 2人ローカル対戦
        </p>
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
            onCellClick={handlePlaceCard}
            onSelectCard={handleSelectCard}
          />
        </div>

        {/* 操作・状態（サイドバー） */}
        <div className="sidebar-content">
          {/* スマホ用上部グループ（ネクストカード表示のみ） */}
          <div className="mobile-top-group">
            <NextCardsView
              nextCards={nextCards}
              currentPlayer={gameState.currentPlayer}
              isInitialRotation={!!gameState.isInitialRotation}
            />
          </div>

          {/* スマホ用下部グループ（手番・フェーズ表示 ＋ リスタート・一手戻すボタン） */}
          <div className="mobile-bottom-group">
            {/* 勝敗表示 */}
            {gameState.phase === 'gameover' && (
              <div
                className="glass-panel"
                style={{
                  backgroundColor: '#dcfce7',
                  border: '2px solid #22c55e',
                  borderRadius: '10px',
                  padding: '12px',
                  textAlign: 'center',
                  color: '#15803d',
                  pointerEvents: 'auto'
                }}
              >
                <h2 style={{ margin: '0 0 6px 0', color: '#15803d', fontSize: '16px' }}>
                  🎉 プレイヤー{gameState.winner === 1 ? '１' : '２'} の勝利！
                </h2>
                <p style={{ margin: '0 0 8px 0', color: '#166534', fontSize: '12px' }}>
                  【{colorLabels[gameState.winningColor || 'red']}】の色で{WIN_LENGTH}連が揃いました！
                </p>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                  <button
                    onClick={handleUndo}
                    disabled={history.length === 0}
                    style={{
                      padding: '6px 12px',
                      backgroundColor: history.length === 0 ? '#f3f4f6' : '#e0f2fe',
                      color: history.length === 0 ? '#9ca3af' : '#0369a1',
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
                      padding: '6px 12px',
                      backgroundColor: '#166534',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      cursor: 'pointer'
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
                  backgroundColor: gameState.currentPlayer === 1 ? 'rgba(239, 246, 255, 0.95)' : 'rgba(254, 243, 199, 0.95)',
                  border: `2px solid ${gameState.currentPlayer === 1 ? '#3b82f6' : '#f59e0b'}`,
                  borderRadius: '10px',
                  padding: '8px 12px'
                }}
              >
                {/* プレイヤー表示 ＋ フェーズ ＋ アクションボタン群 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'nowrap' }}>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexShrink: 1, minWidth: 0, flexWrap: 'nowrap' }}>
                    <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#1f2937', whiteSpace: 'nowrap' }}>
                      プレイヤー{gameState.currentPlayer === 1 ? '１' : '２'} のターン
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 'bold', color: gameState.phase === 'place' ? '#2563eb' : '#d97706', whiteSpace: 'nowrap' }}>
                      {gameState.isInitialRotation
                        ? '【初期回転】'
                        : gameState.phase === 'place'
                        ? '【配置】'
                        : '【回転】'}
                    </span>
                  </div>

                  {/* 一手戻す ＆ リスタートボタン */}
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexShrink: 0 }}>
                    <button
                      onClick={handleUndo}
                      disabled={history.length === 0}
                      style={{
                        padding: '3px 8px',
                        fontSize: '11px',
                        backgroundColor: history.length === 0 ? '#f3f4f6' : '#e0f2fe',
                        color: history.length === 0 ? '#9ca3af' : '#0369a1',
                        border: `1px solid ${history.length === 0 ? '#e5e7eb' : '#bae6fd'}`,
                        borderRadius: '4px',
                        cursor: history.length === 0 ? 'not-allowed' : 'pointer',
                        fontWeight: 'bold',
                        transition: 'all 0.15s ease'
                      }}
                      title="1手前の状態に戻します"
                    >
                      ↺ 一手戻す
                    </button>

                    <button
                      onClick={handleReset}
                      style={{
                        padding: '3px 8px',
                        fontSize: '11px',
                        backgroundColor: '#fee2e2',
                        color: '#991b1b',
                        border: '1px solid #fca5a5',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontWeight: 'bold',
                        transition: 'all 0.15s ease'
                      }}
                      title="最初からやり直します"
                    >
                      リスタート
                    </button>
                  </div>
                </div>

                {/* 説明文 */}
                <div style={{ marginTop: '4px', fontSize: '11px', color: '#4b5563', lineHeight: '1.3' }}>
                  {gameState.isInitialRotation ? (
                    <span>初期カードを回転するか、スキップして進んでください。</span>
                  ) : gameState.phase === 'place' ? (
                    <span>配置可能マス（青破線）をタップしてカードを置きます。</span>
                  ) : (
                    <span>盤面のカードをタップして回転するか、終了してください。</span>
                  )}
                </div>

                {/* 回転フェーズのボタン */}
                {gameState.phase === 'rotate' && (
                  <div style={{ marginTop: '6px', textAlign: 'right' }}>
                    <button
                      onClick={handleConfirmRotate}
                      style={{
                        padding: '5px 10px',
                        fontSize: '11px',
                        backgroundColor: selectedCardId ? '#16a34a' : '#d97706',
                        color: '#ffffff',
                        border: selectedCardId ? '2px solid #4ade80' : 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        cursor: 'pointer',
                        boxShadow: selectedCardId
                          ? '0 0 8px rgba(74,222,128,0.6), 0 1px 2px rgba(0,0,0,0.15)'
                          : '0 1px 2px rgba(0,0,0,0.15)',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      {selectedCardId ? '回転してターン終了 ➔' : '回転せずにターン終了 ➔'}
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


