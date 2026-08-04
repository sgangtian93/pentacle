/**
 * CPU 思考エンジン (レベル1 〜 レベル6)
 */
import { Board, Card, CardData, Color, Player, WIDTH, HEIGHT, WIN_LENGTH } from './types'
import { getValidPlacementCells, checkWinAfterUpdate, getUpdatedCellsForCard } from './logic'

export type CpuDifficulty = 'level1' | 'level2' | 'level3' | 'level4' | 'level5' | 'level6'

/** 配置フェーズにおける CPU の選択結果 */
export type CpuPlaceDecision = {
  x: number
  y: number
}

/** 回転フェーズにおける CPU の選択結果 */
export type CpuRotateDecision = {
  /** 回転するカードの ID。null の場合は回転スキップ */
  cardId: string | null
}

/** 「配置 ＋ 回転」の1手組合せ即勝ち手 */
export type WinningCombination = {
  x: number
  y: number
  /** null: 回転なし, 'NEW_CARD': 新規配置カードの回転, string: 既存カードIDの回転 */
  rotateCardId: string | null
}

// ─── 内部予約状態 ─────────────────────────────────────────────────────────────

let reservedComboRotateCardId: string | null = null
let isComboReserved = false

export function clearCpuComboReservation() {
  reservedComboRotateCardId = null
  isComboReserved = false
}

// ─── ユーティリティ ─────────────────────────────────────────────────────────

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

/** 盤面のコピーを作成 */
function cloneBoard(board: Board): Board {
  return board.map(row => row.map(cell => ({ ...cell, stone: cell.stone ? { ...cell.stone } : null })))
}

/** カードが指定の色を含んでいるか判定 */
function cardHasColor(card: CardData | undefined, color: Color): boolean {
  if (!card) return false
  return card.topColor === color || card.bottomColor === color
}

/** 盤面上の同じ色の連続の最大数を取得 */
function getMaxChainCount(board: Board): number {
  let maxCount = 0
  const directions = [
    [1, 0], [0, 1], [1, 1], [1, -1]
  ]

  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const cell = board[y][x]
      if (!cell.occupied || !cell.stone) continue
      const color = cell.stone.color

      for (const [dx, dy] of directions) {
        let count = 1
        let nx = x + dx
        let ny = y + dy
        while (nx >= 0 && nx < WIDTH && ny >= 0 && ny < HEIGHT && board[ny][nx].occupied && board[ny][nx].stone?.color === color) {
          count++
          nx += dx
          ny += dy
        }
        if (count > maxCount) {
          maxCount = count
        }
      }
    }
  }
  return maxCount
}

/** 相手が次の手番で「配置＋回転」の1手により即勝利できるか判定 */
function canOpponentWinNextTurn(board: Board, placedCards: Card[], opponentCardData?: CardData): boolean {
  if (opponentCardData) {
    const wins = findWinningCombinations(board, opponentCardData, placedCards)
    if (wins.length > 0) return true
  }

  // 手札情報がない場合、または補助チェックとして既存カードの単体回転で勝てるか判定
  for (const card of placedCards) {
    const tempBoard = cloneBoard(board)
    tempBoard[card.y][card.x].stone = { color: card.bottomColor, cardId: card.id }
    tempBoard[card.y + 1][card.x].stone = { color: card.topColor, cardId: card.id }
    const win = checkWinAfterUpdate(tempBoard, getUpdatedCellsForCard(card))
    if (win.win) {
      return true
    }
  }
  return false
}

/**
 * レベル6専用: 相手のどんな防衛手に対しても、次の自分の手番で100%勝利できる確定勝利手（両リーチ・王手）か判定
 */
