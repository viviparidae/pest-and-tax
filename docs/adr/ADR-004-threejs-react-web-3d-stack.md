# ADR-004: Three.js + React + GitHub Pages による Web 3D 技術スタックの採用

- **ステータス**: 承認 (Accepted)
- **日付**: 2026-12-25
- **意思決定者**: 開発者
- **置換対象**: [ADR-003: HTML5 Canvas 2D と TypeScript による軽量レンダリングパイプラインの採用](ADR-003-web-canvas2d-rendering-pipeline.md)
- **関連文書**: [visual-direction.md](../visual-direction.md), [requirements.yml](../requirements/requirements.yml) (`NFR-PERF-01`, `NFR-REL-01`, `AC-UI-01`, `AC-UI-02`)

---

## 1. コンテキスト (Context)

プロジェクト方針の更新に伴い、以下の2つの重要な前提が確定した。

1. **3D ビジュアル方針の確立**:
   - [visual-direction.md](../visual-direction.md) の通り、2D トップダウンから 3D（明るい昼景・パステル調・日本の港町・手続き生成・アウトラインシェーダー）へ方向転換し、通り1本の 3D 検証で方向性を確認済みである。
2. **開発ワークフローの最重要制約（スマホ × AI 駆動開発）**:
   - 本プロジェクトは **スマートフォンから AI に指示を出して作成・確認・反復修正する** ことを最重要要件とする。
   - したがって、以下の性質が必須となる：
     - **GUI エディタ不要**: シーン・マテリアル・UI・テクスチャまで含め、原則テキストコードのみで完結し AI が 100% 編集可能であること。
     - **スマホで即確認可能**: 追加アプリやローカル環境なしで、ブラウザから URL を開くだけで見た目と操作感を確認できること。
     - **自動検証可能性**: ロジック検証（Vitest）に加え、ヘッドレスブラウザ（Playwright）で指定カメラ角度のスクリーンショットを撮り、目標画像との比較サイクルを回せること。
     - **AI 生成精度の高さ**: 学習データ・事例が豊富で、型安全性により AI のミスを機械的に検出できること。

既存の純粋 TypeScript による Clean Architecture（`src/domain/`, `src/usecases/`, `src/adapters/`）と Vitest 受け入れテスト、GitHub Pages 向け CI（`.github/workflows/deploy.yml`）は継続活用したい。

---

## 2. 意思決定 (Decision)

以下の Web 3D 技術スタックを採用する。

| 領域 | 採用技術 | 責務・配置・方針 |
| :--- | :--- | :--- |
| **3D レンダリング** | **Three.js**（素の Three.js + TypeScript） | `src/infrastructure/three/` に隔離。React Three Fiber は使わず、`domain` / `usecases` との境界を明確に保つ。 |
| **UI / HUD** | **React + TypeScript**（HTML/CSS オーバーレイ） | `src/infrastructure/ui/` に配置。HUD（ゼンマイゲージ、残り時間、所持金、納税進捗）、会話ダイアログ、インベントリ、スマホ向けタッチ操作 UI を担当する。 |
| **ビルド / 型検査** | **Vite + TypeScript (`strict: true`)** | 既存構成を継続。`@vitejs/plugin-react` を導入予定。 |
| **3D 表現方針** | **Toon 調シェーディング + Inverted Hull アウトライン** | ポストプロセス輪郭線よりモバイル GPU 負荷が低く、主人公など対象を選んで適用可能。 |
| **テクスチャ** | **Canvas 動的生成（必要最小限の外部アセット）** | 顔テクスチャや樹脂製コンテナの格子模様等はコード生成し、AI による微調整を高速化する。 |
| **物理・当たり判定** | **軽量な自前判定（地形高さ関数 + 円 / AABB）** | 初期は重量級物理エンジンを入れず、決定論的・モバイル軽量・ドメイン純粋性を維持する。 |
| **入力抽象化** | **キーボード + タッチ操作（スマホ対応）** | `InputAdapter` を通じて、PC キー操作とスマホのタップ/ドラッグ操作を同じコマンドに変換する。 |
| **永続化** | **LocalStorage** | 既存の `IGameStateRepository` の具象実装として `src/infrastructure/storage/` に追加する。 |
| **テスト / 視覚検証** | **Vitest**（既存） + **Playwright**（導入予定） | Vitest でロジック/BDD受け入れテスト、Playwright で指定カメラ角度の自動スクリーンショット検証を行う。 |
| **ホスティング / CI** | **GitHub Pages + GitHub Actions** | 既存の `.github/workflows/deploy.yml` を継続利用し、追加のホスティングサービスは導入しない。 |

