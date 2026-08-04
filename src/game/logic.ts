import { Board, createEmptyBoard, Cell, Color, WIDTH, HEIGHT, CARD_HEIGHT, WIN_LENGTH, NEXT_CARD_COUNT, Card, CardData, GameState } from './types'

/**
 * 9種類のカード（上色 × 下色）
 * isSameColor が true のものは「同色カード」
 * → 抽選時の重み付けに使う
 */
export const CARD_TYPES: { topColor: Color; bottomColor: Color; isSameColor: boolean }[] = [
  { topColor: 'red', bottomColor: 'red', isSameColor: true },
  { topColor: 'red', bottomColor: 'blue', isSameColor: false },
  { topColor: 'red', bottomColor: 'yellow', isSameColor: false },
  { topColor: 'blue', bottomColor: 'red', isSameColor: false },
  { topColor: 'blue', bottomColor: 'blue', isSameColor: true },
  { topColor: 'blue', bottomColor: 'yellow', isSameColor: false },
  { topColor: 'yellow', bottomColor: 'red', isSameColor: false },
  { topColor: 'yellow', bottomColor: 'blue', isSameColor: false },
  { topColor: 'yellow', bottomColor: 'yellow', isSameColor: true }
]

/**
 * ランダムカード生成
 * - 同色カードは sameColorWeight
 * - 異色カードは diffColorWeight
 * の重みで抽選される
 */
export function drawRandomCardData(idGenerator: () => string, sameColorWeight = 1, diffColorWeight = 2): CardData {
  const weights = CARD_TYPES.map(t => t.isSameColor ? sameColorWeight : diffColorWeight)
  const totalWeight = weights.reduce((a, b) => a + b, 0)
  let rand = Math.random() * totalWeight

  // 重み付き抽選
  for (let i = 0; i < CARD_TYPES.length; i++) {
    if (rand < weights[i]) {
      return {
        id: idGenerator(),
        topColor: CARD_TYPES[i].topColor,
        bottomColor: CARD_TYPES[i].bottomColor
      }
    }
    rand -= weights[i]
  }

  // 万が一のフォールバック
  const fallback = CARD_TYPES[0]
  return { id: idGenerator(), topColor: fallback.topColor, bottomColor: fallback.bottomColor }
}

/**
 * 盤面が完全に空かどうか
 * 初期配置判定に使う
 */
export function isBoardEmpty(board: Board): boolean {
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (board[y][x].occupied) return false
    }
  }
  return true
}

/**
 * カードを置く位置が「既存カードの隣接マス」かどうか
 * カードは縦2マスなので、(x,y) と (x,y+1) の周囲をチェックする
 */
export function isAdjacentToPlacedCard(board: Board, x: number, y: number): boolean {
  const cellsToCheck = [{ x, y }, { x, y: y + CARD_HEIGHT - 1 }]

  for (const c of cellsToCheck) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (dx === 0 && dy === 0) continue

        const nx = c.x + dx
        const ny = c.y + dy

        if (nx >= 0 && nx < WIDTH && ny >= 0 && ny < HEIGHT) {
          // 自分自身は除外
          if ((nx === x && ny === y) || (nx === x && ny === y + CARD_HEIGHT - 1)) continue

          if (board[ny][nx].occupied) {
            return true
          }
        }
      }
    }
  }
  return false
}

/**
 * カード配置可能かどうか
 * - 盤面範囲内
 * - カードは縦2マスなので y+1 も範囲内
 * - y は偶数（カードは偶数行にしか置けない）
 * - 2マスとも未占有
 * - 初手は中央固定
 * - それ以降は既存カードに隣接している必要あり
 */
export function canPlaceCardAt(board: Board, x: number, y: number): boolean {
  if (x < 0 || x >= WIDTH || y < 0 || y + CARD_HEIGHT > HEIGHT) return false
  if (y % 2 !== 0) return false
  if (board[y][x].occupied || board[y + CARD_HEIGHT - 1][x].occupied) return false

  // 初手は中央固定（盤面サイズから自動計算）
  // x: 列の中央（切り捨て）、y: 偶数行かつ縦中央
  const centerX = Math.floor((WIDTH - 1) / 2)
  const centerY = Math.floor((HEIGHT - 2) / 2) % 2 === 0
    ? Math.floor((HEIGHT - 2) / 2)
    : Math.floor((HEIGHT - 2) / 2) - 1
  if (isBoardEmpty(board)) {
    return x === centerX && y === centerY
  }

  // それ以降は隣接必須
  return isAdjacentToPlacedCard(board, x, y)
}

/**
 * 配置可能マス一覧を返す
 * y は偶数行のみチェック
 */
export function getValidPlacementCells(board: Board): { x: number; y: number }[] {
  const valid: { x: number; y: number }[] = []
  for (let y = 0; y < HEIGHT; y += 2) {
    for (let x = 0; x < WIDTH; x++) {
      if (canPlaceCardAt(board, x, y)) {
        valid.push({ x, y })
      }
    }
  }
  return valid
}