function isForcedWinMove(
  board: Board,
  placedCards: Card[],
  opponentNextCard: CardData,
  cpuNextCard: CardData
): boolean {
  const oppValidCells = getValidPlacementCells(board)
  if (oppValidCells.length === 0) return false

  for (const cell of oppValidCells) {
    const tempBoardAfterOppPlace = cloneBoard(board)
    tempBoardAfterOppPlace[cell.y][cell.x].occupied = true
    tempBoardAfterOppPlace[cell.y][cell.x].stone = { color: opponentNextCard.topColor, cardId: opponentNextCard.id }
    tempBoardAfterOppPlace[cell.y + 1][cell.x].occupied = true
    tempBoardAfterOppPlace[cell.y + 1][cell.x].stone = { color: opponentNextCard.bottomColor, cardId: opponentNextCard.id }

    const oppPlacedCard: Card = { ...opponentNextCard, x: cell.x, y: cell.y, isRotated: false }
    const rotateOptions: (string | null)[] = [null, 'NEW_CARD', ...placedCards.map(c => c.id)]

    for (const rotOpt of rotateOptions) {
      const tempBoardAfterOpp = cloneBoard(tempBoardAfterOppPlace)
      let currentPlacedCards = [...placedCards, oppPlacedCard]

      if (rotOpt === 'NEW_CARD') {
        tempBoardAfterOpp[cell.y][cell.x].stone = { color: opponentNextCard.bottomColor, cardId: opponentNextCard.id }
        tempBoardAfterOpp[cell.y + 1][cell.x].stone = { color: opponentNextCard.topColor, cardId: opponentNextCard.id }
      } else if (rotOpt !== null) {
        const card = placedCards.find(c => c.id === rotOpt)
        if (card) {
          tempBoardAfterOpp[card.y][card.x].stone = { color: card.bottomColor, cardId: card.id }
          tempBoardAfterOpp[card.y + 1][card.x].stone = { color: card.topColor, cardId: card.id }
        }
      }

      const oppWin = checkWinAfterUpdate(tempBoardAfterOpp, getUpdatedCellsForCard(oppPlacedCard))
      if (oppWin.win) {
        return false
      }

      const cpuWins = findWinningCombinations(tempBoardAfterOpp, cpuNextCard, currentPlacedCards)
      if (cpuWins.length === 0) {
        return false
      }
    }
  }

  return true
}

/** カードが2マスとも指定した単一の色（同色カード）か判定 */
function isMonoColorCard(card: CardData | undefined, color: Color): boolean {
  if (!card) return false
  return card.topColor === color && card.bottomColor === color
}

/** 配置されたカードIDが指定した色の同色カードか判定 */
function isPlacedMonoColorCard(cardId: string | undefined, color: Color, placedCards: Card[]): boolean {
  if (!cardId) return false
  const card = placedCards.find(c => c.id === cardId)
  if (!card) return false
  return card.topColor === color && card.bottomColor === color
}

/**
 * 盤面の評価関数
 * 縦・横・斜めのネクストカード連動評価、両端開きの倍率補正、および自滅手ペナルティを計算する
 */
