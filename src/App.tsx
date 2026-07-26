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
  const [game, setGame] = useState(() => setupInitialGame())
  const [useCanvas, setUseCanvas] = useState(false)

  const { board, nextCards, placedCards, gameState, generateId } = game

  const validPlacements = useMemo(() => {
    if (gameState.phase !== 'place') return []
    return getValidPlacementCells(board)
  }, [board, gameState.phase])

  const handlePlaceCard = (x: number, y: number) => {
    if (gameState.phase !== 'place') return
    const currentCardData = nextCards[0]
    if (!currentCardData) return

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
      const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(cardToPlace))

      if (win.win) {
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

  const handleEndTurn = (updatedBoard = board, updatedPlaced = placedCards) => {
    // Shift next cards
    const newNextCards = [
      nextCards[1],
      nextCards[2],
      drawRandomCardData(generateId)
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

  const handleRotateCard = (cardId: string) => {
    if (gameState.phase !== 'rotate') return
    const card = placedCards.find(c => c.id === cardId)
    if (!card) return

    const newBoard = [...board]
    rotateCard(newBoard, card)

    const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(card))

    if (win.win) {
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
      // 1ターン目は回転選択後、そのままプレイヤー2のカード配置フェーズへ移行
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
      handleEndTurn(newBoard, [...placedCards])
    }
  }

  const handleSkipInitialRotation = () => {
    // 1ターン目のスキップ時、そのままプレイヤー2のカード配置フェーズへ移行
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

  const handleReset = () => {
    setGame(setupInitialGame())
  }

  const colorLabels: Record<Color, string> = {
    red: '赤',
    blue: '青',
    yellow: '黄'
  }

  return (
    <div style={{ padding: '16px', maxWidth: '800px', margin: '0 auto', fontFamily: 'sans-serif' }}>
      <header style={{ marginBottom: '16px', borderBottom: '1px solid #e5e7eb', paddingBottom: '8px' }}>
        <h1 style={{ margin: '0 0 8px 0', fontSize: '24px', color: '#111827' }}>PENTACLE III — ブラウザ対戦</h1>
        <p style={{ margin: 0, fontSize: '13px', color: '#6b7280' }}>
          実装盤面: {WIDTH} × {HEIGHT} | 自動中央初期配置済 | 2人ローカル対戦
        </p>
      </header>

      {/* 勝敗判定表示 */}
      {gameState.phase === 'gameover' && (
        <div
          style={{
            backgroundColor: '#dcfce7',
            border: '2px solid #22c55e',
            borderRadius: '8px',
            padding: '16px',
            marginBottom: '16px',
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

      {/* ゲーム進行・プレイヤー手番状況 */}
      {gameState.phase !== 'gameover' && (
        <div
          style={{
            backgroundColor: gameState.currentPlayer === 1 ? '#eff6ff' : '#fef3c7',
            border: `2px solid ${gameState.currentPlayer === 1 ? '#3b82f6' : '#f59e0b'}`,
            borderRadius: '8px',
            padding: '12px 16px',
            marginBottom: '16px'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#1f2937' }}>
              ターン: プレイヤー {gameState.currentPlayer}
            </div>
            <div style={{ fontSize: '14px', fontWeight: 'bold', color: gameState.phase === 'place' ? '#2563eb' : '#d97706' }}>
              {gameState.isInitialRotation
                ? '【初期カード回転選択】'
                : gameState.phase === 'place'
                ? '【カード配置フェーズ】'
                : '【カード回転フェーズ】'}
            </div>
          </div>

          <div style={{ marginTop: '8px', fontSize: '13px', color: '#4b5563' }}>
            {gameState.isInitialRotation ? (
              <span>中央に自動配置された初期カードをタップして180度回転させるか、「回転せずにカード配置へ」を押してください。</span>
            ) : gameState.phase === 'place' ? (
              <span>青い破線枠（＋マーク）の配置可能マスをタップしてカードを置いてください。</span>
            ) : (
              <span>
                盤面のカードをタップして180度回転させるか、回転させずに「回転せずにターン終了」を押してください。
              </span>
            )}
          </div>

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
      <div style={{ margin: '12px 0', display: 'flex', gap: '8px', alignItems: 'center' }}>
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

      {/* 盤面描画 */}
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
  )
}

