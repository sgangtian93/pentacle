import React, { useState, useRef } from 'react'
import type { Board, Color, Phase, Card } from '../game'

type Props = {
  board: Board
  phase: Phase
  validPlacements?: { x: number; y: number }[]
  placedCards?: Card[]
  onCellClick?: (x: number, y: number) => void
  onRotateCard?: (cardId: string) => void
}

/**
 * 色ごとの UI スタイル
 * - bg: 石の背景色
 * - text: 文字色
 * - label: 表示ラベル（赤/青/黄）
 */
const colorStyleMap: Record<Color, { bg: string; text: string; label: string }> = {
  red: { bg: '#ef4444', text: '#ffffff', label: '赤' },
  blue: { bg: '#3b82f6', text: '#ffffff', label: '青' },
  yellow: { bg: '#f59e0b', text: '#ffffff', label: '黄' }
}

export const BoardView: React.FC<Props> = ({
  board,
  phase,
  validPlacements = [],
  placedCards = [],
  onCellClick,
  onRotateCard
}) => {
  // 配置フェーズ時に、マウスが乗っている「カードの基点位置」を記録
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null)

  // ズーム（拡大縮小）倍率（0.5〜2.5, デフォルト0.8倍）
  const [zoom, setZoom] = useState(0.8)
  // 常に最新のzoom値を参照するためのRef（ピンチ計算で非同期更新の問題を回避）
  const zoomRef = useRef(0.8)

  // ドラッグスクロール用の参照と状態
  const containerRef = useRef<HTMLDivElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const dragInfo = useRef({
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
    hasMoved: false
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
  const handleZoomIn = () => applyZoom(Math.min(2.5, Number((zoomRef.current + 0.15).toFixed(2))))
  const handleZoomOut = () => applyZoom(Math.max(0.5, Number((zoomRef.current - 0.15).toFixed(2))))
  const handleZoomReset = () => applyZoom(1.0)

  // (x,y) がカードの基点として配置可能かどうか
  const isValidBase = (x: number, y: number) => {
    return validPlacements.some(p => p.x === x && p.y === y)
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

  const height = board.length  // 22
  const width = board[0]?.length || 11 // 11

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
      // 指が2本になるたびに最新の状態でスナップショットを取り直す
      takePinchSnapshot(container)
      return
    }

    // 左クリック（1本指）のみドラッグ対象
    if (e.button !== 0) return

    setIsDragging(true)
    dragInfo.current = {
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop,
      hasMoved: false
    }
    container.setPointerCapture(e.pointerId)
  }

  // ドラッグ中・ピンチ中
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointers.current.has(e.pointerId)) {
      activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }

    // ピンチズーム処理（スナップショット絶対補正で画面震え・急移動を防止）
    if (activePointers.current.size >= 2 && pinchSnapshot.current && containerRef.current) {
      const snap = pinchSnapshot.current
      const container = containerRef.current
      const currentDist = getPinchDistance()
      const currentCenter = getPinchCenter()

      if (currentDist > 0 && currentCenter && snap.initialDist > 0) {
        const scaleRatio = currentDist / snap.initialDist
        const rawZoom = snap.initialZoom * scaleRatio
        const newZoom = Math.min(2.5, Math.max(0.5, Math.round(rawZoom * 100) / 100))

        // containerRectはスクロール変更前に取得（精度向上）
        const containerRect = container.getBoundingClientRect()
        const initialOffsetX = snap.initialCenter.x - containerRect.left
        const initialOffsetY = snap.initialCenter.y - containerRect.top

        const deltaPanX = currentCenter.x - snap.initialCenter.x
        const deltaPanY = currentCenter.y - snap.initialCenter.y

        const zoomRatio = newZoom / snap.initialZoom

        // スクロール位置の連動絶対計算
        container.scrollLeft = (snap.initialScrollLeft + initialOffsetX) * zoomRatio - initialOffsetX - deltaPanX
        container.scrollTop = (snap.initialScrollTop + initialOffsetY) * zoomRatio - initialOffsetY - deltaPanY

        // zoomRefを即時更新し、閾値を超えた場合のみsetZoomを呼ぶ（再レンダリング抑制）
        if (Math.abs(newZoom - zoomRef.current) >= 0.01) {
          zoomRef.current = newZoom
          setZoom(newZoom)
        }
      }
      return
    }

    // 単一ポインタのドラッグスクロール
    if (!isDragging) return
    const container = containerRef.current
    if (!container) return

    const dx = e.clientX - dragInfo.current.startX
    const dy = e.clientY - dragInfo.current.startY

    // 5px以上の移動でドラッグと判定
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragInfo.current.hasMoved = true
    }

    container.scrollLeft = dragInfo.current.scrollLeft - dx
    container.scrollTop = dragInfo.current.scrollTop - dy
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
      // まだ2本以上指が残っている場合はスナップショットを更新して継続
      if (container) takePinchSnapshot(container)
      return
    }

    // 指が1本以下になったらピンチ状態をリセット
    pinchSnapshot.current = null

    if (activePointers.current.size === 1) {
      // 残った1本指でドラッグを開始
      const remainingEntry = Array.from(activePointers.current.entries())[0]
      if (remainingEntry && container) {
        const [remainingId, remainingPos] = remainingEntry
        setIsDragging(true)
        dragInfo.current = {
          startX: remainingPos.x,
          startY: remainingPos.y,
          scrollLeft: container.scrollLeft,
          scrollTop: container.scrollTop,
          hasMoved: false
        }
        try { container.setPointerCapture(remainingId) } catch (_) {}
      }
      return
    }

    // 全指が離れた
    setIsDragging(false)
  }

  // ホイールによるズーム操作
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.1 : -0.1
      setZoom(z => Math.min(2.5, Math.max(0.5, Number((z + delta).toFixed(2)))))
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
        overflow: 'auto',
        padding: '8px',
        maxWidth: '100%',
        maxHeight: '75vh', // スマホで画面からはみ出さないよう制限
        borderRadius: '8px',
        boxSizing: 'border-box',
        touchAction: 'none', // ブラウザ標準のスクロールやピンチズームを無効化してドラッグを優先
        position: 'relative'
      }}
    >
      {/* ズーム操作用浮動コントロールボタン */}
      <div
        className="zoom-controls"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'sticky',
          top: '4px',
          left: '4px',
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
        <button onClick={handleZoomReset} style={zoomBtnStyle} title="等倍に戻す">
          {Math.round(zoom * 100)}%
        </button>
        <button onClick={handleZoomIn} style={zoomBtnStyle} title="盤面を拡大">
          🔍＋
        </button>
      </div>


      {/* 盤面グリッド（変形：scale） */}
      <div
        style={{
          width: `${width * 36 * zoom + 30}px`,
          height: `${height * 36 * zoom + 30}px`,
          position: 'relative'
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
            transform: `scale(${zoom})`,
            transformOrigin: '0 0',
            marginTop: '8px',
            transition: isDragging ? 'none' : 'transform 0.1s ease-out'
          }}
        >
          {board.map((row, y) =>
            row.map((cell, x) => {
              const validBase = phase === 'place' && isValidBase(x, y)
              const hovered = phase === 'place' && isHoveredPlacement(x, y)
              const hasStone = cell.occupied && cell.stone
              const cardId = cell.stone?.cardId

              /**
               * セルの pointerup 時の処理
               * ドラッグで移動していない場合のみクリックとして処理する
               */
              const handleCellPointerUp = (e: React.PointerEvent) => {
                if (dragInfo.current.hasMoved) return
                e.preventDefault()

                if (phase === 'place' && validBase && onCellClick) {
                  onCellClick(x, y)
                } else if (phase === 'rotate' && cardId && onRotateCard) {
                  onRotateCard(cardId)
                }
              }

              // セルの見た目（背景色・枠線・カーソル）
              let bg = '#1f2937'
              let border = '1px solid #4b5563'
              let cursor = 'default'

              if (phase === 'place') {
                if (validBase) {
                  // 配置可能マス（青い破線）
                  border = '2px dashed #60a5fa'
                  bg = '#1e3a8a'
                  cursor = 'pointer'
                }
                if (hovered) {
                  // ホバー中のカード2マスを濃い青でハイライト
                  bg = '#2563eb'
                }
              } else if (phase === 'rotate' && cardId) {
                // 回転フェーズではカードの石があるマスをオレンジ枠に
                border = '2px solid #f59e0b'
                cursor = 'pointer'
              }

              return (
                <div
                  key={`${x}-${y}`}
                  className="cell"
                  onPointerUp={handleCellPointerUp}
                  onMouseEnter={() => {
                    if (phase === 'place' && validBase) {
                      setHoverPos({ x, y })
                    }
                  }}
                  onMouseLeave={() => setHoverPos(null)}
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
                    transition: 'background-color 0.15s ease'
                  }}
                  role="button"
                  aria-label={`cell-${x}-${y}`}
                >
                  {hasStone ? (
                    // 石がある場合 → 色付き丸を描画
                    <div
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
                      {colorStyleMap[cell.stone!.color].label}
                    </div>
                  ) : validBase ? (
                    // 配置可能マスには「＋」マークを表示
                    <span style={{ color: '#93c5fd', fontSize: '10px', fontWeight: 'bold' }}>＋</span>
                  ) : null}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}