function evaluateBoard(
  board: Board,
  difficulty: CpuDifficulty = 'level3',
  nextCards: CardData[] = [],
  placedCards: Card[] = []
): number {
  let score = 0
  const maxChain = getMaxChainCount(board)

  // ネクストカードの色情報
  const opponentNextCard = nextCards[1]
  // レベル4では Next[2] が見えないため undefined 扱いとし、Next[2]なしとして計算
  // レベル4では Next[2]（自分の次手番）は見えない前提とし、Next[2]なし として計算
  const cpuNextCard = difficulty === 'level4' ? undefined : nextCards[2]

  // 1. 自滅手ペナルティ判定（-50,000点）
  // 盤面上に3連以上が存在する場合のみ、相手即勝ち反撃シミュレーションを実行
  if (maxChain >= 3 && canOpponentWinNextTurn(board, placedCards, opponentNextCard)) {
    score -= 50000
  }

  // 1.5 レベル6専用: 確定勝利手判定（相手がどう防ごうとしても、次の自分の手札で確定勝利できるか）
  if (difficulty === 'level6' && cpuNextCard && opponentNextCard && maxChain >= 3) {
    if (isForcedWinMove(board, placedCards, opponentNextCard, cpuNextCard)) {
      score += 500000
    }
  }

  const directions = [
    { dx: 1, dy: 0, name: 'horizontal' },
    { dx: 0, dy: 1, name: 'vertical' },
    { dx: 1, dy: 1, name: 'diagonal' },
    { dx: 1, dy: -1, name: 'diagonal' }
  ]

  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const cell = board[y][x]
      if (!cell.occupied || !cell.stone) continue

      const color = cell.stone.color

      for (const { dx, dy, name } of directions) {
        // 始点チェック：逆方向 (x - dx, y - dy) が同じ色なら、本セルからの探索は重複のためスキップ
        const px = x - dx
        const py = y - dy
        if (px >= 0 && px < WIDTH && py >= 0 && py < HEIGHT && board[py][px].occupied && board[py][px].stone?.color === color) {
          continue
        }

        let count = 1
        const lineCells: { x: number; y: number; cardId?: string }[] = [{ x, y, cardId: cell.stone.cardId }]

        // 正方向に連続する同色石をカウント
        let nx = x + dx
        let ny = y + dy
        while (nx >= 0 && nx < WIDTH && ny >= 0 && ny < HEIGHT && board[ny][nx].occupied && board[ny][nx].stone?.color === color) {
          count++
          lineCells.push({ x: nx, y: ny, cardId: board[ny][nx].stone?.cardId })
          nx += dx
          ny += dy
        }

        // 5連以上（即勝利）
        if (count >= 5) {
          score += 100000
          continue
        }

        // 開き端数 (openEnds: 0, 1, 2)
        let openEnds = 0
        if (nx >= 0 && nx < WIDTH && ny >= 0 && ny < HEIGHT && !board[ny][nx].occupied) {
          openEnds++
        }
        if (px >= 0 && px < WIDTH && py >= 0 && py < HEIGHT && !board[py][px].occupied) {
          openEnds++
        }

        // 両端ブロック（openEnds === 0）で5連完成不可能な場合はスコア0
        if (openEnds === 0) {
          continue
        }

        // ネクストカードの保有状況チェック
        const oppHasAny = cardHasColor(opponentNextCard, color)
        const cpuHasAny = cardHasColor(cpuNextCard, color)
        const oppHasMono = isMonoColorCard(opponentNextCard, color)
        const cpuHasMono = isMonoColorCard(cpuNextCard, color)

        let baseScore = 0

        if (name === 'vertical') {
          // ── 縦ラインの評価 ──
          if (count === 4) {
            // 同色カード2枚を使った4連か判定（4マス全て同色カードで埋まっているか）
            const monoCardCount = lineCells.filter(c => isPlacedMonoColorCard(c.cardId, color, placedCards)).length
            if (monoCardCount === 4) {
              if (oppHasAny && cpuHasAny) baseScore = -10000
              else if (!oppHasAny && cpuHasAny) baseScore = 3000
              else if (oppHasAny && !cpuHasAny) baseScore = -10000
              else baseScore = -500
            }
          } else if (count === 3) {
            // 同色カード1枚（2マス）＋異色カード1枚（1マス）の3連か判定
            const monoCardCount = lineCells.filter(c => isPlacedMonoColorCard(c.cardId, color, placedCards)).length
            if (monoCardCount === 2) {
              // 縦3連はNextが「同色カード（2マス同色）」であるかに限定して判定
              if (oppHasMono && cpuHasMono) baseScore = -10000
              else if (!oppHasMono && cpuHasMono) baseScore = 3000
              else if (oppHasMono && !cpuHasMono) baseScore = -10000
              else baseScore = -1000
            }
          }
        } else {
          // ── 横・斜めラインの評価 ──
          if (count === 4) {
            if (oppHasAny && cpuHasAny) baseScore = -10000
            else if (!oppHasAny && cpuHasAny) baseScore = 3000
            else if (oppHasAny && !cpuHasAny) baseScore = -10000
            else baseScore = -500
          } else if (count === 3) {
            if (oppHasAny && cpuHasAny) baseScore = 30
            else if (!oppHasAny && cpuHasAny) baseScore = 30
            else if (oppHasAny && !cpuHasAny) baseScore = -100
            else baseScore = 10
          } else if (count === 2) {
            baseScore = 1
          }
        }

        // 倍率補正
        let multiplier = 1.0
        if (openEnds === 2) {
          multiplier = (name === 'diagonal') ? 1.5 : 2.0
        }

        score += baseScore * multiplier
      }
    }
  }

  return score
}

