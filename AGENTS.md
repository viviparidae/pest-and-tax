# AGENTS.md — pest-and-tax 開発ガイド

このリポジトリは **スマートフォンから AI に指示を出して開発・確認する** ことを前提とした Web 3D ゲーム（**Three.js + React + TypeScript + Vite + GitHub Pages**）です。変更時は以下のルールを守ってください。

---

## 1. 最重要ドキュメント

- 要件: [docs/requirements/requirements.yml](docs/requirements/requirements.yml)
- 技術選定: [docs/adr/ADR-004-threejs-react-web-3d-stack.md](docs/adr/ADR-004-threejs-react-web-3d-stack.md)
- アーキテクチャ: [docs/architecture/overview.md](docs/architecture/overview.md)
- ビジュアル方針: [docs/visual-direction.md](docs/visual-direction.md)
- モバイル 3D MVP 設計: [docs/design/mobile-3d-mvp.md](docs/design/mobile-3d-mvp.md)

---

## 2. アーキテクチャと依存ルール

Clean Architecture の依存方向（外 → 内）を厳守してください。

- **`src/domain/`**: 純粋 TypeScript のみ。`three` / `react` / `react-dom` / DOM / Canvas / `window` / `localStorage` / `requestAnimationFrame` / `Date.now()` を **絶対に import・参照しない**。
- **`src/usecases/`**: アプリケーション操作を集約し、受け入れ基準（`AC-xxx`）と対応させる。UI・Three.js に依存しない。
- **`src/adapters/`**: `GameController`, `HUDPresenter`, `ports/`（抽象インターフェース）。
- **`src/infrastructure/three/`**: Three.js シーン、手続き生成、Toon / Inverted Hull シェーダー、動的テクスチャを隔離する。
- **`src/infrastructure/ui/`**: React の HUD、会話ダイアログ、メニュー、下部仮想コントローラーを隔離する。
- **React Three Fiber (R3F) は導入しない**。

---

## 3. モバイル縦持ち UI・操作前提

- 画面は **縦持ちファースト**（`100dvh`、下部セーフエリア対応）：
  - 上部: 3D ゲーム画面＋最小限の HUD オーバーレイ
  - 下部: 仮想コントローラー（左＝仮想スティック、右＝状況変化のメイン1ボタン＋メニュー/ポーズ）
- カメラは **斜め見下ろし追従** を基本にする。
- PC 確認用にキーボード操作（`WASD`/矢印、`E`/`Enter`、`Space`/`Esc`）も維持する。
- 会話中・メニュー閲覧中は描画ループを止めずに、ドメインの時間のみ停止する。

---

## 4. ビジュアル変更ルール

[docs/visual-direction.md](docs/visual-direction.md) を基準にし、見た目を勝手に逸脱させないでください。

- **一度に直す要素は 1 つ**に絞る。承認済みの要素（主人公の顔・色・大きさ、建物の落ち着いた彩度など）は無断で変えない。
- 明るい昼景・ギフトピア寄りのパステル調。薄明やリゾート風にしない。
- 街並みは不規則さを出す（規則正しすぎる箱庭にしない）。
- **木箱は使わない**。出荷箱・小物はオレンジ / 青 / 灰緑の **樹脂製コンテナ**（格子模様・取っ手穴）を使う。
- 作物は当面 **カブ / カボチャ** のままとする。
- テクスチャやアセットは原則コード（手続き生成 / Canvas 動的生成）で管理する。

---

## 5. 品質ゲート・テスト・コミット

- コード変更後は可能な限り以下を通す（変更内容に応じて該当項目を実行）:
  - `npm run typecheck`
  - `npm test`（単体・結合・受け入れ・E2E）
  - `npm run build`
- 既存ドメイン変更時は、既存受け入れテスト（`tests/acceptance/`）の後方互換性を維持するか、要件変更と同時に更新する。
- コミットは Conventional Commits（`feat`, `fix`, `docs`, `refactor`, `test`, `ci`, `chore`）に従い、1 主目的 1 コミットにする。
- 大きな設計変更は既存 ADR を破壊せず、`Superseded` として新規 ADR を追加する。
- **GitHub Pages のみ**で配信する前提を崩さず、プロジェクトページ配下（`/<repo>/`）でのパス解決に注意する。
