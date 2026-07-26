import React, { useState } from 'react'
import type { Board, Color, Phase, Card } from '../game'

type Props = {
  board: Board
  phase: Phase
  validPlacements?: { x: number; y: number }[]
  placedCards?: Card[]
  onCellClick?: (x: number, y: number) => void
  onRotateCard?: (cardId: string) => void
}

const colorStyleMap: Record<Color, { bg: string; text: string; label: string }> = {
  red: { bg: '#ef4444', text: '#ffffff', label: '赤' },
  blue: { bg: '#3b82f6', text: '#ffffff', label: '青' },
  yellow: { bg: '#f59e0b', text: '#ffffff', label: '黄' }
}

export const BoardView: React.FC<Props> = ({
  board,
  phase,
  validPlacements = [],
  placedCards = [],
  onCellClick,
  onRotateCard
}) => {
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null)

  const isValidBase = (x: number, y: number) => {
    return validPlacements.some(p => p.x === x && p.y === y)
  }

  // Check if cell is top or bottom of a valid placement card being hovered
  const isHoveredPlacement = (x: number, y: number) => {
    if (!hoverPos) return false
    if (hoverPos.x !== x) return false
    return y === hoverPos.y || y === hoverPos.y + 1
  }

  const height = board.length // 22
  const width = board[0]?.length || 11 // 11

  return (
    <div style={{ overflowX: 'auto', padding: '4px' }}>
      <div
        className="board"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${width}, 36px)`,
          gridTemplateRows: `repeat(${height}, 36px)`,
          gap: '3px',
          backgroundColor: '#374151',
          padding: '6px',
          borderRadius: '8px',
          width: 'fit-content',
          userSelect: 'none'
        }}
      >
        {board.map((row, y) =>
          row.map((cell, x) => {
            const validBase = phase === 'place' && isValidBase(x, y)
            const hovered = phase === 'place' && isHoveredPlacement(x, y)
            const hasStone = cell.occupied && cell.stone
            const cardId = cell.stone?.cardId

            const handlePointerDown = (e: React.PointerEvent) => {
              e.preventDefault()
              if (phase === 'place' && validBase && onCellClick) {
                onCellClick(x, y)
              } else if (phase === 'rotate' && cardId && onRotateCard) {
                onRotateCard(cardId)
              }
            }

            let bg = '#1f2937'
            let border = '1px solid #4b5563'
            let cursor = 'default'

            if (phase === 'place') {
              if (validBase) {
                border = '2px dashed #60a5fa'
                bg = '#1e3a8a'
                cursor = 'pointer'
              }
              if (hovered) {
                bg = '#2563eb'
              }
            } else if (phase === 'rotate' && cardId) {
              border = '2px solid #f59e0b'
              cursor = 'pointer'
            }

            return (
              <div
                key={`${x}-${y}`}
                className="cell"
                onPointerDown={handlePointerDown}
                onMouseEnter={() => {
                  if (phase === 'place' && validBase) {
                    setHoverPos({ x, y })
                  }
                }}
                onMouseLeave={() => setHoverPos(null)}
                style={{
                  width: '36px',
                  height: '36px',
                  backgroundColor: bg,
                  border,
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor,
                  position: 'relative',
                  boxSizing: 'border-box',
                  transition: 'background-color 0.15s ease'
                }}
                role="button"
                aria-label={`cell-${x}-${y}`}
              >
                {hasStone ? (
                  <div
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      backgroundColor: colorStyleMap[cell.stone!.color].bg,
                      color: colorStyleMap[cell.stone!.color].text,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 'bold',
                      fontSize: '11px',
                      boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.3), 0 1px 2px rgba(0,0,0,0.2)'
                    }}
                  >
                    {colorStyleMap[cell.stone!.color].label}
                  </div>
                ) : validBase ? (
                  <span style={{ color: '#93c5fd', fontSize: '10px', fontWeight: 'bold' }}>＋</span>
                ) : null}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