// ─── 即勝ち探索（重複・冗長回転の排除・正規化付き） ─────────────────────────

function findWinningCombinations(
  board: Board,
  cardData: CardData,
  placedCards: Card[]
): WinningCombination[] {
  const validCells = getValidPlacementCells(board)
  const winningCombinations: WinningCombination[] = []

  // ── A. 配置前時点で既存カード単体の回転だけで勝利できるかチェック ──
  // （配置場所に関係ない「純粋な回転単体勝利」は各カード1手のみ登録して配置マス数分の水増しを防止）
  const pureRotateWins: string[] = []
  for (const card of placedCards) {
    const tempBoard = cloneBoard(board)
    tempBoard[card.y][card.x].stone = { color: card.bottomColor, cardId: card.id }
    tempBoard[card.y + 1][card.x].stone = { color: card.topColor, cardId: card.id }
    const win = checkWinAfterUpdate(tempBoard, getUpdatedCellsForCard(card))
    if (win.win) {
      pureRotateWins.push(card.id)
    }
  }

  // 単体回転で勝てるカードがある場合、代表として任意の1マス（validCells[0]）と組み合わせた手を1手だけ登録
  for (const cardId of pureRotateWins) {
    if (validCells.length > 0) {
      winningCombinations.push({
        x: validCells[0].x,
        y: validCells[0].y,
        rotateCardId: cardId,
      })
    }
  }

  // ── B. 各配置マスについて、「配置のみ」または「配置＋回転の相乗効果」による勝利を探索 ──
  for (const cell of validCells) {
    // 仮想配置した盤面を作成
    const tempBoardAfterPlace = cloneBoard(board)
    tempBoardAfterPlace[cell.y][cell.x].occupied = true
    tempBoardAfterPlace[cell.y][cell.x].stone = { color: cardData.topColor, cardId: cardData.id }
    tempBoardAfterPlace[cell.y + 1][cell.x].occupied = true
    tempBoardAfterPlace[cell.y + 1][cell.x].stone = { color: cardData.bottomColor, cardId: cardData.id }

    const placedCardObj: Card = { ...cardData, x: cell.x, y: cell.y, isRotated: false }
    const updatedCellsAfterPlace = getUpdatedCellsForCard(placedCardObj)

    // STEP 1: 設置のみで勝てるかチェック
    const winByPlaceOnly = checkWinAfterUpdate(tempBoardAfterPlace, updatedCellsAfterPlace)
    if (winByPlaceOnly.win) {
      // 設置だけで勝てるため、冗長な回転を除外して「回転なし」のみ登録
      winningCombinations.push({ x: cell.x, y: cell.y, rotateCardId: null })
      continue
    }

    // STEP 2: 新しく設置したカードの回転で勝てるかチェック
    const tempBoardAfterNewRotate = cloneBoard(tempBoardAfterPlace)
    tempBoardAfterNewRotate[cell.y][cell.x].stone = { color: cardData.bottomColor, cardId: cardData.id }
    tempBoardAfterNewRotate[cell.y + 1][cell.x].stone = { color: cardData.topColor, cardId: cardData.id }
    const winByNewRotate = checkWinAfterUpdate(tempBoardAfterNewRotate, updatedCellsAfterPlace)
    if (winByNewRotate.win) {
      winningCombinations.push({ x: cell.x, y: cell.y, rotateCardId: 'NEW_CARD' })
    }

    // STEP 3: 既存カードの回転で勝てるかチェック（ただし A で登録済みの純粋単体回転手は除く）
    for (const card of placedCards) {
      if (pureRotateWins.includes(card.id)) continue

      const tempBoardAfterExistRotate = cloneBoard(tempBoardAfterPlace)
      tempBoardAfterExistRotate[card.y][card.x].stone = { color: card.bottomColor, cardId: card.id }
      tempBoardAfterExistRotate[card.y + 1][card.x].stone = { color: card.topColor, cardId: card.id }

      const updatedCellsForExistRotate = getUpdatedCellsForCard(card)
      const winByExistRotate = checkWinAfterUpdate(tempBoardAfterExistRotate, updatedCellsForExistRotate)

      if (winByExistRotate.win) {
        winningCombinations.push({ x: cell.x, y: cell.y, rotateCardId: card.id })
      }
    }
  }

  return winningCombinations
}

