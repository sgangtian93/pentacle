# ToDo - PENTACLE III (pentacle)

## ✅ 完了済み（実装済み）

### Phase 1: ローカル2人対戦プロトタイプ
- [x] 11×14 マスのメイン盤面実装
- [x] 9種類の上下2色カード＆ネクスト風3枚供給システム
- [x] 1枚目のカードの中央自動配置 (5, 6)
- [x] カード配置および盤面上の既存カード1枚の回転操作
- [x] 縦・横・斜め（8方向）の5連（5-in-a-row）勝敗判定および引き分け判定
- [x] 勝利成立時の5連ラインSVG描画＆ネオン発光エフェクト

### Phase 2: 演出・UI/UX・音響の強化
- [x] レスポンシブUI実装（PC / モバイル）
- [x] タッチ入力（Pointer Events を中心に）対応
- [x] UIのタッチターゲット最適化（ボタン/セルの最小サイズ）
- [x] Web Audio API による効果音（SE）・BGM システム（外部アセット不要）
- [x] カード配置フライアニメーション（`CardFlyAnimation.tsx`）
- [x] 勝利時の紙吹雪エフェクト（`Confetti.tsx`）
- [x] ターン切り替え通知バナー（`TurnBanner.tsx`）
- [x] ヘルプモーダル（ルール説明・ドラッグ移動対応）
- [x] 設定画面モーダル（アコーディオン式）
- [x] 石テキスト（Ｒ・Ｇ・Ｂ）表示 ON/OFF
- [x] 設置/回転確認モーダル ON/OFF
- [x] サウンドプリセット切り替え（スタンダード・レトロ・ファンタジー・サイバーSF）

### Phase 3: CPU 対戦（1人プレイモード）の実装
- [x] タイトル / モード選択画面の追加（`TitleScreen.tsx`）
- [x] 2人対戦 / CPU対戦モードの切り替え
- [x] 先攻/後攻/ランダム選択
- [x] CPU難易度選択（レベル1〜6）
- [x] CPU思考エンジン（`cpuAI.ts`）レベル1〜6実装
- [x] CPU思考演出（「思考中...」インジケーター）
- [x] CPU配置・回転カードのハイライト表示（`lastAction`）

### Phase 5: Web公開・デプロイ & PWA化
- [x] GitHub Actions による GitHub Pages 自動デプロイ（CI/CD）
- [x] PWA 対応（`manifest.json` + `sw.js` Service Worker）
- [x] オフラインキャッシュ戦略設計（Network-First / Cache-First）
- [x] スマホのホーム画面に追加可能

---

## 🔄 中期（将来対応）

- [ ] OGP タグ対応（SNS シェア用サムネイル・タイトル・説明）
- [ ] ユニットテスト整備（勝敗判定・引き分け判定）
- [ ] Canvas ベースの描画オプション実装（高負荷時の代替レンダラー）

---

## 🌐 長期（Phase 4: オンライン対戦）

- [ ] BaaS の選定・導入（Firebase Realtime Database or Supabase）
- [ ] ルーム作成・合言葉参加機能（4桁ルームコード）
- [ ] リアルタイム盤面同期（盤面・ネクスト・回転・勝敗）
- [ ] 接続切断・再接続フォロー処理
- [ ] `useOnlineGame()` カスタムフック化

---

## 📝 備考

- 開発スタックは `Vite + React + TypeScript` を継続推奨。
- 描画は DOM ベースで実装済み。高負荷が問題になる場合に Canvas に移行する方針。
- GitHub Pages URL: `https://<username>.github.io/<repo>/`