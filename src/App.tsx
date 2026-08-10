import React, { useState, useMemo, useRef, useEffect } from 'react'
import { BoardView } from './components/BoardView'
import { NextCardsView } from './components/NextCardsView'
import { HelpModal } from './components/HelpModal'
import { SettingsModal } from './components/SettingsModal'
import { TurnBanner } from './components/TurnBanner'
import { Confetti } from './components/Confetti'
import { CardFlyAnimation } from './components/CardFlyAnimation'
import { TitleScreen, GameMode, CpuDifficulty, TurnOrder } from './components/TitleScreen'
import { soundManager } from './utils/audio'
import {
  setupInitialGame,
  placeCard,
  checkWinAfterUpdate,
  checkDraw,
  getUpdatedCellsForCard,
  getValidPlacementCells,
  drawRandomCardData,
  pickCpuPlace,
  pickCpuRotate,
  WIDTH,
  HEIGHT,
  WIN_LENGTH,
  Card,
  CardData,
  Color,
  Player,
  LastActionInfo
} from './game'

const _initialGame = setupInitialGame()
const _initialGameState = (({ generateId: _, ...rest }) => rest)(_initialGame)
const _initialGenerateId = _initialGame.generateId

// history に保存するゲーム状態のスナップショット型
type GameSnapshot = Omit<ReturnType<typeof setupInitialGame>, 'generateId'>

// 「一手戻す」ボタンの表示設定（表示したい場合は true に変更してください）
const SHOW_UNDO_BUTTON = false

