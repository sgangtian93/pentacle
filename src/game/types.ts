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