// ─── 配置思考ロジック ────────────────────────────────────────────────────────

export function pickCpuPlace(
  board: Board,
  cardData: CardData,
  difficulty: CpuDifficulty = 'level3',
  placedCards: Card[] = [],
  nextCards: CardData[] = []
): CpuPlaceDecision | null {
  clearCpuComboReservation()

  const validCells = getValidPlacementCells(board)
  if (validCells.length === 0) return null

  // レベル1: 完全ランダム
  if (difficulty === 'level1') {
    const chosen = pickRandom(validCells)
    return { x: chosen.x, y: chosen.y }
  }

  // 1手内コンボ（配置＋回転）即勝ち候補の探索
  const winningCombinations = findWinningCombinations(board, cardData, placedCards)

  // 難易度に応じた即勝ち選択確率
  let winChoiceChance = 0
  if (difficulty === 'level2') winChoiceChance = 0.2
  else if (difficulty === 'level3') winChoiceChance = 0.5
  else if (difficulty === 'level4') winChoiceChance = 0.8
  else if (difficulty === 'level5' || difficulty === 'level6') winChoiceChance = 1.0

  if (winningCombinations.length > 0) {
    // 候補ごとに確率判定を実施
    const acceptedCombinations = winningCombinations.filter(() => Math.random() < winChoiceChance)
    if (acceptedCombinations.length > 0) {
      const chosen = pickRandom(acceptedCombinations)
      // コンボで必要な回転手を予約
      reservedComboRotateCardId = chosen.rotateCardId
      isComboReserved = true
      return { x: chosen.x, y: chosen.y }
    }
  }

  // ─── レベル6 (God): 段階的優先順位スクリーニング構造 ───
  if (difficulty === 'level6') {
    // 【第1優先】 1手即勝ち選択 (100%確定選択)
    if (winningCombinations.length > 0) {
      const chosen = pickRandom(winningCombinations)
      reservedComboRotateCardId = chosen.rotateCardId
      isComboReserved = true
      return { x: chosen.x, y: chosen.y }
    }

    // 全「配置＋回転」の手候補リストを生成
    type MoveCandidate = {
      x: number
      y: number
      rotateCardId: string | null
      tempBoard: Board
      currentPlacedCards: Card[]
    }

    const allMoves: MoveCandidate[] = []
    const rotateOptions: (string | null)[] = [null, 'NEW_CARD', ...placedCards.map(c => c.id)]

    for (const cell of validCells) {
      const tempBoardAfterPlace = cloneBoard(board)
      tempBoardAfterPlace[cell.y][cell.x].occupied = true
      tempBoardAfterPlace[cell.y][cell.x].stone = { color: cardData.topColor, cardId: cardData.id }
      tempBoardAfterPlace[cell.y + 1][cell.x].occupied = true
      tempBoardAfterPlace[cell.y + 1][cell.x].stone = { color: cardData.bottomColor, cardId: cardData.id }

      const newPlacedCard: Card = { ...cardData, x: cell.x, y: cell.y, isRotated: false }

      for (const rotOpt of rotateOptions) {
        const tempBoard = cloneBoard(tempBoardAfterPlace)
        let currentPlacedCards = [...placedCards, newPlacedCard]

        if (rotOpt === 'NEW_CARD') {
          tempBoard[cell.y][cell.x].stone = { color: cardData.bottomColor, cardId: cardData.id }
          tempBoard[cell.y + 1][cell.x].stone = { color: cardData.topColor, cardId: cardData.id }
          currentPlacedCards = [...placedCards, { ...newPlacedCard, isRotated: true, topColor: cardData.bottomColor, bottomColor: cardData.topColor }]
        } else if (rotOpt !== null) {
          const card = placedCards.find(c => c.id === rotOpt)
          if (card) {
            tempBoard[card.y][card.x].stone = { color: card.bottomColor, cardId: card.id }
            tempBoard[card.y + 1][card.x].stone = { color: card.topColor, cardId: card.id }
            currentPlacedCards = [...placedCards.map(c => c.id === rotOpt ? { ...c, isRotated: !c.isRotated, topColor: c.bottomColor, bottomColor: c.topColor } : c), newPlacedCard]
          }
        }

        allMoves.push({
          x: cell.x,
          y: cell.y,
          rotateCardId: rotOpt,
          tempBoard,
          currentPlacedCards
        })
      }
    }

    const opponentNextCard = nextCards[1]
    const cpuNextCard = nextCards[2]

    // 【第2優先】 自滅手 (相手即勝ち) の100%完全排除
    let safeMoves = allMoves.filter(move => {
      const maxChain = getMaxChainCount(move.tempBoard)
      if (maxChain >= 3 && canOpponentWinNextTurn(move.tempBoard, move.currentPlacedCards, opponentNextCard)) {
        return false // 自滅手を完全除外
      }
      return true
    })

    // 全候補が自滅手になってしまう絶望的盤面の場合のみフォールバック
    if (safeMoves.length === 0) {
      safeMoves = allMoves
    }

    // 【第3優先】 防衛不能な確定勝利手 (Forced Win / ダブルリーチ) 探索
    let forcedWinMoves: MoveCandidate[] = []
    if (opponentNextCard && cpuNextCard) {
      forcedWinMoves = safeMoves.filter(move => {
        const maxChain = getMaxChainCount(move.tempBoard)
        if (maxChain >= 3) {
          return isForcedWinMove(move.tempBoard, move.currentPlacedCards, opponentNextCard, cpuNextCard)
        }
        return false
      })
    }

    // 確定勝利手があれば確定勝利手に絞り込み、無ければ safeMoves を対象にする
    const candidateMoves = forcedWinMoves.length > 0 ? forcedWinMoves : safeMoves

    // 【第4優先】 盤面評価関数による比較＆最良手選定 (複数同点時適用)
    let bestScore = -Infinity
    let bestCandidates: MoveCandidate[] = []

    for (const move of candidateMoves) {
      const score = evaluateBoard(move.tempBoard, difficulty, nextCards, move.currentPlacedCards)
      if (score > bestScore) {
        bestScore = score
        bestCandidates = [move]
      } else if (score === bestScore) {
        bestCandidates.push(move)
      }
    }

    if (bestCandidates.length > 0) {
      const chosen = pickRandom(bestCandidates)
      reservedComboRotateCardId = chosen.rotateCardId
      isComboReserved = true
      return { x: chosen.x, y: chosen.y }
    }
  }

  // ─── レベル5: 自滅手完全排除 ＋ 盤面評価関数による最良手探索 ───
  if (difficulty === 'level5') {
    const opponentNextCard5 = nextCards[1]

    type MoveCandidate5 = {
      x: number
      y: number
      rotateCardId: string | null
      tempBoard: Board
      currentPlacedCards: Card[]
    }

    const allMoves5: MoveCandidate5[] = []
    const rotateOptions5: (string | null)[] = [null, 'NEW_CARD', ...placedCards.map(c => c.id)]

    for (const cell of validCells) {
      const tempBoardAfterPlace5 = cloneBoard(board)
      tempBoardAfterPlace5[cell.y][cell.x].occupied = true
      tempBoardAfterPlace5[cell.y][cell.x].stone = { color: cardData.topColor, cardId: cardData.id }
      tempBoardAfterPlace5[cell.y + 1][cell.x].occupied = true
      tempBoardAfterPlace5[cell.y + 1][cell.x].stone = { color: cardData.bottomColor, cardId: cardData.id }

      const newPlacedCard5: Card = { ...cardData, x: cell.x, y: cell.y, isRotated: false }

      for (const rotOpt of rotateOptions5) {
        const tempBoard5 = cloneBoard(tempBoardAfterPlace5)
        let currentPlacedCards5 = [...placedCards, newPlacedCard5]

        if (rotOpt === 'NEW_CARD') {
          tempBoard5[cell.y][cell.x].stone = { color: cardData.bottomColor, cardId: cardData.id }
          tempBoard5[cell.y + 1][cell.x].stone = { color: cardData.topColor, cardId: cardData.id }
          currentPlacedCards5 = [...placedCards, { ...newPlacedCard5, isRotated: true, topColor: cardData.bottomColor, bottomColor: cardData.topColor }]
        } else if (rotOpt !== null) {
          const card = placedCards.find(c => c.id === rotOpt)
          if (card) {
            tempBoard5[card.y][card.x].stone = { color: card.bottomColor, cardId: card.id }
            tempBoard5[card.y + 1][card.x].stone = { color: card.topColor, cardId: card.id }
            currentPlacedCards5 = [...placedCards.map(c => c.id === rotOpt ? { ...c, isRotated: !c.isRotated, topColor: c.bottomColor, bottomColor: c.topColor } : c), newPlacedCard5]
          }
        }

        allMoves5.push({ x: cell.x, y: cell.y, rotateCardId: rotOpt, tempBoard: tempBoard5, currentPlacedCards: currentPlacedCards5 })
      }
    }

    // 自滅手の完全排除（相手が次ターンに即勝ちできる手をフィルタリング）
    let safeMoves5 = allMoves5.filter(move => {
      const maxChain5 = getMaxChainCount(move.tempBoard)
      if (maxChain5 >= 3 && canOpponentWinNextTurn(move.tempBoard, move.currentPlacedCards, opponentNextCard5)) {
        return false
      }
      return true
    })

    // 全候補が自滅手になる絶望的局面ではフォールバック
    if (safeMoves5.length === 0) safeMoves5 = allMoves5

    // 盤面評価関数で最良手を選定
    let bestScore5 = -Infinity
    let bestCandidates5: MoveCandidate5[] = []

    for (const move of safeMoves5) {
      const score = evaluateBoard(move.tempBoard, difficulty, nextCards, move.currentPlacedCards)
      if (score > bestScore5) {
        bestScore5 = score
        bestCandidates5 = [move]
      } else if (score === bestScore5) {
        bestCandidates5.push(move)
      }
    }

    if (bestCandidates5.length > 0) {
      const chosen = pickRandom(bestCandidates5)
      reservedComboRotateCardId = chosen.rotateCardId
      isComboReserved = true
      return { x: chosen.x, y: chosen.y }
    }
  }

  // レベル3: ランダム配置 ＋ ランダム回転（即勝ち手を選ばなかった場合）
  if (difficulty === 'level3') {
    const chosen = pickRandom(validCells)
    if (placedCards.length > 0 && Math.random() < 0.5) {
      reservedComboRotateCardId = pickRandom(placedCards).id
    } else {
      reservedComboRotateCardId = null
    }
    isComboReserved = true
    return { x: chosen.x, y: chosen.y }
  }

  // 即勝ち手を選ばない、または即勝ち手が無い場合 (レベル2)
  if (difficulty === 'level2') {
    const chosen = pickRandom(validCells)
    if (placedCards.length > 0 && Math.random() < 0.5) {
      reservedComboRotateCardId = pickRandom(placedCards).id
    } else {
      reservedComboRotateCardId = null
    }
    isComboReserved = true
    return { x: chosen.x, y: chosen.y }
  }

  // レベル4: 盤面評価関数による最良手（配置＋回転の組合せ）の選定（Next[2]なし）
  let bestScore = -Infinity
  let bestMoves: { x: number; y: number; rotateCardId: string | null }[] = []

  for (const cell of validCells) {
    const tempBoardAfterPlace = cloneBoard(board)
    tempBoardAfterPlace[cell.y][cell.x].occupied = true
    tempBoardAfterPlace[cell.y][cell.x].stone = { color: cardData.topColor, cardId: cardData.id }
    tempBoardAfterPlace[cell.y + 1][cell.x].occupied = true
    tempBoardAfterPlace[cell.y + 1][cell.x].stone = { color: cardData.bottomColor, cardId: cardData.id }

    const newPlacedCard: Card = { ...cardData, x: cell.x, y: cell.y, isRotated: false }

    // 回転の全選択肢（回転なし, 新カード回転, 各既存カード回転）
    const rotateOptions: (string | null)[] = [null, 'NEW_CARD', ...placedCards.map(c => c.id)]

    for (const rotOpt of rotateOptions) {
      const tempBoard = cloneBoard(tempBoardAfterPlace)
      let currentPlacedCards = [...placedCards, newPlacedCard]

      if (rotOpt === 'NEW_CARD') {
        tempBoard[cell.y][cell.x].stone = { color: cardData.bottomColor, cardId: cardData.id }
        tempBoard[cell.y + 1][cell.x].stone = { color: cardData.topColor, cardId: cardData.id }
        currentPlacedCards = [...placedCards, { ...newPlacedCard, isRotated: true, topColor: cardData.bottomColor, bottomColor: cardData.topColor }]
      } else if (rotOpt !== null) {
        const card = placedCards.find(c => c.id === rotOpt)
        if (card) {
          tempBoard[card.y][card.x].stone = { color: card.bottomColor, cardId: card.id }
          tempBoard[card.y + 1][card.x].stone = { color: card.topColor, cardId: card.id }
          currentPlacedCards = [...placedCards.map(c => c.id === rotOpt ? { ...c, isRotated: !c.isRotated, topColor: c.bottomColor, bottomColor: c.topColor } : c), newPlacedCard]
        }
      }

      const score = evaluateBoard(tempBoard, difficulty, nextCards, currentPlacedCards)
      if (score > bestScore) {
        bestScore = score
        bestMoves = [{ x: cell.x, y: cell.y, rotateCardId: rotOpt }]
      } else if (score === bestScore) {
        bestMoves.push({ x: cell.x, y: cell.y, rotateCardId: rotOpt })
      }
    }
  }

  if (bestMoves.length > 0) {
    const chosen = pickRandom(bestMoves)
    reservedComboRotateCardId = chosen.rotateCardId
    isComboReserved = true
    return { x: chosen.x, y: chosen.y }
  }

  const chosen = pickRandom(validCells)
  return { x: chosen.x, y: chosen.y }
}

