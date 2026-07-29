# ToDo - PENTACLE III (pentacle)

## 優先 (C: フル対応)
- [ ] レスポンシブUI実装（PC / モバイル）
- [ ] タッチ入力（Pointer Events を中心に）対応
- [ ] UIのタッチターゲット最適化（ボタン/セルの最小サイズ）
- [ ] Canvasベースの描画オプション実装（高負荷時）
- [ ] PWA化（manifest + service worker）
- [ ] オフラインキャッシュ戦略設計

## 中期
- [ ] ネクストキューとターン管理の実装
- [ ] 勝敗判定のユニットテスト作成
- [ ] 簡易UIで配置操作を実装

## 長期
- [ ] CPU対戦（AI）の追加
- [ ] オンライン対戦（WebSocket / Backend）
- [ ] UI/UX改善・アニメーション追加

## 備考
- 開発スタックは `Vite + React + TypeScript` を継続推奨。
- 最初は DOM ベースのレンダリングで素早くユーザ操作を作り、必要に応じて Canvas に切り替える方針。