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
// PWA（オフライン対応）やキャッシュ高速化のための仕組み。
// sw.js が存在すればブラウザに登録される。
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`
    navigator.serviceWorker.register(swUrl).catch(() => {
      // 登録失敗時は何もしない（無視）
    })
  })
}
