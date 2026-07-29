import React from 'react'
import { CardData, Color } from '../game/types'

type Props = {
  nextCards: CardData[]    // 次に使うカード3枚
  currentPlayer: 1 | 2    // 現在の手番プレイヤー
  isInitialRotation: boolean // 初期回転フェーズかどうか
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

export const NextCardsView: React.FC<Props> = ({ nextCards, currentPlayer, isInitialRotation }) => {
  // 最初にカードを置くプレイヤーを決定
  // 初期回転フェーズ: currentPlayer=1 だが実際に最初に置くのは 2P
  const firstPlacer: 1 | 2 = isInitialRotation
    ? (currentPlayer === 1 ? 2 : 1)
    : currentPlayer

  // インデックスから担当プレイヤーを計算
  // idx=0 → firstPlacer, idx=1 → 相手, idx=2 → firstPlacer
  const getOwnerLabel = (idx: number): string => {
    const isFirst = idx % 2 === 0
    const owner = isFirst ? firstPlacer : (firstPlacer === 1 ? 2 : 1)
    return `${owner}P`
  }

  return (
    /* カード3枚の表示 (PC: 左側がNext1 / スマホ: 右側がNext1) */
    <div className="next-cards-container" style={{ display: 'flex', gap: '6px', margin: 0, padding: 0 }}>

        {nextCards.map((card, idx) => (
          <div
            key={card.id || idx}
            style={{
              // NEXT 1 は強調表示
              border: idx === 0 ? '2px solid #2563eb' : '1px solid #d1d5db',
              borderRadius: '8px',
              padding: '5px 9px',
              backgroundColor: idx === 0 ? '#eff6ff' : '#f9fafb',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '3px',
              boxShadow: idx === 0 ? '0 2px 4px rgba(37,99,235,0.2)' : 'none',
              transition: 'all 0.2s ease'
            }}
          >
            {/* カード番号 + 担当プレイヤー表示 */}
            <div
              style={{
                fontSize: '11px',
                fontWeight: 'bold',
                color: idx === 0 ? '#1d4ed8' : '#6b7280',
                lineHeight: '1.2',
                whiteSpace: 'nowrap'
              }}
            >
              {`NEXT${idx + 1}(${getOwnerLabel(idx)})`}
            </div>

            {/* 上色の丸 */}
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                backgroundColor: colorMap[card.topColor].bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 'bold',
                fontSize: '11px',
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.2)'
              }}
              title={`上: ${colorMap[card.topColor].label}`}
            >
              {colorMap[card.topColor].label}
            </div>

            {/* 下色の丸 */}
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                backgroundColor: colorMap[card.bottomColor].bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontWeight: 'bold',
                fontSize: '11px',
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.2)'
              }}
              title={`下: ${colorMap[card.bottomColor].label}`}
            >
              {colorMap[card.bottomColor].label}
            </div>
          </div>
        ))}
      </div>
    )
}
