import { Board, createEmptyBoard, Cell, Color, WIDTH, HEIGHT } from './types'

export type Card = {
  id: string
  topColor: Color
  bottomColor: Color
  x: number // base x (even y)
  y: number // base y (even)
  isRotated: boolean
}

export function placeCard(board: Board, card: Card): { ok: boolean, reason?: string } {
  const { x, y } = card
  if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return { ok:false, reason: 'out of bounds' }
  if (y % 2 !== 0) return { ok:false, reason: 'y must be even as base' }
  if (y + 1 >= HEIGHT) return { ok:false, reason: 'no space for bottom cell' }
  const top = board[y][x]
  const bottom = board[y+1][x]
  if (top.occupied || bottom.occupied) return { ok:false, reason: 'cell occupied' }
  // place stones
  top.occupied = true
  top.stone = { color: card.topColor, cardId: card.id }
  bottom.occupied = true
  bottom.stone = { color: card.bottomColor, cardId: card.id }
  return { ok:true }
}

export function rotateCard(board: Board, card: Card){
  const temp = card.topColor
  card.topColor = card.bottomColor
  card.bottomColor = temp
  card.isRotated = !card.isRotated
  // reflect on board
  const top = board[card.y][card.x]
  const bottom = board[card.y+1][card.x]
  if (top && bottom){
    top.stone = { color: card.topColor, cardId: card.id }
    bottom.stone = { color: card.bottomColor, cardId: card.id }
  }
}

const winDirs = [
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 1, dy: 1 },
  { dx: 1, dy: -1 }
]

function inBounds(x:number,y:number){
  return x>=0 && x<WIDTH && y>=0 && y<HEIGHT
}

function countDirection(board: Board, x:number, y:number, dx:number, dy:number, color:Color){
  let cnt = 0
  let cx = x + dx
  let cy = y + dy
  while (inBounds(cx,cy)){
    const c = board[cy][cx]
    if (c.stone && c.stone.color === color) cnt++
    else break
    cx += dx
    cy += dy
  }
  return cnt
}

export function checkWinAfterUpdate(board: Board, updatedCells: {x:number,y:number}[]): { win:boolean, color?: Color }{
  for (const cell of updatedCells){
    const { x, y } = cell
    const baseCell = board[y][x]
    if (!baseCell.stone) continue
    const color = baseCell.stone.color
    for (const d of winDirs){
      const pos = countDirection(board, x, y, d.dx, d.dy, color)
      const neg = countDirection(board, x, y, -d.dx, -d.dy, color)
      const total = 1 + pos + neg
      if (total >= 5) return { win:true, color }
    }
  }
  return { win:false }
}

export function getUpdatedCellsForCard(card: Card){
  return [ { x: card.x, y: card.y }, { x: card.x, y: card.y+1 } ]
}

// Export a small helper to create a card
export function createCard(id:string, topColor:Color, bottomColor:Color, x:number, y:number){
  return { id, topColor, bottomColor, x, y, isRotated:false } as Card
}
