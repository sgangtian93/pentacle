// 盤面の横幅（11マス）
export const WIDTH = 11

// 盤面の縦幅（14マス）
// カードは縦2マスなので、偶数行に置く設計
export const HEIGHT = 14

// 勝利条件：同色が何連続で勝利か
export const WIN_LENGTH = 5

// カード１枚が占有する縦マス数
export const CARD_HEIGHT = 2

// ネクストに保持するカード枨数
export const NEXT_CARD_COUNT = 3

// 盤面描画用UI定数
export const CELL_SIZE = 36         // セル１辺のピクセルサイズ
export const CELL_GAP = 3           // セル間のギャップ
export const BOARD_PAD = 8          // 盤面周囲のパディング
export const BOARD_MARGIN_TOP = 8   // 盤面上側の追加マージン

// ズーム定数
export const ZOOM_DEFAULT = 0.9     // 初期ズーム倍率（90%）
export const ZOOM_MIN = 0.45        // 最小ズーム倍率
export const ZOOM_MAX = 2.7         // 最大ズーム倍率
export const ZOOM_STEP = 0.18       // ボタン操作のズーム変化量 (20%刻み)
export const ZOOM_WHEEL_STEP = 0.09 // ホイール操作のズーム変化量 (10%刻み)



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

// 直前のプレイヤーの行動情報
export type LastActionInfo = {
  player: Player
  placedCardId: string | null
  rotatedCardId: string | null
}

// ゲーム全体の状態
export type GameState = {
  currentPlayer: Player
  phase: Phase
  winner: Player | 'draw' | null
  winningColor: Color | null
  isDraw?: boolean // 引き分け判定フラグ
  isInitialRotation?: boolean // 初期カードの回転フェーズかどうか
  lastAction?: LastActionInfo | null // 直前プレイヤーの行動情報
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
