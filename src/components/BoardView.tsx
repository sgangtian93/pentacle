import React from 'react'
import type { Board } from '../game'

type Props = {
  board: Board
  viewSize?: number // how many rows/cols to render (default 11)
  onCellPointerDown?: (x:number,y:number) => void
}

export const BoardView: React.FC<Props> = ({ board, viewSize = 11, onCellPointerDown }) => {
  const rows: JSX.Element[] = []
  for (let y = 0; y < viewSize; y++){
    for (let x = 0; x < viewSize; x++){
      const cell = board[y][x]
      const handlePointerDown = (e: React.PointerEvent) => {
        e.preventDefault()
        onCellPointerDown && onCellPointerDown(x, y)
      }
      rows.push(
        <div key={`${x}-${y}`} className="cell" onPointerDown={handlePointerDown} role="button" aria-label={`cell-${x}-${y}`}>
          {cell.stone ? cell.stone.color[0].toUpperCase() : ''}
        </div>
      )
    }
  }
  return <div className="board">{rows}</div>
}
