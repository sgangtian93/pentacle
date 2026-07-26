// 盤面の横幅（11マス）
export const WIDTH = 11

// 盤面の縦幅（22マス）
// カードは縦2マスなので、偶数行に置く設計
export const HEIGHT = 22

// カードや石の色
export type Color = 'red' | 'blue' | 'yellow'

// 盤面に置かれる「石」
// - 色
// - どのカードから置かれた石か（cardId）
export type Stone = {
  color: Color
  cardId: string
}

// 盤面の1マスを表す構造
export type Cell = {
  x: number
  y: number
  occupied: boolean   // 石が置かれているか
  stone: Stone | null // 石の情報（置かれていなければ null）
}

// 盤面全体（2次元配列）
export type Board = Cell[][]

// プレイヤー番号
export type Player = 1 | 2

// ゲーム進行フェーズ
export type Phase = 'place' | 'rotate' | 'gameover'

// カードの基本データ（色だけ）
export type CardData = {
  id: string
  topColor: Color
  bottomColor: Color
}

// カードの完全データ
// - 盤面上の位置（x,y）
// - 回転状態（isRotated）
export type Card = CardData & {
  x: number // カードの左上の x 座標（0〜10）
  y: number // カードの左上の y 座標（偶数行のみ）
  isRotated: boolean
}

// ゲーム全体の状態
export type GameState = {
  currentPlayer: Player
  phase: Phase
  winner: Player | null
  winningColor: Color | null
  isInitialRotation?: boolean // 初期カードの回転フェーズかどうか
}

// 空の盤面を生成する関数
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
