import React, { useEffect, useRef } from 'react'
import { Board } from '../game/types'

export const CanvasBoard: React.FC<{ board: Board; cellSize?: number }> = ({ board, cellSize = 32 }) => {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const height = board.length // 22
    const width = board[0]?.length || 11 // 11
    const pxWidth = width * cellSize
    const pxHeight = height * cellSize
    canvas.width = pxWidth
    canvas.height = pxHeight
    ctx.fillStyle = '#374151'
    ctx.fillRect(0, 0, pxWidth, pxHeight)

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cell = board[y][x]
        const px = x * cellSize
        const py = y * cellSize

        ctx.fillStyle = '#1f2937'
        ctx.fillRect(px + 1, py + 1, cellSize - 2, cellSize - 2)

        if (cell.stone) {
          ctx.fillStyle =
            cell.stone.color === 'red'
              ? '#ef4444'
              : cell.stone.color === 'blue'
              ? '#3b82f6'
              : '#f59e0b'
          ctx.beginPath()
          ctx.arc(px + cellSize / 2, py + cellSize / 2, cellSize / 2.8, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
  }, [board, cellSize])

  return (
    <div style={{ overflowX: 'auto', padding: '4px' }}>
      <canvas ref={ref} style={{ borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }} />
    </div>
  )
}

