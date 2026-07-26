import React, { useEffect, useState } from 'react'
import { BoardView } from './components/BoardView'
import { CanvasBoard } from './components/CanvasBoard'
import { createEmptyBoard, WIDTH, HEIGHT } from './game'
import { createCard, placeCard, getUpdatedCellsForCard, checkWinAfterUpdate } from './game/logic'

export default function App(){
  const [board, setBoard] = useState(() => createEmptyBoard())
  const [useCanvas, setUseCanvas] = useState(false)

  const handleCellPointer = (x:number,y:number) => {
    // for demo: try to place a sample card at this base position if valid
    const card = createCard('c1', 'red', 'blue', x, y)
    const res = placeCard(board, card)
    if (res.ok){
      setBoard([...board])
      const updated = getUpdatedCellsForCard(card)
      const win = checkWinAfterUpdate(board, updated)
      if (win.win) alert(`勝利: ${win.color}`)
    }
  }

  return (
    <div style={{padding:20}}>
      <h1>PENTACLE III — プロトタイプ</h1>
      <p>盤面: {WIDTH} × {HEIGHT} （実装座標）。描画は 11×11。</p>
      <div style={{marginBottom:8}}>
        <button onClick={() => setUseCanvas((s)=>!s)}>{useCanvas ? 'DOM 表示に切替' : 'Canvas 表示に切替'}</button>
      </div>
      {useCanvas ? <CanvasBoard board={board} /> : <BoardView board={board} onCellPointerDown={handleCellPointer} />}
    </div>
  )
}
