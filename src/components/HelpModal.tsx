import React from 'react'
import { soundManager } from '../utils/audio'

type Props = {
  isOpen: boolean
  onClose: () => void
}

export const HelpModal: React.FC<Props> = ({ isOpen, onClose }) => {
  if (!isOpen) return null

  const handleClose = () => {
    soundManager.playClick()
    onClose()
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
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
        style={{
          backgroundColor: '#1f2937',
          color: '#f9fafb',
          borderRadius: '14px',
          border: '1px solid #374151',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.3)',
          maxWidth: '520px',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '20px',
          boxSizing: 'border-box',
          position: 'relative'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #374151', paddingBottom: '12px' }}>
          <h2 style={{ margin: 0, fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px', color: '#60a5fa' }}>
            <span>❓</span> ゲームの遊び方・ルール
          </h2>
          <button
            onClick={handleClose}
            style={{
              background: 'none',
              border: 'none',
              color: '#9ca3af',
              fontSize: '20px',
              cursor: 'pointer',
              padding: '4px 8px',
              borderRadius: '4px',
              lineHeight: 1
            }}
          >
            ✕
          </button>
        </div>

        {/* コンテンツ */}
        <div style={{ fontSize: '13px', lineHeight: '1.6', display: 'flex', flexDirection: 'column', gap: '16px' }}>

          {/* 勝利条件 */}
          <section style={{ backgroundColor: '#111827', padding: '12px', borderRadius: '8px', border: '1px solid #1f2937' }}>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '14px', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '6px' }}>
              🏆 勝利条件
            </h3>
            <p style={{ margin: 0 }}>
              縦・横・斜めのいずれかの直線上に、<strong style={{ color: '#60a5fa' }}>自分の色または相手の色を問わず、同じ色の石を5個以上連続（5-in-a-row）</strong>で並べたプレイヤーの勝利となります！
            </p>
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px', justifyContent: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#374151', padding: '3px 8px', borderRadius: '12px', fontSize: '11px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#ef4444', display: 'inline-block' }}></span> 赤5連
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#374151', padding: '3px 8px', borderRadius: '12px', fontSize: '11px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#3b82f6', display: 'inline-block' }}></span> 青5連
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#374151', padding: '3px 8px', borderRadius: '12px', fontSize: '11px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#f59e0b', display: 'inline-block' }}></span> 黄5連
              </span>
            </div>
          </section>

          {/* ターンの流れ */}
          <section style={{ backgroundColor: '#111827', padding: '12px', borderRadius: '8px', border: '1px solid #1f2937' }}>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '14px', color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
              🔄 毎ターンの流れ
            </h3>
            <ol style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <li>
                <strong>【1. カードの配置】</strong><br />
                画面上に表示された <span style={{ color: '#93c5fd' }}>NEXT 1</span> のカード（上下2色）を、盤面の配置可能マス（<span style={{ color: '#60a5fa' }}>青破線＋</span>）を選んで置きます。
              </li>
              <li>
                <strong>【2. カードの回転（任意）】</strong><br />
                配置完了後、盤面上に既にある任意のカードを1枚タップして180度回転（上下の色を反転）できます。<br />
                <span style={{ color: '#9ca3af', fontSize: '11px' }}>※ 回転させずにそのまま「回転せずにターン終了」を押してパスすることも可能です。</span>
              </li>
            </ol>
          </section>

          {/* 操作のヒント */}
          <section style={{ backgroundColor: '#111827', padding: '12px', borderRadius: '8px', border: '1px solid #1f2937' }}>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '14px', color: '#a855f7', display: 'flex', alignItems: 'center', gap: '6px' }}>
              💡 操作のヒント
            </h3>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <li><strong>盤面の移動:</strong> マウスドラッグまたはスワイプで盤面を自由にいじれます。</li>
              <li><strong>盤面のズーム:</strong> 画面左上の 🔍 ボタンやピンチ操作、Ctrl+ホイールで拡大縮小できます。</li>
              <li><strong>一手戻す:</strong> 間違えて置いた・回転した場合は「↺ 一手戻す」で前の状態に戻せます。</li>
            </ul>
          </section>

        </div>

        {/* フッター */}
        <div style={{ marginTop: '20px', textAlign: 'center' }}>
          <button
            onClick={handleClose}
            style={{
              padding: '8px 24px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 'bold',
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
            }}
          >
            理解しました！
          </button>
        </div>
      </div>
    </div>
  )
}
