import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

// index.html の <div id="root"> を取得し、React の描画先にする
const root = createRoot(document.getElementById('root')!)

// React アプリを描画（StrictMode は開発時のチェック強化用）
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

// --- Service Worker の登録処理 ---
// 本番ビルド時のみ登録（開発サーバーでは登録しない）
// devサーバーでSWが有効だと古いキャッシュがリクエストを横取りし、
// リロード時に暗い画面になるバグが発生するため。
if ('serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    // 開発環境：残留しているSWをすべて削除する（index.htmlのインラインスクリプトと二重保陽）
    navigator.serviceWorker.getRegistrations().then(regs => {
      regs.forEach(reg => reg.unregister())
    })
  } else {
    // 本番環境：SWを登録
    window.addEventListener('load', () => {
      const swUrl = `${import.meta.env.BASE_URL}sw.js`
      navigator.serviceWorker.register(swUrl).catch(() => {
        // 登録失敗時は何もしない（無視）
      })
    })
  }
}