### React を選定し Preact を控え案とする理由
UI 層は当初 Preact / React の二択で検討した。Three.js 本体のサイズと比較してバンドル差は限定的であり、**スマホから AI に指示して開発する際の生成精度・型定義の一貫性・情報量・エコシステム互換性を最優先**し、**React** を第一選定とする。UI 部品は `src/infrastructure/ui/` に閉じ込めるため、将来バンドル削減が必要になった場合は Preact への差し替えも容易である。

---

## 3. 検討した代替案 (Alternatives Considered)

1. **HTML5 Canvas 2D（ADR-003）**:
   - 3D ビジュアル方針（[visual-direction.md](../visual-direction.md)）と不整合のため置換。
2. **Babylon.js + TypeScript + Vite**:
   - 既存 TS 資産の流用と Web 配信は可能だが、バンドルサイズ・軽量カスタムシェーダーの柔軟性・AI のコード生成精度で Three.js が優位。
3. **React Three Fiber (R3F)**:
   - 宣言的に 3D を書ける利点がある一方、Clean Architecture（`domain` + 固定タイムステップ `GameLoop`）と React の再レンダリング/状態管理が交錯しやすく、AI 実装時の責務混在リスクが高いため見送り。
4. **Godot 4**:
   - 3D シーン編集や Steam 等デスクトップ配布には強いが、既存 TS/Vitest 資産の破棄が必要になり、Web 書き出しの重さ・モバイルブラウザ制約・ヘッドレス検証のしづらさから「スマホ × AI 開発」の前提に合わないため見送り。
5. **Unity**:
   - エコシステムは強力だが、GUI エディタ依存が極めて強く、WebGL ビルドも重いため見送り。
6. **バニラ DOM（フレームワークなし）**:
   - 依存最小だが、会話ダイアログ・インベントリ・スマホ向けタッチ UI の拡張と保守性を考慮し、React を採用。

---

## 4. 結果・影響 (Consequences)

### 肯定的な結果 (Positive)
- **完全コード駆動**: 街・建物・畑・害虫・テクスチャ・UI までテキストで管理でき、スマホから AI への指示だけで開発ループを完結できる。
- **即座の実機確認**: GitHub Pages への自動デプロイにより、スマホブラウザから直接ビジュアル・パフォーマンス・タッチ操作を確認できる。
- **既存資産の 100% 活用**: `src/domain/`、`src/usecases/`、`tests/`、`.github/workflows/deploy.yml` をそのまま活かして 3D 化へ移行できる。
- **明確なレイヤ分離**: Three.js は `src/infrastructure/three/`、React UI は `src/infrastructure/ui/` に隔離され、ドメイン純粋性を維持できる。

### トレードオフ・懸念事項 (Negative)
- **標準ユーティリティの自前実装**: カメラ追従、簡易コリジョン、オブジェクト配置、アニメーション補間等は必要に応じて軽量に実装する必要がある。
- **モバイル GPU 負荷への配慮**: ドローコール数や影・アウトライン負荷に注意し、手続き生成時のジオメトリ結合や `InstancedMesh` 活用等を意識する必要がある。
- **PR 単位のプレビュー URL なし**: GitHub Pages のみのため、`main` マージ後の配信画面で確認する運用となる（必要に応じて後から追加検討可能）。
- **追加依存**: `three`, `@types/three`, `react`, `react-dom`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`（および視覚検証用 `@playwright/test`）を導入する必要がある。