/**
 * カード配置処理
 * - topColor を上マス
 * - bottomColor を下マス
 */
export function placeCard(board: Board, card: Card): { ok: boolean; reason?: string } {
  const { x, y } = card
  if (!canPlaceCardAt(board, x, y)) {
    return { ok: false, reason: 'Invalid position or not adjacent' }
  }

  const top = board[y][x]
  const bottom = board[y + CARD_HEIGHT - 1][x]

  top.occupied = true
  top.stone = { color: card.topColor, cardId: card.id }

  bottom.occupied = true
  bottom.stone = { color: card.bottomColor, cardId: card.id }

  return { ok: true }
}

/**
 * カード回転（board のセルのみ更新する）
 * card オブジェクト自体はイミュータブルに扱うため、呼び出し側で新オブジェクトを作成すること。
 * この関数は board の該当セルの stone を更新するだけ。
 */
export function rotateCard(board: Board, card: Card): { ok: boolean } {
  const top = board[card.y][card.x]
  const bottom = board[card.y + CARD_HEIGHT - 1][card.x]

  if (top && bottom) {
    // card はすでに呼び出し側でイミュータブル更新済みであることを前提とする
    top.stone = { color: card.topColor, cardId: card.id }
    bottom.stone = { color: card.bottomColor, cardId: card.id }
  }

  return { ok: true }
}

/**
 * 勝利判定方向（横・縦・斜め2方向）
 */
const winDirs = [
  { dx: 1, dy: 0 },  // 横
  { dx: 0, dy: 1 },  // 縦
  { dx: 1, dy: 1 },  // 斜め ↘
  { dx: 1, dy: -1 }  // 斜め ↗
]

function inBounds(x: number, y: number) {
  return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT
}

/**
 * ある方向に同色が何連続しているか数える
 */
function countDirection(board: Board, x: number, y: number, dx: number, dy: number, color: Color) {
  let cnt = 0
  let cx = x + dx
  let cy = y + dy

  while (inBounds(cx, cy)) {
    const c = board[cy][cx]
    if (c.stone && c.stone.color === color) cnt++
    else break
    cx += dx
    cy += dy
  }
  return cnt
}

/**
 * 勝利判定
 * updatedCells（今回更新された2マス）だけをチェックするので高速
 */
export function checkWinAfterUpdate(board: Board, updatedCells: { x: number; y: number }[]): { win: boolean; color?: Color } {
  for (const cell of updatedCells) {
    const { x, y } = cell
    const baseCell = board[y][x]
    if (!baseCell.stone) continue

    const color = baseCell.stone.color

    for (const d of winDirs) {
      const pos = countDirection(board, x, y, d.dx, d.dy, color)
      const neg = countDirection(board, x, y, -d.dx, -d.dy, color)
      const total = 1 + pos + neg

      if (total >= WIN_LENGTH) return { win: true, color }
    }
  }
  return { win: false }
}

/**
 * カードが占有する2マスを返す
 */
export function getUpdatedCellsForCard(card: Card) {
  return [{ x: card.x, y: card.y }, { x: card.x, y: card.y + CARD_HEIGHT - 1 }]
}

/**
 * 引き分け判定
 * 盤面にカードを配置できるマスが1つも無い場合に true を返す
 */
export function checkDraw(board: Board): boolean {
  return getValidPlacementCells(board).length === 0
}

/**
 * ゲーム初期化
 * - 空盤面を作成
 * - ID生成関数を用意
 * - 中央に初期カードを自動配置
 * - NextCards を3枚生成
 * - 初期フェーズは「初期回転フェーズ」
 */
export function setupInitialGame() {
  const board = createEmptyBoard()

  let seq = 1
  const generateId = () => `card_${seq++}_${Date.now()}`

  // 中央カード位置を盤面サイズから自動計算
  const centerX = Math.floor((WIDTH - 1) / 2)
  const centerY = Math.floor((HEIGHT - 2) / 2) % 2 === 0
    ? Math.floor((HEIGHT - 2) / 2)
    : Math.floor((HEIGHT - 2) / 2) - 1

  const initialCardData = drawRandomCardData(generateId)
  const initialCard: Card = {
    ...initialCardData,
    x: centerX,
    y: centerY,
    isRotated: false
  }

  // 最初は盤面を空のまま保持し、ネクストの先頭(NEXT 1)に initialCardData を割り当てる
  const nextCards: CardData[] = [
    initialCardData,
    drawRandomCardData(generateId),
    drawRandomCardData(generateId)
  ]

  const placedCards: Card[] = []

  // 初期状態は「プレイヤー1の初期回転フェーズ」
  const gameState: GameState = {
    currentPlayer: 1,
    phase: 'rotate',
    winner: null,
    winningColor: null,
    isInitialRotation: true
  }

  return {
    board,
    initialCard,
    nextCards,
    placedCards,
    gameState,
    generateId
  }
}
