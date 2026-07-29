import React, { useEffect, useState } from 'react'
import { CardData, Color } from '../game/types'
import { soundManager } from '../utils/audio'

type Props = {
  initialCardData: CardData | null
  onImpact?: () => void
  onComplete?: () => void
  showStoneText?: boolean
}

const colorMap: Record<Color, { bg: string, label: string }> = {
  red: { bg: '#ef4444', label: 'Ｒ' },
  blue: { bg: '#3b82f6', label: 'Ｂ' },
  yellow: { bg: '#f59e0b', label: 'Ｙ' }
}

export const InitialCardFlyAnim: React.FC<Props> = ({ initialCardData, onImpact, onComplete, showStoneText = false }) => {
  // アニメーション座標状態
  const [coords, setCoords] = useState<{
    startLeft: number
    startTop: number
    deltaX: number
    deltaY: number
  } | null>(null)

  const [isFlying, setIsFlying] = useState(false)

  useEffect(() => {
    // 画面上の NEXT 1 と 盤面中央セルの要素座標を取得
    const nextElem = document.getElementById('next-card-1')
    const targetElem = document.getElementById('center-target-cell')

    let startLeft = window.innerWidth / 2 - 25
    let startTop = 80
    let deltaX = 0
    let deltaY = window.innerHeight / 2 - startTop - 36

    if (nextElem && targetElem) {
      const nextRect = nextElem.getBoundingClientRect()
      const targetRect = targetElem.getBoundingClientRect()

      startLeft = nextRect.left + nextRect.width / 2 - 20
      startTop = nextRect.top + nextRect.height / 2 - 36

      deltaX = (targetRect.left + targetRect.width / 2) - (nextRect.left + nextRect.width / 2)
      deltaY = (targetRect.top + targetRect.height / 2) - (nextRect.top + nextRect.height / 2)
    }

    setCoords({ startLeft, startTop, deltaX, deltaY })

    // 0.08s 後にネクストから直接移動開始
    const startTimer = setTimeout(() => {
      setIsFlying(true)
    }, 80)

    // 0.50s 後に着弾（盤面に配置＆着音SE）
    const impactTimer = setTimeout(() => {
      soundManager.playPlaceCard()
      if (onImpact) onImpact()
    }, 500)

    // 0.50s 後に着弾と同時に演出終了
    const completeTimer = setTimeout(() => {
      if (onComplete) onComplete()
    }, 500)

    return () => {
      clearTimeout(startTimer)
      clearTimeout(impactTimer)
      clearTimeout(completeTimer)
    }
  }, [onImpact, onComplete])

  if (!initialCardData || !coords) return null

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        pointerEvents: 'none',
        zIndex: 920
      }}
    >
      {/* 画面上の実際の NEXT 1 の場所から盤面中央へ直接すーっと滑空移動するカード */}
      <div
        style={{
          position: 'fixed',
          left: `${coords.startLeft}px`,
          top: `${coords.startTop}px`,
          width: '40px',
          backgroundColor: '#1f2937',
          border: '2px solid #3b82f6',
          borderRadius: '8px',
          padding: '4px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
          boxShadow: isFlying
            ? '0 10px 25px rgba(37,99,235,0.7), 0 0 15px rgba(59,130,246,0.6)'
            : '0 2px 8px rgba(0,0,0,0.3)',
          transform: isFlying ? `translate(${coords.deltaX}px, ${coords.deltaY}px) scale(1)` : 'translate(0, 0) scale(1)',
          transition: isFlying ? 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.42s ease' : 'none',
          opacity: 1
        }}
      >
        {/* 上色 */}
        <div
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            backgroundColor: colorMap[initialCardData.topColor].bg,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold',
            fontSize: '11px',
            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.3)'
          }}
        >
          {showStoneText ? colorMap[initialCardData.topColor].label : ''}
        </div>

        {/* 下色 */}
        <div
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '50%',
            backgroundColor: colorMap[initialCardData.bottomColor].bg,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold',
            fontSize: '11px',
            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.3)'
          }}
        >
          {showStoneText ? colorMap[initialCardData.bottomColor].label : ''}
        </div>
      </div>
    </div>
  )
}
