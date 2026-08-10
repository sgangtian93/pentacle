import React, { useState, useRef } from 'react'
import type { Board, Color, Phase, Card, LastActionInfo } from '../game'
import { WIDTH, CELL_SIZE, CELL_GAP, BOARD_PAD, BOARD_MARGIN_TOP, ZOOM_DEFAULT, ZOOM_MIN, ZOOM_MAX, ZOOM_STEP, ZOOM_WHEEL_STEP, WIN_LENGTH } from '../game'

type Props = {
  board: Board
  phase: Phase
  validPlacements?: { x: number; y: number }[]
  placedCards?: Card[]
  selectedCardId?: string | null  // 回転フェーズで選択中のカードID
  selectedPlacement?: { x: number; y: number } | null // 設置フェーズで選択中のマス座標
  animatingRotateCardId?: string | null // 現在回転アニメーション実行中のカードID
  revertingRotateCardId?: string | null // リバートアニメーション実行中のカードID（別カード選択時に元のカードを戻す）
  onCellClick?: (x: number, y: number) => void
  onSelectCard?: (cardId: string | null) => void  // カード選択（nullで解除）
  showStoneText?: boolean
  isCpuTurn?: boolean
  lastAction?: LastActionInfo | null
}

/**
 * 色ごとの UI スタイル
 * - bg: 石の背景色
 * - text: 文字色
 * - label: 表示ラベル（赤/青/黄）
 */
const colorStyleMap: Record<Color, { bg: string; text: string; label: string }> = {
  red: { bg: '#ef4444', text: '#ffffff', label: 'Ｒ' },
  blue: { bg: '#3b82f6', text: '#ffffff', label: 'Ｂ' },
  yellow: { bg: '#f59e0b', text: '#ffffff', label: 'Ｙ' }
}

