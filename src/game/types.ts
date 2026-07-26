export const WIDTH = 11
export const HEIGHT = 22

export type Color = 'red' | 'blue' | 'yellow'

export type Stone = {
  color: Color
  cardId: string
}

export type Cell = {
  x: number
  y: number
  occupied: boolean
  stone: Stone | null
}

export type Board = Cell[][]

export type Player = 1 | 2
export type Phase = 'place' | 'rotate' | 'gameover'

export type CardData = {
  id: string
  topColor: Color
  bottomColor: Color
}

export type Card = CardData & {
  x: number // base x (0..10)
  y: number // base y (even 0..20)
  isRotated: boolean
}

export type GameState = {
  currentPlayer: Player
  phase: Phase
  winner: Player | null
  winningColor: Color | null
  isInitialRotation?: boolean
}

export function createEmptyBoard(): Board {
  const b: Board = []
  for (let y = 0; y < HEIGHT; y++){
    const row: Cell[] = []
    for (let x = 0; x < WIDTH; x++){
      row.push({ x, y, occupied: false, stone: null })
    }
    b.push(row)
  }
  return b
}

