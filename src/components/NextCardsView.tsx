import React from 'react'
import { CardData, Color } from '../game/types'

type Props = {
  nextCards: CardData[]   // 次に使うカード3枚
}

/**
 * 色ごとの表示スタイル
 * - bg: 背景色
 * - label: 表示ラベル（赤/青/黄）
 */
const colorMap: Record<Color, { bg: string, label: string }> = {
  red: { bg: '#ef4444', label: '赤' },
  blue: { bg: '#3b82f6', label: '青' },
  yellow: { bg: '#f59e0b', label: '黄' }
}

export const NextCardsView: React.FC<Props> = ({ nextCards }) => {
  return (
    <div
      style={{
        display: 'flex',
        gap: '16px',
        alignItems: 'center',
        margin: '12px 0'
      }}
    >
      {/* タイトル */}
      <div style={{ fontWeight: 'bold', fontSize: '14px', color: '#4b5563' }}>
        NEXTカード:
      </div>

      {/* カード3枚の表示 */}
      <div style={{ display: 'flex', gap: '12px' }}>
        {nextCards.map((card, idx) => (
          <div
            key={card.id || idx}
            style={{
              // 一番左のカード（NEXT1）は強調表示
              border: idx === 0 ? '2px solid #2563eb' : '1px solid #d1d5db',
              borderRadius: '8px',
              padding: '6px 8px',
              backgroundColor: idx === 0 ? '#eff6ff' : '#f9fafb',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '4px',
              boxShadow: idx === 0 ? '0 2px 4px rgba(37,99,235,0.2)' : 'none',
              transform: idx === 0 ? 'scale(1.05)' : 'scale(1)',
              transition: 'all 0.2s ease'
            }}
          >
            {/* カード番号表示 */}
            <div
              style={{
                fontSize: '11px',
                fontWeight: 'bold',
                color: idx === 0 ? '#1d4ed8' : '#6b7280'
              }}
            >
              {idx === 0 ? 'NEXT 1 (設置)' : `NEXT ${idx + 1}`}
            </div>

            {/* 上色の丸 */}
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: colorMap[card.topColor].bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 'bold',
                fontSize: '12px',
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.2)'
              }}
              title={`上: ${colorMap[card.topColor].label}`}
            >
              {colorMap[card.topColor].label}
            </div>

            {/* 下色の丸 */}
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: colorMap[card.bottomColor].bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 'bold',
                fontSize: '12px',
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.2)'
              }}
              title={`下: ${colorMap[card.bottomColor].label}`}
            >
              {colorMap[card.bottomColor].label}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
