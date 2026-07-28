import React, { useState, useMemo } from 'react'
import { BoardView } from './components/BoardView'
import { CanvasBoard } from './components/CanvasBoard'
import { NextCardsView } from './components/NextCardsView'
import {
  setupInitialGame,
  placeCard,
  rotateCard,
  checkWinAfterUpdate,
  getUpdatedCellsForCard,
  getValidPlacementCells,
  drawRandomCardData,
  WIDTH,
  HEIGHT,
  Card,
  Color
} from './game'

export default function App() {
  // ゲーム全体の状態を保持
  const [game, setGame] = useState(() => setupInitialGame())

  // DOM 盤面か Canvas 盤面かを切り替える
  const [useCanvas, setUseCanvas] = useState(false)

  // ゲーム状態を分割して使いやすくする
  const { board, nextCards, placedCards, gameState, generateId } = game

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

    // 配置するカードデータを作成
    const cardToPlace: Card = {
      ...currentCardData,
      x,
      y,
      isRotated: false
    }

    const newBoard = [...board]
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
    const newNextCards = [
      nextCards[1],
      nextCards[2],
      drawRandomCardData(generateId) // 新しいカードを補充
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

  // カード回転処理
  const handleRotateCard = (cardId: string) => {
    if (gameState.phase !== 'rotate') return

    const card = placedCards.find(c => c.id === cardId)
    if (!card) return

    const newBoard = [...board]
    rotateCard(newBoard, card)

    const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(card))

    if (win.win) {
      // 回転で勝利した場合
      setGame({
        ...game,
        board: newBoard,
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
      handleEndTurn(newBoard, [...placedCards])
    }
  }

  // 初期回転フェーズをスキップ
  const handleSkipInitialRotation = () => {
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

  // ゲームリセット
  const handleReset = () => {
    setGame(setupInitialGame())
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
      <header style={{ marginBottom: '16px', borderBottom: '1px solid #e5e7eb', paddingBottom: '8px' }}>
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
          {useCanvas ? (
            <CanvasBoard board={board} />
          ) : (
            <BoardView
              board={board}
              phase={gameState.phase}
              validPlacements={validPlacements}
              placedCards={placedCards}
              onCellClick={handlePlaceCard}
              onRotateCard={handleRotateCard}
            />
          )}
        </div>

        {/* 操作・状態（サイドバー） */}
        <div className="sidebar-content">
          {/* 勝敗表示 */}
          {gameState.phase === 'gameover' && (
            <div
              style={{
                backgroundColor: '#dcfce7',
                border: '2px solid #22c55e',
                borderRadius: '8px',
                padding: '16px',
                textAlign: 'center'
              }}
            >
              <h2 style={{ margin: '0 0 8px 0', color: '#15803d', fontSize: '20px' }}>
                🎉 プレイヤー {gameState.winner} の勝利！
              </h2>
              <p style={{ margin: '0 0 12px 0', color: '#166534', fontSize: '14px' }}>
                【{colorLabels[gameState.winningColor || 'red']}】の色で5連が揃いました！
              </p>
              <button
                onClick={handleReset}
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#166534',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                もう一度遊ぶ
              </button>
            </div>
          )}

          {/* 手番・フェーズ表示 */}
          {gameState.phase !== 'gameover' && (
            <div
              style={{
                backgroundColor: gameState.currentPlayer === 1 ? '#eff6ff' : '#fef3c7',
                border: `2px solid ${gameState.currentPlayer === 1 ? '#3b82f6' : '#f59e0b'}`,
                borderRadius: '8px',
                padding: '12px 16px'
              }}
            >
              {/* プレイヤー表示 */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#1f2937' }}>
                  ターン: プレイヤー {gameState.currentPlayer}
                </div>

                {/* フェーズ表示 */}
                <div style={{ fontSize: '14px', fontWeight: 'bold', color: gameState.phase === 'place' ? '#2563eb' : '#d97706' }}>
                  {gameState.isInitialRotation
                    ? '【初期カード回転選択】'
                    : gameState.phase === 'place'
                    ? '【カード配置フェーズ】'
                    : '【カード回転フェーズ】'}
                </div>
              </div>

              {/* 説明文 */}
              <div style={{ marginTop: '8px', fontSize: '13px', color: '#4b5563' }}>
                {gameState.isInitialRotation ? (
                  <span>中央 of 初期カードを回転するか、スキップしてプレイヤー2の配置フェーズへ進んでください。</span>
                ) : gameState.phase === 'place' ? (
                  <span>青い破線枠の配置可能マスをタップしてカードを置いてください。</span>
                ) : (
                  <span>盤面のカードをタップして回転するか、回転せずにターン終了してください。</span>
                )}
              </div>

              {/* 回転フェーズのボタン */}
              {gameState.phase === 'rotate' && (
                <div style={{ marginTop: '12px' }}>
                  <button
                    onClick={gameState.isInitialRotation ? handleSkipInitialRotation : () => handleEndTurn()}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: '#d97706',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.15)'
                    }}
                  >
                    {gameState.isInitialRotation ? '回転せずにカード配置へ ➔' : '回転せずにターン終了 ➔'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ネクストカード表示 */}
          <NextCardsView nextCards={nextCards} />

          {/* 操作パネル */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              onClick={() => setUseCanvas(s => !s)}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                backgroundColor: '#e5e7eb',
                border: '1px solid #d1d5db',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              {useCanvas ? 'DOM 表示に切替' : 'Canvas 表示に切替'}
            </button>

            <button
              onClick={handleReset}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                backgroundColor: '#fee2e2',
                color: '#991b1b',
                border: '1px solid #fca5a5',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              リセット
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