export const BoardView: React.FC<Props> = ({
  board,
  phase,
  validPlacements = [],
  placedCards = [],
  selectedCardId = null,
  selectedPlacement = null,
  animatingRotateCardId = null,
  revertingRotateCardId = null,
  onCellClick,
  onSelectCard,
  showStoneText = false,
  isCpuTurn = false,
  lastAction = null
}) => {
  // 配置フェーズ時に、マウスが乗っている「カードの基点位置」を記録
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null)
  // 回転フェーズ時に、マウスが乗っているカードのIDを記録
  const [hoverCardId, setHoverCardId] = useState<string | null>(null)

  // ズーム（拡大縮小）倍率（ZOOM_MIN〜ZOOM_MAX, デフォルトZOOM_DEFAULT倍）
  const [zoom, setZoom] = useState(ZOOM_DEFAULT)
  // 常に最新のzoom値を参照するためのRef（ピンチ計算で非同期更新の問題を回避）
  const zoomRef = useRef(ZOOM_DEFAULT)

  // スマホ判定（768px以下の場合はモバイルレイアウトに切り替え）
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768

  // ドラッグ移動（パン）位置の状態
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })

  // ドラッグスクロール用の参照と状態
  const containerRef = useRef<HTMLDivElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const dragInfo = useRef({
    startX: 0,
    startY: 0,
    initialPanX: 0,
    initialPanY: 0,
    hasMoved: false,
    pointerId: -1   // ドラッグ開始時に setPointerCapture するための ID
  })

  // ピンチズーム用のマルチタッチ管理
  const activePointers = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchSnapshot = useRef<{
    initialDist: number
    initialZoom: number
    initialCenter: { x: number; y: number }
    initialScrollLeft: number
    initialScrollTop: number
  } | null>(null)

  // ズーム変更処理（zoomRefも同時に更新する）
  const applyZoom = (newZoom: number) => {
    zoomRef.current = newZoom
    setZoom(newZoom)
  }
  const handleZoomIn = () => applyZoom(Math.min(ZOOM_MAX, Number((zoomRef.current + ZOOM_STEP).toFixed(2))))
  const handleZoomOut = () => applyZoom(Math.max(ZOOM_MIN, Number((zoomRef.current - ZOOM_STEP).toFixed(2))))
  const handleZoomReset = () => {
    applyZoom(ZOOM_DEFAULT)
    panRef.current = { x: 0, y: 0 }
    setPan({ x: 0, y: 0 })
  }

  // (x,y) がカードの基点として配置可能かどうか
  const isValidBase = (x: number, y: number) => {
    return validPlacements.some(p => p.x === x && p.y === y)
  }

  // (x,y) がカード配置可能領域（上マスまたは下マス）であるかを調べ、そのカードの基点座標（上マス）を返す
  const getPlacementBase = (x: number, y: number): { x: number; y: number } | null => {
    if (isValidBase(x, y)) return { x, y }
    if (y > 0 && isValidBase(x, y - 1)) return { x, y: y - 1 }
    return null
  }

  /**
   * ホバー中のカード配置位置の「上マス or 下マス」かどうか
   * カードは縦2マスなので、hoverPos.y と hoverPos.y+1 をハイライトする
   */
  const isHoveredPlacement = (x: number, y: number) => {
    if (!hoverPos) return false
    if (hoverPos.x !== x) return false
    return y === hoverPos.y || y === hoverPos.y + 1
  }

  const height = board.length  // 14
  const width = board[0]?.length ?? WIDTH  // WIDTH定数をフォールバックに使用

  // 2点間の距離計算
  // ピンチ操作の2点間の距離を取得
  const getPinchDistance = () => {
    const pts = Array.from(activePointers.current.values())
    if (pts.length < 2) return 0
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
  }

  // ピンチ操作の2点間の中心座標を取得
  const getPinchCenter = () => {
    const pts = Array.from(activePointers.current.values())
    if (pts.length < 2) return null
    return {
      x: (pts[0].x + pts[1].x) / 2,
      y: (pts[0].y + pts[1].y) / 2
    }
  }

  // ピンチ開始スナップショットを記録するヘルパー
  const takePinchSnapshot = (container: HTMLDivElement) => {
    const dist = getPinchDistance()
    const center = getPinchCenter()
    if (dist > 0 && center) {
      pinchSnapshot.current = {
        initialDist: dist,
        initialZoom: zoomRef.current, // 常に最新値を使用
        initialCenter: center,
        initialScrollLeft: container.scrollLeft,
        initialScrollTop: container.scrollTop
      }
    }
  }

  // コンテナ全体のドラッグ・ピンチ開始
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    const container = containerRef.current
    if (!container) return

    // 2本指タッチの場合はピンチズーム開始スナップショットを記録
    if (activePointers.current.size >= 2) {
      setIsDragging(false)
      takePinchSnapshot(container)
      return
    }

    // 左クリック（1本指）のみドラッグ対象
    if (e.button !== 0) return

    setIsDragging(true)
    dragInfo.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialPanX: panRef.current.x,
      initialPanY: panRef.current.y,
      hasMoved: false,
      pointerId: e.pointerId
    }
  }

  // ドラッグ中・ピンチ中
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointers.current.has(e.pointerId)) {
      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }

    // ピンチズーム処理
    if (activePointers.current.size >= 2 && pinchSnapshot.current && containerRef.current) {
      const snap = pinchSnapshot.current
      const currentDist = getPinchDistance()
      if (currentDist > 0 && snap.initialDist > 0) {
        const scaleRatio = currentDist / snap.initialDist
        const rawZoom = snap.initialZoom * scaleRatio
        const newZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(rawZoom * 100) / 100))

        if (Math.abs(newZoom - zoomRef.current) >= 0.01) {
          zoomRef.current = newZoom
          setZoom(newZoom)
        }
      }
      return
    }

    // 単一ポインタのドラッグ移動（パン）
    if (!isDragging) return

    const dx = e.clientX - dragInfo.current.startX
    const dy = e.clientY - dragInfo.current.startY

    // 4px以上の移動でドラッグと判定
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      if (!dragInfo.current.hasMoved) {
        try { containerRef.current?.setPointerCapture(dragInfo.current.pointerId) } catch (_) {}
      }
      dragInfo.current.hasMoved = true
    }

    if (dragInfo.current.hasMoved) {
      const newPanX = dragInfo.current.initialPanX + dx
      const newPanY = dragInfo.current.initialPanY + dy
      panRef.current = { x: newPanX, y: newPanY }
      setPan({ x: newPanX, y: newPanY })
    }
  }

  // ドラッグ・ピンチ終了
  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointers.current.delete(e.pointerId)

    const container = containerRef.current
    if (container) {
      try {
        container.releasePointerCapture(e.pointerId)
      } catch (_) {}
    }

    if (activePointers.current.size >= 2) {
      if (container) takePinchSnapshot(container)
      return
    }

    pinchSnapshot.current = null

    if (activePointers.current.size === 1) {
      const remainingEntry = Array.from(activePointers.current.entries())[0]
      if (remainingEntry && container) {
        const [remainingId, remainingPos] = remainingEntry
        setIsDragging(true)
        dragInfo.current = {
          startX: remainingPos.x,
          startY: remainingPos.y,
          initialPanX: panRef.current.x,
          initialPanY: panRef.current.y,
          hasMoved: false,
          pointerId: remainingId
        }
        try { container.setPointerCapture(remainingId) } catch (_) {}
      }
      return
    }

    setIsDragging(false)
  }

  // ホイールによるズーム操作
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      const delta = e.deltaY < 0 ? ZOOM_WHEEL_STEP : -ZOOM_WHEEL_STEP
      setZoom(z => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number((z + delta).toFixed(2)))))
    }
  }

  const zoomBtnStyle: React.CSSProperties = {
    padding: '4px 8px',
    fontSize: '12px',
    fontWeight: 'bold',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    color: '#1f2937',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(0,0,0,0.15)',
    userSelect: 'none'
  }

  // ===== 同色石の勝利ライン（WIN_LENGTH連以上）の検出とSVG描画 =====
  // ※ CELL_SIZE, CELL_GAP, BOARD_PAD, BOARD_MARGIN_TOP はtypes.tsで一元管理

  // 各セルの中心座標（スケール前の自然座標）
  // SVGはboard gridと同じ原点(top=marginTop)から描画するため、cellCyはBOARD_PADのみ加算
  const cellCx = (x: number) => BOARD_PAD + x * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2
  const cellCy = (y: number) => BOARD_PAD + y * (CELL_SIZE + CELL_GAP) + CELL_SIZE / 2

  // SVGの自然サイズ
  const svgNaturalWidth  = BOARD_PAD * 2 + width  * CELL_SIZE + (width  - 1) * CELL_GAP
  const svgNaturalHeight = BOARD_MARGIN_TOP + BOARD_PAD * 2 + height * CELL_SIZE + (height - 1) * CELL_GAP

  // 目立つ極太ライン＆ネオン発光色
  const winLineColors: Record<Color, { glow: string }> = {
    red:    { glow: '#ff2255' },
    blue:   { glow: '#3399ff' },
    yellow: { glow: '#ffcc00' }
  }

  // 試合終了時のみ、5連以上のラインを抽出
  const winningConnections: Array<{ x1: number; y1: number; x2: number; y2: number; color: Color }> = []

  if (phase === 'gameover') {
    const directions = [
      { dx: 1, dy: 0 },  // 横
      { dx: 0, dy: 1 },  // 縦
      { dx: 1, dy: 1 },  // 斜め ↘
      { dx: 1, dy: -1 }  // 斜め ↗
    ]

    // 既に探索・追加した直線上の連続マス対を記録して重複描画を防ぐ
    const addedEdges = new Set<string>()

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cell = board[y]?.[x]
        if (!cell?.occupied || !cell.stone) continue
        const color = cell.stone.color

        for (const { dx, dy } of directions) {
          // (x,y) を起点として + (dx,dy) 方向にどこまで伸びるか調べる
          let chain: { x: number; y: number }[] = [{ x, y }]
          let step = 1
          while (true) {
            const nx = x + dx * step
            const ny = y + dy * step
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              const nCell = board[ny]?.[nx]
              if (nCell?.occupied && nCell.stone?.color === color) {
                chain.push({ x: nx, y: ny })
                step++
                continue
              }
            }
            break
          }

          // (x,y) がこの直線方向における「最端」である場合のみ判定（途中からの重複判定を防止）
          const px = x - dx
          const py = y - dy
          const isStart = !(px >= 0 && px < width && py >= 0 && py < height && board[py]?.[px]?.occupied && board[py]?.[px]?.stone?.color === color)

          if (isStart && chain.length >= WIN_LENGTH) {
            // 5連以上揃っているラインの隣接するペアをエッジとして追加
            for (let i = 0; i < chain.length - 1; i++) {
              const p1 = chain[i]
              const p2 = chain[i + 1]
              const edgeKey = `${p1.x},${p1.y}-${p2.x},${p2.y}`
              if (!addedEdges.has(edgeKey)) {
                addedEdges.add(edgeKey)
                winningConnections.push({
                  x1: p1.x,
                  y1: p1.y,
                  x2: p2.x,
                  y2: p2.y,
                  color
                })
              }
            }
          }
        }
      }
    }
  }

  return (
    <div
      ref={containerRef}
      className={`drag-scroll-container ${isDragging ? 'dragging' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      style={{
        overflow: 'hidden',
        width: '100%',
        height: isMobile ? '100%' : '500px',
        maxHeight: '100%',
        borderRadius: '12px',
        boxSizing: 'border-box',
        touchAction: 'none', // ブラウザ標準のスクロールやピンチズームを無効化してドラッグを優先
        position: 'relative',
        backgroundColor: '#1f2937',
        border: '1px solid #374151',
        cursor: isDragging ? 'grabbing' : 'grab'
      }}
    >
      {/* ズーム操作用浮動コントロールボタン */}
      <div
        className="zoom-controls"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          top: '8px',
          left: '8px',
          zIndex: 50,
          display: 'flex',
          gap: '6px',
          pointerEvents: 'auto',
          width: 'fit-content'
        }}
      >
        <button onClick={handleZoomOut} style={zoomBtnStyle} title="盤面を縮小">
          🔍－
        </button>
        <button onClick={handleZoomReset} style={zoomBtnStyle} title="デフォルト(100%)に戻す">
          {Math.round((zoom / ZOOM_DEFAULT) * 100)}%
        </button>
        <button onClick={handleZoomIn} style={zoomBtnStyle} title="盤面を拡大">
          🔍＋
        </button>
      </div>


      {/* 盤面グリッド（変形：scale ＆ パン移動：translate） */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none'
        }}
      >
        <div
          className="board"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${width}, 36px)`,
            gridTemplateRows: `repeat(${height}, 36px)`,
            gap: '3px',
            backgroundColor: '#374151',
            padding: '8px',
            borderRadius: '8px',
            width: 'fit-content',
            userSelect: 'none',
            position: 'relative',
            pointerEvents: 'auto',
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isDragging ? 'none' : 'transform 0.05s ease-out',
            willChange: 'transform'
          }}
        >
          {board.map((row, y) =>
            row.map((cell, x) => {
              const placementBase = !isCpuTurn && phase === 'place' ? getPlacementBase(x, y) : null
              const isValidPlacementCell = Boolean(placementBase)
              const hovered = !isCpuTurn && phase === 'place' && !cell.occupied && isHoveredPlacement(x, y)
              const hasStone = cell.occupied && cell.stone
              const cardId = cell.stone?.cardId

              /**
               * セルの pointerup 時の処理
               * ドラッグで移動していない場合のみクリックとして処理する
               */
              const handleCellPointerUp = (e: React.PointerEvent) => {
                setHoverPos(null)
                setHoverCardId(null)
                if (dragInfo.current.hasMoved) return
                if (isCpuTurn) return
                e.preventDefault()

                if (phase === 'place' && placementBase && onCellClick) {
                  // 上下どちらのマスをタップしても基点(placementBase)の座標へ設置する
                  onCellClick(placementBase.x, placementBase.y)
                } else if (phase === 'rotate' && cardId && onSelectCard) {
                  // 同じカードを再クリックで選択解除、別カードは選択切り替え
                  onSelectCard(cardId === selectedCardId ? null : cardId)
                }
              }

              // 直前アクション（直前設置 / 直前回転）の判定
              const isLastPlaced = Boolean(lastAction && lastAction.placedCardId && cardId === lastAction.placedCardId)
              const isLastRotated = Boolean(lastAction && lastAction.rotatedCardId && cardId === lastAction.rotatedCardId)
              const isLastBoth = isLastPlaced && isLastRotated

              // セルの見た目（背景色・枠線・カーソル）
              let bg = '#1f2937'
              let border = '1px solid #4b5563'
              let cursor = 'default'

              const isSelectedPlacementCell = Boolean(
                !isCpuTurn &&
                selectedPlacement &&
                phase === 'place' &&
                !cell.occupied &&
                ((x === selectedPlacement.x && y === selectedPlacement.y) ||
                 (x === selectedPlacement.x && y === selectedPlacement.y + 1))
              )

              if (!isCpuTurn && phase === 'place') {
                if (isValidPlacementCell) {
                  cursor = 'pointer'
                }
                if (isSelectedPlacementCell) {
                  cursor = 'pointer'
                }
              } else if (!isCpuTurn && phase === 'rotate' && cardId) {
                cursor = 'pointer'
              }

              const isSelectedCard = phase === 'rotate' && cardId && cardId === selectedCardId
              const isRotatingCard = Boolean(cardId && (
                (animatingRotateCardId && cardId === animatingRotateCardId) ||
                (revertingRotateCardId && cardId === revertingRotateCardId)
              ))
              const targetCard = cardId ? placedCards.find(c => c.id === cardId) : null
              const isTopCell = Boolean(targetCard && targetCard.x === x && targetCard.y === y)
              const isTopCellOfSelectedCard = isSelectedCard && isTopCell

              const rotateAnimClass = isRotatingCard
                ? isTopCell
                  ? 'card-rotating-anim-top'
                  : 'card-rotating-anim-bottom'
                : ''

              return (
                <div
                  key={`${x}-${y}`}
                  id={`cell-${x}-${y}`}
                  className={`cell ${isSelectedPlacementCell ? 'placement-selected-glow' : ''} ${isSelectedCard ? 'card-selected-glow' : ''} ${isRotatingCard ? `card-rotating-flash ${rotateAnimClass}` : ''}`}
                  onPointerUp={handleCellPointerUp}
                  onMouseEnter={(e) => {
                    if ('pointerType' in e.nativeEvent && (e.nativeEvent as PointerEvent).pointerType === 'touch') return
                    if (!isCpuTurn && phase === 'place' && placementBase) {
                      setHoverPos(placementBase)
                    } else if (!isCpuTurn && phase === 'rotate' && cardId) {
                      setHoverCardId(cardId)
                    }
                  }}
                  onMouseLeave={() => {
                    setHoverPos(null)
                    setHoverCardId(null)
                  }}
                  style={{
                    width: '36px',
                    height: '36px',
                    backgroundColor: bg,
                    border,
                    borderRadius: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor,
                    position: 'relative',
                    boxSizing: 'border-box',
                    transition: 'background-color 0.15s ease, border-color 0.15s ease'
                  }}
                  role="button"
                  aria-label={`cell-${x}-${y}`}
                >
                  {/* 選択中のカードの中央に回転インジケーター（スピンリング＆🔄）を表示 */}
                  {isTopCellOfSelectedCard && !isRotatingCard && (
                    <div className="rotate-indicator-overlay" title="回転対象">
                      🔄
                    </div>
                  )}

                  {hasStone ? (
                    // 石がある場合 → 色付き丸を描画
                    <div
                      className={isRotatingCard ? rotateAnimClass : 'stone-pop-in'}
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        backgroundColor: colorStyleMap[cell.stone!.color].bg,
                        color: colorStyleMap[cell.stone!.color].text,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 'bold',
                        fontSize: '11px',
                        boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.3), 0 1px 2px rgba(0,0,0,0.2)'
                      }}
                    >
                      {showStoneText ? colorStyleMap[cell.stone!.color].label : ''}
                    </div>
                  ) : null}
                </div>
              )
            })
          )}

          {/* 直前アクション（設置・回転）の一体化カード枠 */}
          {lastAction && (
            placedCards.map(c => {
              const isPlaced = lastAction.placedCardId && c.id === lastAction.placedCardId
              const isRotated = lastAction.rotatedCardId && c.id === lastAction.rotatedCardId
              if (!isPlaced && !isRotated) return null

              const outlineClass = isPlaced && isRotated
                ? 'last-both-outline'
                : isPlaced
                ? 'last-placed-outline'
                : 'last-rotated-outline'

              return (
                <div
                  key={`last-action-outline-${c.id}`}
                  className={outlineClass}
                  style={{
                    left: `${BOARD_PAD + c.x * (CELL_SIZE + CELL_GAP)}px`,
                    top: `${BOARD_PAD + c.y * (CELL_SIZE + CELL_GAP)}px`,
                    width: `${CELL_SIZE}px`,
                    height: `${CELL_SIZE * 2 + CELL_GAP}px`
                  }}
                />
              )
            })
          )}

          {/* 設置フェーズ中の一体化カード枠（配置可能場所一覧） */}
          {!isCpuTurn && phase === 'place' && (
            validPlacements.map(p => {
              const isSelected = selectedPlacement && selectedPlacement.x === p.x && selectedPlacement.y === p.y
              const isHovered = hoverPos && hoverPos.x === p.x && hoverPos.y === p.y && !isSelected
              const outlineClass = isSelected
                ? 'placement-selected-outline'
                : isHovered
                ? 'placement-hover-outline'
                : 'placement-valid-outline'

              return (
                <div
                  key={`placement-outline-${p.x}-${p.y}`}
                  className={outlineClass}
                  style={{
                    left: `${BOARD_PAD + p.x * (CELL_SIZE + CELL_GAP)}px`,
                    top: `${BOARD_PAD + p.y * (CELL_SIZE + CELL_GAP)}px`,
                    width: `${CELL_SIZE}px`,
                    height: `${CELL_SIZE * 2 + CELL_GAP}px`
                  }}
                />
              )
            })
          )}

          {/* 一体化カード型オーバーレイ枠（常時表示：回転フェーズ時は選択・ホバー状態に応じて枠を変化） */}
          {placedCards.map(c => {
            const isRotatePhaseInteractive = !isCpuTurn && phase === 'rotate'
            const isSelected = isRotatePhaseInteractive && c.id === selectedCardId
            const isHovered = isRotatePhaseInteractive && c.id === hoverCardId && !isSelected
            const outlineClass = isSelected
              ? 'card-selected-outline'
              : isHovered
              ? 'card-hover-outline'
              : 'card-default-outline'

            return (
              <div
                key={`card-outline-${c.id}`}
                className={outlineClass}
                style={{
                  left: `${BOARD_PAD + c.x * (CELL_SIZE + CELL_GAP)}px`,
                  top: `${BOARD_PAD + c.y * (CELL_SIZE + CELL_GAP)}px`,
                  width: `${CELL_SIZE}px`,
                  height: `${CELL_SIZE * 2 + CELL_GAP}px`
                }}
              />
            )
          })}
          {/* 勝利ライン SVGオーバーレイ：board divの内側に置くことで
              transform: scale(zoom) を継承し、座標計算を簡略化する */}
          {phase === 'gameover' && winningConnections.length > 0 && (
            <svg
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                pointerEvents: 'none',
                zIndex: 10,
                overflow: 'visible'
              }}
              width="100%"
              height="100%"
            >
              {/* 第1層：最外側の極太グロー */}
              {winningConnections.map((conn, i) => (
                <line
                  key={`glow1-${i}`}
                  x1={cellCx(conn.x1)}
                  y1={cellCy(conn.y1)}
                  x2={cellCx(conn.x2)}
                  y2={cellCy(conn.y2)}
                  stroke={winLineColors[conn.color].glow}
                  strokeWidth={24}
                  strokeLinecap="round"
                  strokeOpacity={0.18}
                />
              ))}
              {/* 第2層：外側グロー */}
              {winningConnections.map((conn, i) => (
                <line
                  key={`glow2-${i}`}
                  x1={cellCx(conn.x1)}
                  y1={cellCy(conn.y1)}
                  x2={cellCx(conn.x2)}
                  y2={cellCy(conn.y2)}
                  stroke={winLineColors[conn.color].glow}
                  strokeWidth={14}
                  strokeLinecap="round"
                  strokeOpacity={0.35}
                />
              ))}
              {/* 第3層：中グロー */}
              {winningConnections.map((conn, i) => (
                <line
                  key={`glow3-${i}`}
                  x1={cellCx(conn.x1)}
                  y1={cellCy(conn.y1)}
                  x2={cellCx(conn.x2)}
                  y2={cellCy(conn.y2)}
                  stroke={winLineColors[conn.color].glow}
                  strokeWidth={8}
                  strokeLinecap="round"
                  strokeOpacity={0.7}
                />
              ))}
              {/* 第4層：不透明カラー芯 */}
              {winningConnections.map((conn, i) => (
                <line
                  key={`core-color-${i}`}
                  x1={cellCx(conn.x1)}
                  y1={cellCy(conn.y1)}
                  x2={cellCx(conn.x2)}
                  y2={cellCy(conn.y2)}
                  stroke={winLineColors[conn.color].glow}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeOpacity={1}
                />
              ))}
              {/* 第5層：白い輝き芯 */}
              {winningConnections.map((conn, i) => (
                <line
                  key={`core-white-${i}`}
                  x1={cellCx(conn.x1)}
                  y1={cellCy(conn.y1)}
                  x2={cellCx(conn.x2)}
                  y2={cellCy(conn.y2)}
                  stroke="#ffffff"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeOpacity={0.9}
                />
              ))}
            </svg>
          )}
        </div>
      </div>
    </div>
  )
}



