import React, { useEffect, useRef } from 'react'
import { Board } from '../game/types'

/**
 * Canvas 盤面コンポーネント
 * - board: 盤面データ（22×11）
 * - cellSize: 1マスのピクセルサイズ（デフォルト32px）
 */
export const CanvasBoard: React.FC<{ board: Board; cellSize?: number }> = ({ board, cellSize = 32 }) => {
  // Canvas 要素への参照
  const ref = useRef<HTMLCanvasElement | null>(null)

  /**
   * board または cellSize が変わるたびに再描画する
   */
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')!
    const height = board.length      // 22
    const width = board[0]?.length || 11 // 11

    // キャンバスの実ピクセルサイズを設定
    const pxWidth = width * cellSize
    const pxHeight = height * cellSize
    canvas.width = pxWidth
    canvas.height = pxHeight

    // 背景（盤面の外枠）
    ctx.fillStyle = '#374151'
    ctx.fillRect(0, 0, pxWidth, pxHeight)

    /**
     * 盤面のセルを1つずつ描画
     */
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cell = board[y][x]
        const px = x * cellSize
        const py = y * cellSize

        // セル背景（暗いグレー）
        ctx.fillStyle = '#1f2937'
        ctx.fillRect(px + 1, py + 1, cellSize - 2, cellSize - 2)

        // 石がある場合は丸を描画
        if (cell.stone) {
          ctx.fillStyle =
            cell.stone.color === 'red'
              ? '#ef4444'
              : cell.stone.color === 'blue'
              ? '#3b82f6'
              : '#f59e0b'

          ctx.beginPath()
          ctx.arc(
            px + cellSize / 2,     // 中心X
            py + cellSize / 2,     // 中心Y
            cellSize / 2.8,        // 半径
            0,
            Math.PI * 2
          )
          ctx.fill()
        }
      }
    }
  }, [board, cellSize])

  return (
    <div style={{ overflowX: 'auto', padding: '4px' }}>
      <canvas
        ref={ref}
        style={{
          borderRadius: '8px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
        }}
      />
    </div>
  )
}
