import React, { useEffect, useRef } from 'react'
import { Board } from '../game/types'

export const CanvasBoard: React.FC<{ board: Board, cellSize?: number }>= ({ board, cellSize = 32 }) => {
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const width = 11 * cellSize
    const height = 11 * cellSize
    canvas.width = width
    canvas.height = height
    ctx.clearRect(0,0,width,height)
    // simple draw for top-left 11x11
    for (let y = 0; y < 11; y++){
      for (let x = 0; x < 11; x++){
        const cell = board[y][x]
        const px = x * cellSize
        const py = y * cellSize
        ctx.fillStyle = '#eee'
        ctx.fillRect(px+2, py+2, cellSize-4, cellSize-4)
        if (cell.stone){
          ctx.fillStyle = cell.stone.color === 'red' ? '#d33' : cell.stone.color === 'blue' ? '#36f' : '#fc0'
          ctx.beginPath()
          ctx.arc(px + cellSize/2, py + cellSize/2, cellSize/3, 0, Math.PI*2)
          ctx.fill()
        }
      }
    }
  }, [board, cellSize])

  return <canvas ref={ref} style={{width:'100%', maxWidth:11*cellSize}} />
}
