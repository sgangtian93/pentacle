import React, { useEffect, useState } from 'react'

type Props = {
  currentPlayer: 1 | 2
  phase: string
  playerName?: string // 省略時は「PLAYER １/２」を使用
}

export const TurnBanner: React.FC<Props> = ({ currentPlayer, phase, playerName }) => {
  const [visible, setVisible] = useState(false)
  const [bannerText, setBannerText] = useState('')
  const [pColor, setPColor] = useState('#2563eb')

  useEffect(() => {
    if (phase === 'gameover') {
      setVisible(false)
      return
    }

    const name = playerName ?? `PLAYER ${currentPlayer === 1 ? '１' : '２'}`
    const text = `${name} のターン`
    const color = currentPlayer === 1 ? '#2563eb' : '#d97706'

    setBannerText(text)
    setPColor(color)
    setVisible(true)

    const timer = setTimeout(() => {
      setVisible(false)
    }, 1200)

    return () => clearTimeout(timer)
  }, [currentPlayer, phase, playerName])

  if (!visible) return null

  return (
    <div
      className="turn-banner-container"
      style={{
        position: 'fixed',
        top: '20%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 900,
        pointerEvents: 'none'
      }}
    >
      <div
        style={{
          backgroundColor: pColor,
          color: '#ffffff',
          padding: '8px 24px',
          borderRadius: '30px',
          fontWeight: '800',
          fontSize: '16px',
          boxShadow: `0 8px 20px ${pColor}80, 0 4px 6px rgba(0,0,0,0.3)`,
          letterSpacing: '1px',
          animation: 'bannerPopFade 1.2s ease-in-out forwards',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          whiteSpace: 'nowrap'
        }}
      >
        <span>{bannerText}</span>
      </div>
    </div>
  )
}
