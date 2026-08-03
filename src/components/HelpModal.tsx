import React, { useState, useEffect, useRef } from 'react'
import { soundManager } from '../utils/audio'

type Props = {
  isOpen: boolean
  onClose: () => void
}

export const HelpModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef({ x: 0, y: 0 })
  const initialPosRef = useRef({ x: 0, y: 0 })

  // モーダルが開くたびに位置をリセット
  useEffect(() => {
    if (isOpen) {
      setPosition({ x: 0, y: 0 })
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleClose = () => {
    soundManager.playClick()
    onClose()
  }

  const handlePointerDown = (e: React.PointerEvent) => {
    // 閉じるボタンのクリックイベントならドラッグを開始しない
    if ((e.target as HTMLElement).closest('button')) return

    // タッチ操作（スマホ）の場合はスワイプスクロールを優先するため、マウス操作のみドラッグ移動を有効化
    if (e.pointerType !== 'mouse') return

    setIsDragging(true)
    dragStartRef.current = { x: e.clientX, y: e.clientY }
    initialPosRef.current = { ...position }
    
    // ポインターキャプチャ
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return
    const dx = e.clientX - dragStartRef.current.x
    const dy = e.clientY - dragStartRef.current.y
    setPosition({
      x: initialPosRef.current.x + dx,
      y: initialPosRef.current.y + dy
    })
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false)
      if (e.currentTarget instanceof HTMLElement) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId)
        } catch (_) {}
      }
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        backdropFilter: 'blur(4px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        boxSizing: 'border-box'
      }}
      onClick={handleClose}
    >
      <div
        className="scrollable"
        data-scrollable="true"
        onTouchMove={e => e.stopPropagation()}
        style={{
          backgroundColor: '#1f2937',
          color: '#f9fafb',
          borderRadius: '16px',
          border: '1px solid #374151',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
          maxWidth: '560px',
          width: '100%',
          maxHeight: '85vh',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          padding: '24px',
          boxSizing: 'border-box',
          position: 'relative',
          transform: `translate(${position.x}px, ${position.y}px)`,
          transition: isDragging ? 'none' : 'transform 0.05s ease-out'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* ヘッダー (PCマウスのみドラッグ可能領域) */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '20px',
            borderBottom: '1px solid #374151',
            paddingBottom: '14px',
            cursor: isDragging ? 'grabbing' : 'grab',
            userSelect: 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h2 style={{ margin: 0, fontSize: '20px', display: 'flex', alignItems: 'center', gap: '8px', color: '#60a5fa', fontWeight: 'bold' }}>
              <span>📜</span> ルール＆遊び方ガイド
            </h2>
          </div>
          <button
            onClick={handleClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#9ca3af',
              fontSize: '22px',
              cursor: 'pointer',
              padding: '4px 8px',
              borderRadius: '6px',
              lineHeight: 1,
              transition: 'color 0.2s'
            }}
          >
            ✕
          </button>
        </div>

        {/* コンテンツ */}
        <div style={{ fontSize: '13px', lineHeight: '1.65', display: 'flex', flexDirection: 'column', gap: '18px' }}>

          {/* 1. 概要・勝利条件 */}
          <section style={{ backgroundColor: '#111827', padding: '14px 16px', borderRadius: '10px', border: '1px solid #374151' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🏆 勝利条件
            </h3>
            <p style={{ margin: 0, color: '#e5e7eb' }}>
              盤面上の空きマスにカードを置いていき、自分の手番中に<strong style={{ color: '#60a5fa' }}>同じ色（赤・青・黄）の石を縦・横・斜めのいずれかに5つ以上連続</strong>して並べたプレイヤーの勝利となります！
            </p>
            <div style={{ display: 'flex', gap: '10px', marginTop: '10px', justifyContent: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#1f2937', border: '1px solid #374151', padding: '4px 10px', borderRadius: '14px', fontSize: '12px', fontWeight: 500 }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block', boxShadow: '0 0 6px #ef4444' }}></span> 赤 5連
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#1f2937', border: '1px solid #374151', padding: '4px 10px', borderRadius: '14px', fontSize: '12px', fontWeight: 500 }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#3b82f6', display: 'inline-block', boxShadow: '0 0 6px #3b82f6' }}></span> 青 5連
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#1f2937', border: '1px solid #374151', padding: '4px 10px', borderRadius: '14px', fontSize: '12px', fontWeight: 500 }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#eab308', display: 'inline-block', boxShadow: '0 0 6px #eab308' }}></span> 黄 5連
              </span>
            </div>
          </section>

          {/* 2. カードの構造とネクスト */}
          <section style={{ backgroundColor: '#111827', padding: '14px 16px', borderRadius: '10px', border: '1px solid #374151' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🎴 カードの種類と出現確率
            </h3>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px', color: '#d1d5db' }}>
              <li>
                <strong>カードの構造 (全9種類):</strong> 1枚のカードは縦2マス（上石・下石）を占め、赤・青・黄の組み合わせによる全9種類が存在します。
              </li>
              <li>
                <strong>共有ネクストキュー:</strong> 両プレイヤーは共通のキューからカードを使用します。常に先頭から3枚目までのカード（NEXT 1〜3）が表示されます。
              </li>
              <li>
                <strong>具体のカード出現確率:</strong>
                <div style={{ marginTop: '6px', backgroundColor: '#1f2937', padding: '10px 12px', borderRadius: '8px', border: '1px solid #374151', fontSize: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ color: '#60a5fa', fontWeight: 'bold' }}>🔀 異色カード (6種類)</span>
                    <span style={{ color: '#93c5fd', fontWeight: 'bold' }}>各 13.3% （計 80%）</span>
                  </div>
                  <div style={{ color: '#9ca3af', fontSize: '11px', marginBottom: '8px' }}>
                    組み合わせ: 赤/青, 赤/黄, 青/赤, 青/黄, 黄/赤, 黄/青（抽選重み: 2）
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ color: '#f59e0b', fontWeight: 'bold' }}>🎯 同色カード (3種類)</span>
                    <span style={{ color: '#fcd34d', fontWeight: 'bold' }}>各 6.7% （計 20%）</span>
                  </div>
                  <div style={{ color: '#9ca3af', fontSize: '11px' }}>
                    組み合わせ: 赤/赤, 青/青, 黄/黄（抽選重み: 1）
                  </div>
                </div>
              </li>
            </ul>
          </section>

          {/* 3. 毎ターンの詳細な流れ */}
          <section style={{ backgroundColor: '#111827', padding: '14px 16px', borderRadius: '10px', border: '1px solid #374151' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', color: '#10b981', display: 'flex', alignItems: 'center', gap: '8px' }}>
              🔄 毎ターンの進め方
            </h3>
            <ol style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px', color: '#d1d5db' }}>
              <li>
                <strong style={{ color: '#60a5fa' }}>【1】カードの配置</strong><br />
                共有ネクスト先頭（NEXT 1）のカードを、配置条件を満たすマス（<span style={{ color: '#60a5fa' }}>青枠＋</span>）をタップして配置します。<br />
                <span style={{ color: '#9ca3af', fontSize: '11px' }}>※配置条件: 既存のカードに隣接し、縦2マス分の空き領域がある場所。</span>
              </li>
              <li>
                <strong style={{ color: '#60a5fa' }}>【2】既存カードの回転（任意）</strong><br />
                カード配置後、盤面上にある既存カードから1枚を選んで<strong style={{ color: '#f59e0b' }}>180度回転（上下の色を反転）</strong>できます。（1ターン1回まで）<br />
                <span style={{ color: '#9ca3af', fontSize: '11px' }}>※回転しない場合は「回転せずにターン終了」を押してパスできます。</span>
              </li>
              <li>
                <strong style={{ color: '#60a5fa' }}>【3】勝敗判定</strong><br />
                カード配置時、および回転直後の両方で勝利条件（5連）がチェックされます。どちらかで5連が揃えばその場で勝利となります！
              </li>
            </ol>
          </section>

          {/* 4. 操作のヒント */}
          <section style={{ backgroundColor: '#111827', padding: '14px 16px', borderRadius: '10px', border: '1px solid #374151' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', color: '#c084fc', display: 'flex', alignItems: 'center', gap: '8px' }}>
              💡 操作のヒント
            </h3>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px', color: '#d1d5db' }}>
              <li><strong>盤面移動:</strong> ドラッグ/スワイプで自由に見たい場所に移動できます。</li>
              <li><strong>盤面ズーム:</strong> 🔍ボタン・ピンチイン/アウト・Ctrl+ホイールで拡大縮小できます。</li>
              <li><strong>一手戻す:</strong> 操作を間違えた場合は「↺ 一手戻す」ボタンでやり直せます。</li>
            </ul>
          </section>

        </div>

        {/* フッター */}
        <div style={{ marginTop: '24px', textAlign: 'center' }}>
          <button
            onClick={handleClose}
            style={{
              padding: '10px 28px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 'bold',
              fontSize: '14px',
              cursor: 'pointer',
              boxShadow: '0 4px 6px -1px rgba(37, 99, 235, 0.4)',
              transition: 'background-color 0.2s'
            }}
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  )
}