export default function App() {
  // ゲーム全体の状態
  const [game, setGame] = useState(() => _initialGameState)

  // ゲームモード・難易度・CPUプレイヤーサイド (1 or 2)・手番設定
  const [gameMode, setGameMode] = useState<GameMode | 'title'>('title')
  const [cpuDifficulty, setCpuDifficulty] = useState<CpuDifficulty>('level3')
  const [cpuPlayerSide, setCpuPlayerSide] = useState<Player>(2)
  const [turnOrderSetting, setTurnOrderSetting] = useState<TurnOrder>('first')

  // モーダル表示状態・音声状態
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isMuted, setIsMuted] = useState(soundManager.getIsMuted())
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isBgmPlaying, setIsBgmPlaying] = useState(soundManager.getIsBgmPlaying())

  // 石のテキスト（Ｒ・Ｇ・Ｂ）表示フラグ（デフォルト: false）
  const [showStoneText, setShowStoneText] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('pentacle_show_stone_text')
      return saved === 'true'
    } catch (_) {
      return false
    }
  })

  const handleToggleShowStoneText = (val: boolean) => {
    setShowStoneText(val)
    try {
      localStorage.setItem('pentacle_show_stone_text', String(val))
    } catch (_) {}
  }

  // カード設置・回転時の確認表示フラグ（デフォルト: true）
  const [confirmAction, setConfirmAction] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('pentacle_confirm_action')
      if (saved !== null) return saved === 'true'
      const legacySaved = localStorage.getItem('pentacle_confirm_rotate')
      return legacySaved === null ? true : legacySaved === 'true'
    } catch (_) {
      return true
    }
  })

  const handleToggleConfirmAction = (val: boolean) => {
    setConfirmAction(val)
    try {
      localStorage.setItem('pentacle_confirm_action', String(val))
      localStorage.setItem('pentacle_confirm_rotate', String(val))
    } catch (_) {}
  }

  // 直前アクション（設置・回転カード）のハイライト表示フラグ（デフォルト: false）
  const [showLastActionHighlight, setShowLastActionHighlight] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('pentacle_show_last_action_highlight')
      return saved === 'true'
    } catch (_) {
      return false
    }
  })

  const handleToggleShowLastActionHighlight = (val: boolean) => {
    setShowLastActionHighlight(val)
    try {
      localStorage.setItem('pentacle_show_last_action_highlight', String(val))
    } catch (_) {}
  }

  // カード配置アニメーション状態（初期配置 ＆ 毎ターンの配置演出共通）
  const [activeFly, setActiveFly] = useState<{
    cardData: CardData
    targetX: number
    targetY: number
    isInitial?: boolean
  } | null>(() => ({
    cardData: _initialGame.nextCards[0],
    targetX: _initialGame.initialCard.x,
    targetY: _initialGame.initialCard.y,
    isInitial: true
  }))

  // 初期配置用カードの参照
  const initialCardRef = useRef<Card>(_initialGame.initialCard)

  // iOSでページ全体がドラッグスクロールされないようにtouchmoveをグローバルに無効化（モーダル内は除外）
  useEffect(() => {
    const preventScroll = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null
      if (target && target.closest('.scrollable, [data-scrollable="true"]')) {
        return // モーダル内部などのスクロール可能要素内のタッチはスクロールを許可
      }
      e.preventDefault()
    }
    const handleFirstUserInteraction = () => {
      soundManager.ensureBgmStarted()
      setIsBgmPlaying(soundManager.getIsBgmPlaying())
    }

    document.addEventListener('touchmove', preventScroll, { passive: false })
    window.addEventListener('click', handleFirstUserInteraction, { once: true })
    window.addEventListener('touchstart', handleFirstUserInteraction, { once: true })
    window.addEventListener('pointerdown', handleFirstUserInteraction, { once: true })

    return () => {
      document.removeEventListener('touchmove', preventScroll)
      window.removeEventListener('click', handleFirstUserInteraction)
      window.removeEventListener('touchstart', handleFirstUserInteraction)
      window.removeEventListener('pointerdown', handleFirstUserInteraction)
    }
  }, [])

  // generateId は useRef で管理
  const generateIdRef = useRef<() => string>(_initialGenerateId)

  // ゲームの履歴スタック（「一手戻す」機能用）
  const [history, setHistory] = useState<GameSnapshot[]>([])

  // ターン終了まで隠しておく次のネクストカード
  const [pendingNextCard, setPendingNextCard] = useState<CardData | null>(null)

  // 回転フェーズで選択中のカードID
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null)
  // 設置フェーズで選択中のマス座標
  const [selectedPlacement, setSelectedPlacement] = useState<{ x: number; y: number } | null>(null)
  // 回転アニメーション実行中のカードID
  const [animatingRotateCardId, setAnimatingRotateCardId] = useState<string | null>(null)
  // confirmAction=ON 時：アニメーション後にプレビュー表示中のカードID（確定ボタンまで石の色を仮反転して表示）
  const [previewRotatedCardId, setPreviewRotatedCardId] = useState<string | null>(null)
  // confirmAction=ON 時：プレビュー解除時にリバートアニメーションを再生中のカードID（アニメーション間は入れ替え色を維持）
  const [revertingRotateCardId, setRevertingRotateCardId] = useState<string | null>(null)
  // confirmAction=ON 時：フライアニメーション後に盤面プレビュー表示中の配置情報（確定ボタンまで他のマスに移動可能）
  const [previewPlacement, setPreviewPlacement] = useState<{ x: number, y: number, cardData: CardData } | null>(null)

  // 現ターンで設置・回転されたカードID（手番終了時に lastAction へ反映）
  const [currentPlacedCardId, setCurrentPlacedCardId] = useState<string | null>(null)
  const [currentRotatedCardId, setCurrentRotatedCardId] = useState<string | null>(null)
  const currentPlacedCardIdRef = useRef<string | null>(null)
  const currentRotatedCardIdRef = useRef<string | null>(null)

  const updatePlacedCardId = (id: string | null) => {
    currentPlacedCardIdRef.current = id
    setCurrentPlacedCardId(id)
  }

  const updateRotatedCardId = (id: string | null) => {
    currentRotatedCardIdRef.current = id
    setCurrentRotatedCardId(id)
  }

  // CPUが思考中かどうか（UI ロック用）
  const [isCpuThinking, setIsCpuThinking] = useState(false)
  // useRef で二重起動を防ぐ（state だと setIsCpuThinking が再レンダーを起こし、
  // cleanup→再起動のループでタイマーがキャンセルされてしまうため）
  const cpuThinkingRef = useRef(false)

  // 履歴保存処理
  const saveHistory = () => {
    setHistory(prev => [...prev, JSON.parse(JSON.stringify(game))])
  }

  // 「一手戻す」処理
  const handleUndo = () => {
    if (history.length === 0) return
    soundManager.playUndo()
    const previousGame = history[history.length - 1]
    setHistory(prev => prev.slice(0, -1))
    setGame(previousGame)
    setSelectedCardId(null)
    setSelectedPlacement(null)
    setPreviewRotatedCardId(null)
    setRevertingRotateCardId(null)
    setPreviewPlacement(null)
    setPendingNextCard(null)
    updatePlacedCardId(null)
    updateRotatedCardId(null)
  }

  // ゲーム状態の分割
  const { board, nextCards, placedCards, gameState } = game

  // CPUのターンかどうか（プレイヤー操作の無効化判定）
  const isCpuTurn = gameMode === 'cpu' && gameState.currentPlayer === cpuPlayerSide
  const isPlayerDisabled = isCpuTurn || isCpuThinking

  // 配置可能マスを計算
  const validPlacements = useMemo(() => {
    if (gameState.phase !== 'place') return []
    return getValidPlacementCells(board)
  }, [board, gameState.phase])

  // confirmAction=ON 時の回転プレビュー＋リバート中＋配置プレビューをマージした表示用データ
  const displayBoard = useMemo(() => {
    let base = board

    // 回転プレビューおよびリバート中のカードの色を反転表示
    const swapIds = [previewRotatedCardId, revertingRotateCardId].filter(Boolean) as string[]
    for (const swapId of swapIds) {
      const card = placedCards.find(c => c.id === swapId)
      if (card) {
        base = base.map((row, ry) => row.map((cell, rx) => {
          if (!cell.occupied || !cell.stone) return cell
          if (cell.stone.cardId !== swapId) return cell
          const isTopCell = ry === card.y && rx === card.x
          const isBottomCell = ry === card.y + 1 && rx === card.x
          if (isTopCell) return { ...cell, stone: { ...cell.stone, color: card.bottomColor } }
          if (isBottomCell) return { ...cell, stone: { ...cell.stone, color: card.topColor } }
          return cell
        }))
      }
    }

    // 配置プレビュー：指定マスに仮の石を表示
    if (previewPlacement) {
      const { x, y, cardData } = previewPlacement
      base = base.map((row, ry) => row.map((cell, rx) => {
        if (ry === y && rx === x) return { ...cell, occupied: true, stone: { color: cardData.topColor, cardId: cardData.id } }
        if (ry === y + 1 && rx === x) return { ...cell, occupied: true, stone: { color: cardData.bottomColor, cardId: cardData.id } }
        return cell
      }))
    }

    return base
  }, [board, placedCards, previewRotatedCardId, revertingRotateCardId, previewPlacement])

  const displayPlacedCards = useMemo(() => {
    let cards = placedCards

    // 回転プレビューおよびリバート中のカードの色を反転表示
    const swapIds = [previewRotatedCardId, revertingRotateCardId].filter(Boolean) as string[]
    cards = cards.map(c => {
      if (!swapIds.includes(c.id)) return c
      return { ...c, topColor: c.bottomColor, bottomColor: c.topColor, isRotated: !c.isRotated }
    })

    // 配置プレビュー：仮カードを追加（枠表示のため）
    if (previewPlacement) {
      const { x, y, cardData } = previewPlacement
      const previewCard: Card = {
        ...cardData,
        x,
        y,
        isRotated: false
      }
      cards = [...cards, previewCard]
    }

    return cards
  }, [placedCards, previewRotatedCardId, revertingRotateCardId, previewPlacement])

  // 配置可能マスがタップされた時の処理（選択または直ちに配置）
  const handleCellClick = (x: number, y: number) => {
    if (gameState.phase !== 'place') return
    if (activeFly !== null) return // アニメーション進行中の重複タップを防止
    if (isPlayerDisabled) return // CPUのターン中・思考中はプレイヤー操作を無効化

    if (!confirmAction) {
      // 確認表示OFFの場合：タップした瞬間に即座に設置
      setSelectedPlacement(null)
      handlePlaceCard(x, y)
    } else {
      // 確認表示ONの場合：前のプレビューをリセットし、即フライアニメーション起動
      // （着弾後に handleFlyImpact が previewPlacement をセットして盤面にプレビュー表示）
      setPreviewPlacement(null)
      setSelectedPlacement({ x, y })
      handlePlaceCard(x, y)
    }
  }

  // 選択中のマスにカード配置を確定
  const handleConfirmPlace = () => {
    if (isPlayerDisabled) return
    if (activeFly !== null) return

    if (previewPlacement) {
      // プレビュー中の状態なら、すでにアニメーション済みなので直接確定処理へ
      handlePlaceCommit(previewPlacement.x, previewPlacement.y, previewPlacement.cardData)
      setPreviewPlacement(null)
      setSelectedPlacement(null)
      return
    }

    if (!selectedPlacement) return
    if (gameState.phase !== 'place') return
    const { x, y } = selectedPlacement
    setSelectedPlacement(null)
    handlePlaceCard(x, y)
  }

  // ユーザーが配置可能マスに実際にカードを配置する処理（アニメーションを起動）
  const handlePlaceCard = (x: number, y: number) => {
    if (gameState.phase !== 'place') return
    if (activeFly !== null) return // アニメーション進行中の重複タップを防止
    if (isPlayerDisabled) return // CPUのターン中・思考中はプレイヤー操作を無効化

    const currentCardData = nextCards[0]
    if (!currentCardData) return

    // アニメーションを起動
    setActiveFly({
      cardData: currentCardData,
      targetX: x,
      targetY: y,
      isInitial: false
    })
  }

  // アニメーションカードが盤面ターゲットに到着した時の着弾処理
  const handleFlyImpact = () => {
    if (!activeFly) return

    // ① 初期中央配置の場合
    if (activeFly.isInitial) {
      const cardToPlace = initialCardRef.current
      if (!cardToPlace) return

      const newBoard = board.map(row => row.map(cell => ({ ...cell })))
      const res = placeCard(newBoard, cardToPlace)

      if (res.ok) {
        const newPlacedCards = [cardToPlace]
        const drawnCard = drawRandomCardData(generateIdRef.current)
        setPendingNextCard(drawnCard) // 初期回転フェーズ終了まで隠す

        setGame({
          ...game,
          board: newBoard,
          placedCards: newPlacedCards,
          nextCards: nextCards.slice(1) // 先頭(NEXT1=initialCard)を消費するだけ
        })
      }
      return
    }

    // ② 通常の手番での配置の場合
    if (confirmAction && !isCpuTurn) {
      // confirmAction=ON かつプレイヤーのターン：ゲームstateを変更せず、プレビュー表示にセットするだけ
      // CPUのターンは confirmAction を無視して即座にコミット（プレビューループを防止）
      setPreviewPlacement({
        x: activeFly.targetX,
        y: activeFly.targetY,
        cardData: activeFly.cardData
      })
      return
    }

    // confirmAction=OFF：従来通り即座に確定
    handlePlaceCommit(activeFly.targetX, activeFly.targetY, activeFly.cardData)
  }

  // 配置を実際にゲームstateに反映する共通処理（confirmAction ON/OFF 共通）
  const handlePlaceCommit = (x: number, y: number, cardData: CardData) => {
    if (gameState.phase !== 'place') return

    saveHistory()

    const cardToPlace: Card = {
      ...cardData,
      x,
      y,
      isRotated: false
    }

    const newBoard = board.map(row => row.map(cell => ({ ...cell })))
    const res = placeCard(newBoard, cardToPlace)

    if (res.ok) {
      updatePlacedCardId(cardToPlace.id)
      const newPlacedCards = [...placedCards, cardToPlace]

      // 勝敗判定
      const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(cardToPlace))

      if (win.win) {
        soundManager.playWinFanfare()
        setGame({
          ...game,
          board: newBoard,
          placedCards: newPlacedCards,
          gameState: {
            ...gameState,
            phase: 'gameover',
            winner: gameState.currentPlayer,
            winningColor: win.color || null
          }
        })
      } else {
        // 配置後は回転フェーズへ移行。次のネクストはターン終了まで隠す
        const drawnCard = drawRandomCardData(generateIdRef.current)
        setPendingNextCard(drawnCard)
        setSelectedPlacement(null)
        setSelectedCardId(null)

        setGame({
          ...game,
          board: newBoard,
          placedCards: newPlacedCards,
          nextCards: nextCards.slice(1), // 先頭を消費するだけ（補充はターン終了時）
          gameState: {
            ...gameState,
            phase: 'rotate'
          }
        })
      }
    }
  }

  // ターン終了処理（回転スキップ時などの交代）
  const handleEndTurn = (
    updatedBoard = board,
    updatedPlaced = placedCards,
    overridePlacedId?: string | null,
    overrideRotatedId?: string | null
  ) => {
    // ターン終了時に隠していた次のネクストカードを補充する
    const newNextCards = pendingNextCard
      ? [...game.nextCards, pendingNextCard]
      : game.nextCards
    setPendingNextCard(null)
    setSelectedPlacement(null)
    setSelectedCardId(null)

    const pId = overridePlacedId !== undefined ? overridePlacedId : currentPlacedCardIdRef.current
    const rId = overrideRotatedId !== undefined ? overrideRotatedId : currentRotatedCardIdRef.current

    const lastActionInfo: LastActionInfo = {
      player: gameState.currentPlayer,
      placedCardId: pId,
      rotatedCardId: rId
    }

    updatePlacedCardId(null)
    updateRotatedCardId(null)

    const isDraw = checkDraw(updatedBoard)
    if (isDraw) {
      soundManager.playDraw()
      setGame({
        ...game,
        board: updatedBoard,
        placedCards: updatedPlaced,
        nextCards: newNextCards,
        gameState: {
          ...gameState,
          phase: 'gameover',
          winner: 'draw',
          winningColor: null,
          isDraw: true,
          lastAction: lastActionInfo
        }
      })
      return
    }

    setGame({
      ...game,
      board: updatedBoard,
      placedCards: updatedPlaced,
      nextCards: newNextCards,
      gameState: {
        currentPlayer: gameState.currentPlayer === 1 ? 2 : 1,
        phase: 'place',
        winner: null,
        winningColor: null,
        lastAction: lastActionInfo
      }
    })
  }

  // カード選択（回転フェーズ）
  const handleSelectCard = (cardId: string | null) => {
    if (gameState.phase !== 'rotate') return
    if (isPlayerDisabled) return // CPUのターン中・思考中はプレイヤー操作を無効化
    setSelectedPlacement(null) // 設置選択状態をクリア

    if (!confirmAction) {
      // 回転確認がオフの場合：カードタップ時に即座に回転アニメーション→回転確定してターン終了
      if (cardId) {
        if (animatingRotateCardId) return
        const card = placedCards.find(c => c.id === cardId)
        if (!card) return

        const cardToRotate = cardId
        setSelectedCardId(cardToRotate)
        setAnimatingRotateCardId(cardToRotate)
        soundManager.playRotateCard()

        setTimeout(() => {
          handleRotateCard(cardToRotate)
          setAnimatingRotateCardId(null)
          setSelectedCardId(null)
        }, 450)
      } else {
        setSelectedCardId(null)
      }
    } else {
      // 回転確認がオンの場合：タップ時にプレビューアニメーションを再生し、アニメーション後に石を反転表示して確定ボタンを待つ
      if (cardId) {
        if (animatingRotateCardId) return

        // 別カードに切り替える場合：前のプレビューカードにリバートアニメーションを再生
        const prevId = previewRotatedCardId
        if (prevId && prevId !== cardId) {
          // リバートアニメーション開始（入れ替え色を維持したままアニメーション）
          setRevertingRotateCardId(prevId)
          setTimeout(() => {
            setRevertingRotateCardId(null)
          }, 450)
        }

        // プレビューをリセットして新カードの前向アニメーションを開始（リバートと同時並行）
        setPreviewRotatedCardId(null)
        soundManager.playRotateCard()
        setSelectedCardId(cardId)
        setAnimatingRotateCardId(cardId)
        setTimeout(() => {
          setAnimatingRotateCardId(null)
          setPreviewRotatedCardId(cardId)
        }, 450)
      } else {
        // 選択解除（nullタップ）：プレビュー中ならリバートアニメーションを再生
        const prevId = previewRotatedCardId
        if (prevId) {
          setRevertingRotateCardId(prevId)
          setTimeout(() => setRevertingRotateCardId(null), 450)
        }
        setSelectedCardId(null)
        setPreviewRotatedCardId(null)
      }
    }
  }

  // 選択中のカードを回転してターン終了
  const handleConfirmRotate = () => {
    if (animatingRotateCardId) return
    if (isPlayerDisabled) return // CPUのターン中・思考中はプレイヤー操作を無効化

    if (selectedCardId) {
      if (gameState.phase !== 'rotate') return
      const card = placedCards.find(c => c.id === selectedCardId)
      if (!card) return

      const cardToRotate = selectedCardId
      // confirmAction=ON時はプレビュー済みのため即座に確定（handleRotateCardがgame stateを更新）
      setPreviewRotatedCardId(null)
      handleRotateCard(cardToRotate)
      setAnimatingRotateCardId(null)
      setSelectedCardId(null)
    } else {
      soundManager.playClick()
      if (gameState.isInitialRotation) {
        handleSkipInitialRotation()
      } else {
        handleEndTurn()
      }
    }
  }

  const handleRotateCard = (cardId: string) => {
    if (gameState.phase !== 'rotate') return

    const card = placedCards.find(c => c.id === cardId)
    if (!card) return

    saveHistory()

    const newBoard = board.map(row => row.map(cell => ({ ...cell })))
    const updatedCard: Card = {
      ...card,
      topColor: card.bottomColor,
      bottomColor: card.topColor,
      isRotated: !card.isRotated
    }
    const top = newBoard[updatedCard.y][updatedCard.x]
    const bottom = newBoard[updatedCard.y + 1][updatedCard.x]
    if (top && bottom) {
      newBoard[updatedCard.y][updatedCard.x] = { ...top, stone: { color: updatedCard.topColor, cardId: updatedCard.id } }
      newBoard[updatedCard.y + 1][updatedCard.x] = { ...bottom, stone: { color: updatedCard.bottomColor, cardId: updatedCard.id } }
    }
    const newPlacedCards = placedCards.map(c => c.id === cardId ? updatedCard : c)

    const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(updatedCard))

    if (win.win) {
      soundManager.playWinFanfare()
      setGame({
        ...game,
        board: newBoard,
        placedCards: newPlacedCards,
        gameState: {
          ...gameState,
          phase: 'gameover',
          winner: gameState.currentPlayer,
          winningColor: win.color || null
        }
      })
    } else if (gameState.isInitialRotation) {
      // 初期回転完了 → プレイヤー2の配置フェーズへ。ここでネクスト補充
      const newNextCards = pendingNextCard
        ? [...game.nextCards, pendingNextCard]
        : game.nextCards
      setPendingNextCard(null)

      const lastActionInfo: LastActionInfo = {
        player: 1,
        placedCardId: initialCardRef.current.id,
        rotatedCardId: cardId
      }

      const isDraw = checkDraw(newBoard)
      if (isDraw) {
        soundManager.playDraw()
        setGame({
          ...game,
          board: newBoard,
          placedCards: newPlacedCards,
          nextCards: newNextCards,
          gameState: {
            ...gameState,
            phase: 'gameover',
            winner: 'draw',
            winningColor: null,
            isDraw: true,
            isInitialRotation: false,
            lastAction: lastActionInfo
          }
        })
        return
      }

      setGame({
        ...game,
        board: newBoard,
        placedCards: newPlacedCards,
        nextCards: newNextCards,
        gameState: {
          currentPlayer: 2,
          phase: 'place',
          winner: null,
          winningColor: null,
          isInitialRotation: false,
          lastAction: lastActionInfo
        }
      })
    } else {
      handleEndTurn(newBoard, newPlacedCards, undefined, cardId)
    }
  }

  // 初期回転フェーズをスキップ
  const handleSkipInitialRotation = () => {
    saveHistory()
    // スキップ時もネクスト補充を行う
    const newNextCards = pendingNextCard
      ? [...game.nextCards, pendingNextCard]
      : game.nextCards
    setPendingNextCard(null)

    const lastActionInfo: LastActionInfo = {
      player: 1,
      placedCardId: initialCardRef.current.id,
      rotatedCardId: null
    }

    const isDraw = checkDraw(board)
    if (isDraw) {
      soundManager.playDraw()
      setGame({
        ...game,
        nextCards: newNextCards,
        gameState: {
          ...gameState,
          phase: 'gameover',
          winner: 'draw',
          winningColor: null,
          isDraw: true,
          isInitialRotation: false,
          lastAction: lastActionInfo
        }
      })
      return
    }

    setGame({
      ...game,
      nextCards: newNextCards,
      gameState: {
        currentPlayer: 2,
        phase: 'place',
        winner: null,
        winningColor: null,
        isInitialRotation: false,
        lastAction: lastActionInfo
      }
    })
  }

  // リスタート（タイトルに戻らずそのままゲームをやり直す）
  const handleRestart = () => {
    soundManager.playReset()
    const fresh = setupInitialGame()
    const { generateId: freshGenId, initialCard: freshInitialCard, ...freshGameState } = fresh
    generateIdRef.current = freshGenId
    initialCardRef.current = freshInitialCard

    if (gameMode === 'cpu' && turnOrderSetting === 'random') {
      const effectiveOrder = Math.random() < 0.5 ? 'first' : 'second'
      setCpuPlayerSide(effectiveOrder === 'first' ? 2 : 1)
    }

    setGame({ initialCard: freshInitialCard, ...freshGameState })
    setHistory([])
    setPendingNextCard(null)
    setActiveFly({
      cardData: fresh.nextCards[0],
      targetX: freshInitialCard.x,
      targetY: freshInitialCard.y,
      isInitial: true
    })
  }

  // タイトルに戻る
  const handleGoToTitle = () => {
    soundManager.playReset()
    setGameMode('title')
    const fresh = setupInitialGame()
    const { generateId: freshGenId, initialCard: freshInitialCard, ...freshGameState } = fresh
    generateIdRef.current = freshGenId
    initialCardRef.current = freshInitialCard
    setGame({ initialCard: freshInitialCard, ...freshGameState })
    setHistory([])
    setPendingNextCard(null)
    setActiveFly({
      cardData: fresh.nextCards[0],
      targetX: freshInitialCard.x,
      targetY: freshInitialCard.y,
      isInitial: true
    })
  }

  // モード開始（タイトル画面から呼ばれる）
  const handleTitleStart = (mode: GameMode, difficulty?: CpuDifficulty, turnOrder: TurnOrder = 'first') => {
    setGameMode(mode)
    if (difficulty) setCpuDifficulty(difficulty)
    setTurnOrderSetting(turnOrder)

    if (mode === 'cpu') {
      const effectiveOrder = turnOrder === 'random'
        ? (Math.random() < 0.5 ? 'first' : 'second')
        : turnOrder
      setCpuPlayerSide(effectiveOrder === 'first' ? 2 : 1)
    }
  }

  // ─── CPU 自動実行 ──────────────────────────────────────────────────────
  // CPU対戦モードかつ CPU のターンになったら自動で動く
  useEffect(() => {
    // ガード条件
    if (gameMode !== 'cpu') return
    if (gameState.currentPlayer !== cpuPlayerSide) return
    if (gameState.phase === 'gameover') return
    if (activeFly !== null) return          // カードのフライアニメーション中は待つ
    if (cpuThinkingRef.current) return      // 既に思考タイマーが動いている

    // ── 配置フェーズ ──
    if (gameState.phase === 'place') {
      const currentCardData = nextCards[0]
      if (!currentCardData) return

      // Ref でフラグをセット（再レンダーを起こさない）
      cpuThinkingRef.current = true
      setIsCpuThinking(true)

      const thinkDelay = 200 + Math.random() * 200 // 0.2〜0.4秒に高速化
      const tid = setTimeout(() => {
        const decision = pickCpuPlace(board, currentCardData, cpuDifficulty, placedCards, nextCards)
        if (decision) {
          setActiveFly({
            cardData: currentCardData,
            targetX: decision.x,
            targetY: decision.y,
            isInitial: false
          })
        }
        cpuThinkingRef.current = false
        setIsCpuThinking(false)
      }, thinkDelay)

      // cleanup: コンポーネントがアンマウントされたときだけキャンセル
      // （依存配列は変化させないので通常は呼ばれない）
      return () => {
        clearTimeout(tid)
        cpuThinkingRef.current = false
      }
    }

    // ── 回転フェーズ ──
    if (gameState.phase === 'rotate') {
      cpuThinkingRef.current = true
      setIsCpuThinking(true)

      const thinkDelay = 150 + Math.random() * 150 // 0.15〜0.3秒に高速化

      // 回転フェーズ用: state を直接計算して setGame する（クロージャ問題を避ける）
      // ※ handleRotateCard / handleEndTurn は関数ごと古いクロージャになるため直接使えない
      const tid = setTimeout(() => {
        const cpuPlacedId = gameState.isInitialRotation
          ? (initialCardRef.current?.id || null)
          : currentPlacedCardIdRef.current

        const decision = pickCpuRotate(board, placedCards, cpuDifficulty, cpuPlacedId)
        const cpuSide = gameState.currentPlayer
        const nextSide = cpuSide === 1 ? 2 : 1

        if (decision.cardId) {
          const card = placedCards.find(c => c.id === decision.cardId)
          if (!card) {
            cpuThinkingRef.current = false
            setIsCpuThinking(false)
            return
          }

          setAnimatingRotateCardId(decision.cardId)
          soundManager.playRotateCard()

          setTimeout(() => {
            // 回転後の盤面・カードを計算
            const rotatedCard: Card = {
              ...card,
              topColor: card.bottomColor,
              bottomColor: card.topColor,
              isRotated: !card.isRotated
            }
            const newBoard = board.map(row => row.map(c => ({ ...c })))
            newBoard[rotatedCard.y][rotatedCard.x] = {
              ...newBoard[rotatedCard.y][rotatedCard.x],
              stone: { color: rotatedCard.topColor, cardId: rotatedCard.id }
            }
            newBoard[rotatedCard.y + 1][rotatedCard.x] = {
              ...newBoard[rotatedCard.y + 1][rotatedCard.x],
              stone: { color: rotatedCard.bottomColor, cardId: rotatedCard.id }
            }
            const newPlacedCards = placedCards.map(c =>
              c.id === decision.cardId ? rotatedCard : c
            )
            const win = checkWinAfterUpdate(newBoard, getUpdatedCellsForCard(rotatedCard))

            if (win.win) {
              soundManager.playWinFanfare()
              setGame(prev => ({
                ...prev,
                board: newBoard,
                placedCards: newPlacedCards,
                gameState: {
                  ...prev.gameState,
                  phase: 'gameover',
                  winner: cpuSide,
                  winningColor: win.color || null
                }
              }))
            } else {
              // ターン終了: 相手プレイヤーの配置フェーズへ
              const lastActionInfo: LastActionInfo = {
                player: cpuSide,
                placedCardId: cpuPlacedId,
                rotatedCardId: decision.cardId
              }

              setGame(prev => {
                const newNextCards = pendingNextCard
                  ? [...prev.nextCards, pendingNextCard]
                  : prev.nextCards

                return {
                  ...prev,
                  board: newBoard,
                  placedCards: newPlacedCards,
                  nextCards: newNextCards,
                  gameState: {
                    currentPlayer: nextSide,
                    phase: 'place' as const,
                    winner: null,
                    winningColor: null,
                    isInitialRotation: false,
                    lastAction: lastActionInfo
                  }
                }
              })
              setPendingNextCard(null)
              setSelectedPlacement(null)
              setSelectedCardId(null)
              updatePlacedCardId(null)
              updateRotatedCardId(null)
            }

            setAnimatingRotateCardId(null)
            cpuThinkingRef.current = false
            setIsCpuThinking(false)
          }, 450) // 回転アニメーション待ち
        } else {
          // 回転スキップ → ターン終了
          soundManager.playClick()
          const lastActionInfo: LastActionInfo = {
            player: cpuSide,
            placedCardId: cpuPlacedId,
            rotatedCardId: null
          }

          setGame(prev => {
            const newNextCards = pendingNextCard
              ? [...prev.nextCards, pendingNextCard]
              : prev.nextCards

            return {
              ...prev,
              nextCards: newNextCards,
              gameState: {
                currentPlayer: nextSide,
                phase: 'place' as const,
                winner: null,
                winningColor: null,
                isInitialRotation: false,
                lastAction: lastActionInfo
              }
            }
          })
          setPendingNextCard(null)
          setSelectedPlacement(null)
          setSelectedCardId(null)
          updatePlacedCardId(null)
          updateRotatedCardId(null)
          cpuThinkingRef.current = false
          setIsCpuThinking(false)
        }
      }, thinkDelay)

      return () => {
        clearTimeout(tid)
        cpuThinkingRef.current = false
      }
    }
  // 依存配列: currentPlayer と phase の変化だけをトリガーにする。
  // activeFly が null になった（アニメーション完了）後も再トリガーされるよう含める。
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameMode, gameState.currentPlayer, gameState.phase, activeFly, cpuPlayerSide])

  // 盤面にカードを配置できるマスが無くなった場合の自動引き分け判定
  useEffect(() => {
    if (gameState.phase === 'place' && checkDraw(board)) {
      soundManager.playDraw()
      setGame(prev => ({
        ...prev,
        gameState: {
          ...prev.gameState,
          phase: 'gameover',
          winner: 'draw',
          winningColor: null,
          isDraw: true
        }
      }))
    }
  }, [gameState.phase, board])

  // ミュート切り替え
  const handleToggleMute = () => {
    const muted = soundManager.toggleMute()
    setIsMuted(muted)
    setIsBgmPlaying(soundManager.getIsBgmPlaying())
  }

  // BGM トグル
  const handleToggleBgm = () => {
    soundManager.initContext()
    const playing = soundManager.toggleBgm()
    setIsBgmPlaying(playing)
  }

  // 色名の日本語ラベル
  const colorLabels: Record<Color, string> = {
    red: '赤',
    blue: '青',
    yellow: '黄'
  }

  // 難易度日本語
  const difficultyLabel: Record<CpuDifficulty, string> = {
    level1: 'レベル1 Easy',
    level2: 'レベル2 Casual',
    level3: 'レベル3 Normal',
    level4: 'レベル4 Hard',
    level5: 'レベル5 Master',
    level6: 'レベル6 God'
  }

  // CPU対戦時のプレイヤー名
  const player1Name = gameMode === 'cpu'
    ? (cpuPlayerSide === 1 ? 'CPU' : 'PLAYER')
    : 'PLAYER １'
  const player2Name = gameMode === 'cpu'
    ? (cpuPlayerSide === 2 ? 'CPU' : 'PLAYER')
    : 'PLAYER ２'
  const currentPlayerName = gameState.currentPlayer === 1 ? player1Name : player2Name

  return (
    <div className="app-container">
      {/* タイトル画面 */}
      {gameMode === 'title' && (
        <TitleScreen onStart={handleTitleStart} />
      )}
      {/* ネクスト1から盤面ターゲットセルへの移動アニメーション */}
      {activeFly && (
        <CardFlyAnimation
          key={`${activeFly.targetX}-${activeFly.targetY}-${activeFly.cardData.id}`}
          cardData={activeFly.cardData}
          targetX={activeFly.targetX}
          targetY={activeFly.targetY}
          onImpact={handleFlyImpact}
          onComplete={() => setActiveFly(null)}
          showStoneText={showStoneText}
        />
      )}

      {/* 勝利時の紙吹雪演出 */}
      {gameState.phase === 'gameover' && !gameState.isDraw && gameState.winner !== 'draw' && <Confetti />}

      {/* ターン交代時の通知バナー */}
      <TurnBanner
        currentPlayer={gameState.currentPlayer}
        phase={gameState.phase}
        playerName={currentPlayerName}
      />

      {/* ヘルプ & 設定 モーダル */}
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        showStoneText={showStoneText}
        onToggleShowStoneText={handleToggleShowStoneText}
        confirmAction={confirmAction}
        onToggleConfirmAction={handleToggleConfirmAction}
        showLastActionHighlight={showLastActionHighlight}
        onToggleShowLastActionHighlight={handleToggleShowLastActionHighlight}
      />

      {/* ヘッダー */}
      <header className="game-header" style={{ marginBottom: '16px', borderBottom: '1px solid #374151', paddingBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: '20px', color: '#f3f4f6', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>⭐</span> PENTACLE III
            </h1>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 10px',
                borderRadius: '12px',
                fontSize: '12px',
                fontWeight: 'bold',
                backgroundColor: gameMode === 'cpu' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                border: `1px solid ${gameMode === 'cpu' ? '#3b82f6' : '#10b981'}`,
                color: gameMode === 'cpu' ? '#93c5fd' : '#6ee7b7',
                boxShadow: gameMode === 'cpu' ? '0 0 10px rgba(59, 130, 246, 0.25)' : '0 0 10px rgba(16, 185, 129, 0.25)'
              }}
            >
              {gameMode === 'cpu'
                ? `🤖 CPU対戦 (${difficultyLabel[cpuDifficulty]})`
                : '👥 2人ローカル対戦'}
            </span>
          </div>
          <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#9ca3af' }}>
            {WIDTH} × {HEIGHT} 盤面 ｜ 9種カード ｜ 5連勝利
          </p>
        </div>

        {/* メニューボタン（PC用） */}
        <div style={{ position: 'relative' }}>
            <button
              id="pc-menu-btn"
              onClick={() => { soundManager.playClick(); setIsMenuOpen(v => !v) }}
              style={{
                padding: '8px 16px',
                fontSize: '14px',
                backgroundColor: isMenuOpen ? '#4b5563' : '#374151',
                color: '#ffffff',
                border: '1px solid #4b5563',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: isMenuOpen ? '0 0 12px rgba(255,255,255,0.1)' : 'none'
              }}
              title="メニューを開く"
            >
              <span style={{ fontSize: '16px' }}>☰</span>
              <span>メニュー</span>
            </button>

          {/* ドロップダウンメニュー */}
          {isMenuOpen && (
            <>
              {/* オーバーレイ（外クリックで閉じる） */}
              <div
                style={{ position: 'fixed', inset: 0, zIndex: 999 }}
                onClick={() => setIsMenuOpen(false)}
              />
              <div
                id="pc-menu-dropdown"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  zIndex: 1000,
                  backgroundColor: '#1f2937',
                  border: '1px solid #4b5563',
                  borderRadius: '12px',
                  boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                  minWidth: '200px',
                  overflow: 'hidden',
                  animation: 'menuDropDown 0.15s ease-out'
                }}
              >
                {/* BGM トグル */}
                <button
                  onClick={() => { handleToggleBgm() }}
                  disabled={isMuted}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    fontSize: '13px',
                    backgroundColor: 'transparent',
                    color: isMuted ? '#6b7280' : '#ffffff',
                    border: 'none',
                    borderBottom: '1px solid #374151',
                    cursor: isMuted ? 'not-allowed' : 'pointer',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    textAlign: 'left'
                  }}
                >
                  <span>{isBgmPlaying ? '⏸' : '🎵'}</span>
                  <span>{isBgmPlaying ? 'BGM 停止' : 'BGM 再生'}</span>
                </button>

                {/* SE ミュートトグル */}
                <button
                  onClick={() => { handleToggleMute() }}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    fontSize: '13px',
                    backgroundColor: 'transparent',
                    color: '#ffffff',
                    border: 'none',
                    borderBottom: '1px solid #374151',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    textAlign: 'left'
                  }}
                >
                  <span>{isMuted ? '🔇' : '🔊'}</span>
                  <span>{isMuted ? '消音中（タップで解除）' : 'SE ON（タップで消音）'}</span>
                </button>

                {/* ルール */}
                <button
                  onClick={() => { soundManager.playClick(); setIsMenuOpen(false); setIsHelpOpen(true) }}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    fontSize: '13px',
                    backgroundColor: 'transparent',
                    color: '#93c5fd',
                    border: 'none',
                    borderBottom: '1px solid #374151',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    textAlign: 'left'
                  }}
                >
                  <span>❓</span>
                  <span>ルール説明</span>
                </button>

                {/* 設定 */}
                <button
                  onClick={() => { soundManager.playClick(); setIsMenuOpen(false); setIsSettingsOpen(true) }}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    fontSize: '13px',
                    backgroundColor: 'transparent',
                    color: '#ffffff',
                    border: 'none',
                    borderBottom: '1px solid #374151',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    textAlign: 'left'
                  }}
                >
                  <span>⚙️</span>
                  <span>各種設定</span>
                </button>

                {/* リスタート */}
                <button
                  onClick={() => { setIsMenuOpen(false); handleRestart() }}
                  disabled={isCpuThinking}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    fontSize: '13px',
                    backgroundColor: 'transparent',
                    color: isCpuThinking ? '#6b7280' : '#fca5a5',
                    border: 'none',
                    borderBottom: '1px solid #374151',
                    cursor: isCpuThinking ? 'not-allowed' : 'pointer',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    textAlign: 'left',
                    opacity: isCpuThinking ? 0.5 : 1
                  }}
                >
                  <span>🔄</span>
                  <span>ゲームをリスタート</span>
                </button>

                {/* タイトルに戻る */}
                <button
                  onClick={() => { setIsMenuOpen(false); handleGoToTitle() }}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    fontSize: '13px',
                    backgroundColor: 'transparent',
                    color: '#f87171',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    textAlign: 'left'
                  }}
                >
                  <span>🏠</span>
                  <span>タイトルに戻る</span>
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      <div className="game-layout">
        {/* 盤面描画（メインコンテンツ） */}
        <div className="main-content">
          <BoardView
            board={displayBoard}
            phase={gameState.phase}
            validPlacements={validPlacements}
            placedCards={displayPlacedCards}
            selectedCardId={selectedCardId}
            selectedPlacement={selectedPlacement}
            animatingRotateCardId={animatingRotateCardId}
            revertingRotateCardId={revertingRotateCardId}
            onCellClick={handleCellClick}
            onSelectCard={handleSelectCard}
            showStoneText={showStoneText}
            isCpuTurn={isPlayerDisabled}
            lastAction={showLastActionHighlight ? gameState.lastAction : null}
          />
        </div>

        {/* 操作・状態（サイドバー） */}
        <div className="sidebar-content">
          {/* スマホ用上部グループ（ネクストカード表示 + スマホ用メニューボタン） */}
          <div className="mobile-top-group">
            <NextCardsView
              nextCards={nextCards}
              currentPlayer={gameState.currentPlayer}
              phase={gameState.phase}
              isInitialRotation={!!gameState.isInitialRotation}
              showStoneText={showStoneText}
            />

            {/* スマホ時のみ右上表示される対戦モードバッジ ＆ メニューボタン */}
            <div className="mobile-header-buttons" style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
              {/* メニューボタンの上に表示される対戦モードバッジ */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 8px',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontWeight: 'bold',
                  backgroundColor: gameMode === 'cpu' ? 'rgba(17, 24, 39, 0.85)' : 'rgba(17, 24, 39, 0.85)',
                  border: `1.5px solid ${gameMode === 'cpu' ? '#3b82f6' : '#10b981'}`,
                  color: gameMode === 'cpu' ? '#93c5fd' : '#6ee7b7',
                  boxShadow: gameMode === 'cpu' ? '0 0 10px rgba(59, 130, 246, 0.3)' : '0 0 10px rgba(16, 185, 129, 0.3)',
                  whiteSpace: 'nowrap',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)'
                }}
              >
                {gameMode === 'cpu'
                  ? `🤖 ${difficultyLabel[cpuDifficulty]}`
                  : '👥 2人対戦'}
              </div>

              <button
                id="mobile-menu-btn"
                onClick={() => { soundManager.playClick(); setIsMenuOpen(v => !v) }}
                className="mobile-header-btn mobile-header-btn-menu"
                title="メニューを開く"
              >
                <span style={{ fontSize: '16px' }}>☰</span>
                <span>メニュー</span>
              </button>

              {/* モバイル ドロップダウンメニュー */}
              {isMenuOpen && (
                <>
                  <div
                    style={{ position: 'fixed', inset: 0, zIndex: 999 }}
                    onClick={() => setIsMenuOpen(false)}
                  />
                  <div
                    id="mobile-menu-dropdown"
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      right: 0,
                      zIndex: 1000,
                      backgroundColor: 'rgba(17, 24, 39, 0.97)',
                      border: '1px solid #4b5563',
                      borderRadius: '12px',
                      boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
                      minWidth: '180px',
                      overflow: 'hidden',
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)',
                      animation: 'menuDropDown 0.15s ease-out'
                    }}
                  >
                    {/* BGM */}
                    <button
                      onClick={() => { handleToggleBgm() }}
                      disabled={isMuted}
                      style={{
                        width: '100%', padding: '11px 14px', fontSize: '12px',
                        backgroundColor: 'transparent', color: isMuted ? '#6b7280' : '#ffffff',
                        border: 'none', borderBottom: '1px solid #374151',
                        cursor: isMuted ? 'not-allowed' : 'pointer', fontWeight: 'bold',
                        display: 'flex', alignItems: 'center', gap: '8px'
                      }}
                    >
                      <span>{isBgmPlaying ? '⏸' : '🎵'}</span>
                      <span>{isBgmPlaying ? 'BGM 停止' : 'BGM 再生'}</span>
                    </button>
                    {/* SE */}
                    <button
                      onClick={() => { handleToggleMute() }}
                      style={{
                        width: '100%', padding: '11px 14px', fontSize: '12px',
                        backgroundColor: 'transparent', color: '#ffffff',
                        border: 'none', borderBottom: '1px solid #374151',
                        cursor: 'pointer', fontWeight: 'bold',
                        display: 'flex', alignItems: 'center', gap: '8px'
                      }}
                    >
                      <span>{isMuted ? '🔇' : '🔊'}</span>
                      <span>{isMuted ? '消音解除' : 'SE ON'}</span>
                    </button>
                    {/* ルール */}
                    <button
                      onClick={() => { soundManager.playClick(); setIsMenuOpen(false); setIsHelpOpen(true) }}
                      style={{
                        width: '100%', padding: '11px 14px', fontSize: '12px',
                        backgroundColor: 'transparent', color: '#93c5fd',
                        border: 'none', borderBottom: '1px solid #374151',
                        cursor: 'pointer', fontWeight: 'bold',
                        display: 'flex', alignItems: 'center', gap: '8px'
                      }}
                    >
                      <span>❓</span><span>ルール</span>
                    </button>
                    {/* 設定 */}
                    <button
                      onClick={() => { soundManager.playClick(); setIsMenuOpen(false); setIsSettingsOpen(true) }}
                      style={{
                        width: '100%', padding: '11px 14px', fontSize: '12px',
                        backgroundColor: 'transparent', color: '#ffffff',
                        border: 'none', borderBottom: '1px solid #374151',
                        cursor: 'pointer', fontWeight: 'bold',
                        display: 'flex', alignItems: 'center', gap: '8px'
                      }}
                    >
                      <span>⚙️</span><span>各種設定</span>
                    </button>
                    {/* リスタート */}
                    <button
                      onClick={() => { setIsMenuOpen(false); handleRestart() }}
                      disabled={isCpuThinking}
                      style={{
                        width: '100%', padding: '11px 14px', fontSize: '12px',
                        backgroundColor: 'transparent', color: isCpuThinking ? '#6b7280' : '#fca5a5',
                        border: 'none', borderBottom: '1px solid #374151',
                        cursor: isCpuThinking ? 'not-allowed' : 'pointer', fontWeight: 'bold',
                        display: 'flex', alignItems: 'center', gap: '8px',
                        opacity: isCpuThinking ? 0.5 : 1
                      }}
                    >
                      <span>🔄</span><span>ゲームをリスタート</span>
                    </button>
                    {/* タイトルへ */}
                    <button
                      onClick={() => { setIsMenuOpen(false); handleGoToTitle() }}
                      style={{
                        width: '100%', padding: '11px 14px', fontSize: '12px',
                        backgroundColor: 'transparent', color: '#f87171',
                        border: 'none', cursor: 'pointer', fontWeight: 'bold',
                        display: 'flex', alignItems: 'center', gap: '8px'
                      }}
                    >
                      <span>🏠</span><span>タイトルへ戻る</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* スマホ用下部グループ（手番・フェーズ表示 ＋ リスタート・一手戻すボタン） */}
          <div className="mobile-bottom-group">
            {/* 勝敗表示 */}
            {gameState.phase === 'gameover' && (
              <div
                className="glass-panel"
                style={{
                  backgroundColor: (gameState.isDraw || gameState.winner === 'draw') ? 'rgba(31, 41, 55, 0.95)' : 'rgba(20, 83, 45, 0.95)',
                  border: (gameState.isDraw || gameState.winner === 'draw') ? '2px solid #6b7280' : '2px solid #22c55e',
                  borderRadius: '12px',
                  padding: '14px',
                  textAlign: 'center',
                  color: '#ffffff',
                  pointerEvents: 'auto',
                  boxShadow: (gameState.isDraw || gameState.winner === 'draw') ? '0 0 20px rgba(107,114,128,0.4)' : '0 0 20px rgba(34,197,94,0.4)'
                }}
              >
                {(gameState.isDraw || gameState.winner === 'draw') ? (
                  <>
                    <h2 style={{ margin: '0 0 6px 0', color: '#9ca3af', fontSize: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                      🤝 引き分け！
                    </h2>
                    <p style={{ margin: '0 0 12px 0', color: '#d1d5db', fontSize: '13px' }}>
                      盤面にカードを設置できるマスがなくなりました。
                    </p>
                  </>
                ) : (
                  <>
                    <h2 style={{ margin: '0 0 6px 0', color: '#4ade80', fontSize: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                      🎉 {gameState.winner === 1 ? player1Name : player2Name} の勝利！
                    </h2>
                    <p style={{ margin: '0 0 12px 0', color: '#dcfce7', fontSize: '13px' }}>
                      【{colorLabels[gameState.winningColor || 'red']}】の色で{WIN_LENGTH}連が成立しました！
                    </p>
                  </>
                )}
                {/* 一手戻す ＆ リスタート（ゲームオーバー時） */}
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                  {SHOW_UNDO_BUTTON && (
                    <button
                      onClick={handleUndo}
                      disabled={history.length === 0}
                      style={{
                        padding: '8px 14px',
                        backgroundColor: history.length === 0 ? '#374151' : '#1e3a8a',
                        color: history.length === 0 ? '#9ca3af' : '#93c5fd',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        fontSize: '12px',
                        cursor: history.length === 0 ? 'not-allowed' : 'pointer'
                      }}
                    >
                      ↺ 一手戻す
                    </button>
                  )}
                  <button
                    onClick={handleRestart}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: '#16a34a',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontWeight: 'bold',
                      fontSize: '12px',
                      cursor: 'pointer',
                      boxShadow: '0 2px 8px rgba(22,163,74,0.4)'
                    }}
                  >
                    リスタート
                  </button>
                </div>
              </div>
            )}

            {/* 一手戻す（ゲーム中 フェーズ枠の外に表示） */}
            {gameState.phase !== 'gameover' && SHOW_UNDO_BUTTON && (
              <div className="phase-outer-actions" style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  onClick={handleUndo}
                  disabled={history.length === 0 || isCpuThinking}
                  className="phase-outer-btn"
                  style={{
                    padding: '5px 10px',
                    fontSize: '12px',
                    backgroundColor: (history.length === 0 || isCpuThinking) ? '#374151' : '#1e3a8a',
                    color: (history.length === 0 || isCpuThinking) ? '#6b7280' : '#93c5fd',
                    border: `1px solid ${(history.length === 0 || isCpuThinking) ? '#4b5563' : '#2563eb'}`,
                    borderRadius: '8px',
                    cursor: (history.length === 0 || isCpuThinking) ? 'not-allowed' : 'pointer',
                    fontWeight: 'bold',
                    display: 'flex', alignItems: 'center', gap: '4px'
                  }}
                  title="1手前の状態に戻します"
                >
                  ↺ 一手戻す
                </button>
              </div>
            )}

            {/* 手番・フェーズ表示 */}
            {gameState.phase !== 'gameover' && (
              <div
                className="mobile-turn-panel glass-panel"
                style={{
                  backgroundColor: gameState.currentPlayer === 1 ? 'rgba(30, 58, 138, 0.95)' : 'rgba(120, 53, 15, 0.95)',
                  border: `2px solid ${gameState.currentPlayer === 1 ? '#3b82f6' : '#f59e0b'}`,
                  borderRadius: '12px',
                  padding: '10px 14px'
                }}
              >
                {/* プレイヤー表示 ＋ フェーズ ＋ アクションボタン群 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'nowrap' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 1, minWidth: 0, flexWrap: 'nowrap' }}>
                    <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#ffffff', whiteSpace: 'nowrap' }}>
                      {currentPlayerName}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: 'bold', color: gameState.phase === 'place' ? '#60a5fa' : '#fbbf24', whiteSpace: 'nowrap' }}>
                      {gameState.isInitialRotation
                        ? '【初期回転】'
                        : gameState.phase === 'place'
                        ? '【設置】'
                        : '【回転】'}
                    </span>
                  </div>

                  {/* フェーズ枠内のアクション（なし - 枠外に移動済み） */}
                  <div />
                </div>

                {/* 説明文 */}
                <div style={{ marginTop: '6px', fontSize: '11px', color: '#d1d5db', lineHeight: '1.3' }}>
                  {gameState.isInitialRotation ? (
                    <span>初期カードを回転するか、スキップして進んでください。</span>
                  ) : gameState.phase === 'place' ? (
                    <span>
                      {confirmAction
                        ? previewPlacement
                          ? '設置プレビュー中。「カードを設置する」で確定、別のマスをタップすると選び直せます。'
                          : activeFly
                          ? '設置中...'
                          : '設置可能マスをタップすると設置をプレビューします。'
                        : '設置可能マスをタップしてカードを置きます。'}
                    </span>
                  ) : (
                    <span>
                      {confirmAction
                        ? selectedCardId
                          ? '回転を確認しました。「回転してターン終了」で確定します。'
                          : '盤面のカードをタップすると回転をプレビューします。確定ボタンで終了します。'
                        : '盤面のカードをタップすると回転してターン終了します。'}
                    </span>
                  )}
                </div>

                {/* 配置フェーズの確定ボタン（確認表示ON時のみ） */}
                {gameState.phase === 'place' && confirmAction && (
                  <div style={{ marginTop: '8px', textAlign: 'right' }}>
                    <button
                      onClick={handleConfirmPlace}
                      disabled={!previewPlacement || !!activeFly || isPlayerDisabled}
                      style={{
                        padding: '6px 12px',
                        fontSize: '12px',
                        backgroundColor: isPlayerDisabled || !previewPlacement ? '#374151' : '#16a34a',
                        color: isPlayerDisabled || !previewPlacement ? '#9ca3af' : '#ffffff',
                        border: (isPlayerDisabled || !previewPlacement) ? '1px solid #4b5563' : '2px solid #4ade80',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        cursor: (!previewPlacement || activeFly || isPlayerDisabled) ? 'not-allowed' : 'pointer',
                        opacity: (!previewPlacement || activeFly || isPlayerDisabled) ? 0.6 : 1,
                        boxShadow: (!isPlayerDisabled && previewPlacement)
                          ? '0 0 10px rgba(74,222,128,0.6)'
                          : '0 2px 4px rgba(0,0,0,0.2)'
                      }}
                    >
                      {activeFly ? '設置中...' : previewPlacement ? 'カードを設置する ➔' : '設置マスをタップしてください'}
                    </button>
                  </div>
                )}

                {/* 回転フェーズのボタン */}
                {gameState.phase === 'rotate' && (
                  <div style={{ marginTop: '8px', textAlign: 'right' }}>
                    <button
                      onClick={handleConfirmRotate}
                      disabled={!!animatingRotateCardId || isPlayerDisabled}
                      style={{
                        padding: '6px 12px',
                        fontSize: '12px',
                        backgroundColor: isPlayerDisabled ? '#374151' : (selectedCardId ? '#16a34a' : '#d97706'),
                        color: isPlayerDisabled ? '#6b7280' : '#ffffff',
                        border: isPlayerDisabled ? '1px solid #4b5563' : (selectedCardId ? '2px solid #4ade80' : 'none'),
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        cursor: (animatingRotateCardId || isPlayerDisabled) ? 'not-allowed' : 'pointer',
                        opacity: (animatingRotateCardId || isPlayerDisabled) ? 0.6 : 1,
                        boxShadow: (!isPlayerDisabled && selectedCardId)
                          ? '0 0 10px rgba(74,222,128,0.6)'
                          : '0 2px 4px rgba(0,0,0,0.2)'
                      }}
                    >
                      {animatingRotateCardId ? '回転中...' : selectedCardId ? '回転してターン終了 ➔' : '回転せずにターン終了 ➔'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