// ─── 回転思考ロジック ────────────────────────────────────────────────────────

export function pickCpuRotate(
  board: Board,
  placedCards: Card[],
  difficulty: CpuDifficulty = 'level3',
  latestPlacedCardId?: string | null
): CpuRotateDecision {
  // コンボ即勝ち手または配置フェーズでの決定手（セット予約）が予約されている場合
  if (isComboReserved) {
    const targetRotateId = reservedComboRotateCardId
    clearCpuComboReservation()

    if (targetRotateId === 'NEW_CARD') {
      if (latestPlacedCardId) {
        return { cardId: latestPlacedCardId }
      } else if (placedCards.length > 0) {
        return { cardId: placedCards[placedCards.length - 1].id }
      }
    } else if (targetRotateId !== null) {
      return { cardId: targetRotateId }
    } else {
      return { cardId: null }
    }
  }

  if (placedCards.length === 0) return { cardId: null }

  // レベル1: 完全ランダム (50%回転、50%スキップ)
  if (difficulty === 'level1') {
    if (Math.random() < 0.5) {
      const chosen = pickRandom(placedCards)
      return { cardId: chosen.id }
    }
    return { cardId: null }
  }

  return { cardId: null }
}

// 互換性のための既存 export (easyPickPlace, easyPickRotate)
export function easyPickPlace(board: Board, cardData: CardData): CpuPlaceDecision | null {
  return pickCpuPlace(board, cardData, 'level1')
}

export function easyPickRotate(board: Board, placedCards: Card[]): CpuRotateDecision {
  return pickCpuRotate(board, placedCards, 'level1')
}
