import React, { useEffect, useState, useRef } from 'react'
import { CardData, Color } from '../game/types'
import { soundManager } from '../utils/audio'

type Props = {
  cardData: CardData | null
  targetX: number
  targetY: number
  onImpact?: () => void
  onComplete?: () => void
  showStoneText?: boolean
}

const colorMap: Record<Color, { bg: string, label: string }> = {
  red: { bg: '#ef4444', label: 'Ｒ' },
  blue: { bg: '#3b82f6', label: 'Ｂ' },
  yellow: { bg: '#f59e0b', label: 'Ｙ' }
}

export const CardFlyAnimation: React.FC<Props> = ({ cardData, targetX, targetY, onImpact, onComplete, showStoneText = false }) => {
  const [coords, setCoords] = useState<{
    startLeft: number
    startTop: number
    deltaX: number
    deltaY: number
  } | null>(null)

  const [isFlying, setIsFlying] = useState(false)

  // コールバック関数の参照を保持し、再レンダリングによる useEffect 再発火を防止
  const onImpactRef = useRef(onImpact)
  const onCompleteRef = useRef(onComplete)
  const hasImpactedRef = useRef(false)

  useEffect(() => {
    onImpactRef.current = onImpact
    onCompleteRef.current = onComplete
  }, [onImpact, onComplete])

  const cardId = cardData?.id

  useEffect(() => {
    if (!cardId) return

    // 二重着弾ガードをリセット
    hasImpactedRef.current = false

    const nextElem = document.getElementById('next-card-1')
    const targetElem = document.getElementById(`cell-${targetX}-${targetY}`)

    let startLeft = window.innerWidth / 2 - 18
    let startTop = 80
    let deltaX = 0
    let deltaY = window.innerHeight / 2 - startTop

    if (nextElem && targetElem) {
      const nextRect = nextElem.getBoundingClientRect()
      const targetRect = targetElem.getBoundingClientRect()

      startLeft = nextRect.left + nextRect.width / 2 - 18
      startTop = nextRect.top + nextRect.height / 2 - 34

      deltaX = (targetRect.left + targetRect.width / 2) - (nextRect.left + nextRect.width / 2)
      deltaY = (targetRect.top + targetRect.height / 2) - (nextRect.top + nextRect.height / 2)
    }

    setCoords({ startLeft, startTop, deltaX, deltaY })

    // マウント直後に移動開始 (20ms)
    const startTimer = setTimeout(() => {
      setIsFlying(true)
    }, 20)

    // 移動完了 (20ms + 300ms = 320ms) と同時に着弾・盤面設置
    const impactTimer = setTimeout(() => {
      if (hasImpactedRef.current) return
      hasImpactedRef.current = true

      soundManager.playPlaceCard()
      if (onImpactRef.current) {
        onImpactRef.current()
      }
    }, 320)

    // 着弾と同時にアニメーション要素を消去
    const completeTimer = setTimeout(() => {
      if (onCompleteRef.current) {
        onCompleteRef.current()
      }
    }, 320)

    return () => {
      clearTimeout(startTimer)
      clearTimeout(impactTimer)
      clearTimeout(completeTimer)
    }
  }, [cardId, targetX, targetY])

  if (!cardData || !coords) return null

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        pointerEvents: 'none',
        zIndex: 950
      }}
    >
      {/* 画面上の NEXT 1 の場所から指定マス (targetX, targetY) へ直接スライド移動するカード */}
      <div
        style={{
          position: 'fixed',
          left: `${coords.startLeft}px`,
          top: `${coords.startTop}px`,
          width: '36px',
          backgroundColor: '#1f2937',
          border: '2px solid #3b82f6',
          borderRadius: '8px',
          padding: '3px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '3px',
          boxShadow: isFlying
            ? '0 8px 20px rgba(37,99,235,0.7), 0 0 15px rgba(59,130,246,0.6)'
            : '0 2px 6px rgba(0,0,0,0.3)',
          transform: isFlying
            ? `translate(${coords.deltaX}px, ${coords.deltaY}px) scale(1)`
            : 'translate(0, 0) scale(0.9)',
          transition: isFlying ? 'transform 0.30s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.30s ease' : 'none',
          opacity: 1
        }}
      >
        {/* 上色 */}
        <div
          style={{
            width: '26px',
            height: '26px',
            borderRadius: '50%',
            backgroundColor: colorMap[cardData.topColor].bg,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold',
            fontSize: '11px',
            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.3)'
          }}
        >
          {showStoneText ? colorMap[cardData.topColor].label : ''}
        </div>

        {/* 下色 */}
        <div
          style={{
            width: '26px',
            height: '26px',
            borderRadius: '50%',
            backgroundColor: colorMap[cardData.bottomColor].bg,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold',
            fontSize: '11px',
            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.3)'
          }}
        >
          {showStoneText ? colorMap[cardData.bottomColor].label : ''}
        </div>
      </div>
    </div>
  )
}
