# ADR-001: ゲームコアロジックにおける Clean Architecture の採用

- **ステータス**: 承認 (Accepted)
- **日付**: 2026-10-15
- **意思決定者**: 開発チーム
- **関連要求**: [requirements.yml](file:///workspaces/pest-and-tax/requirements.yml) (`BR-01`, 全 `US-xxx`, 全 `AC-xxx`)

---

## 1. コンテキスト (Context)

『pest-and-tax』は、リアルタイムの害虫防衛、ハタケの安心タイマー減算、作物の多段階成長、納税によるインフラ復旧、NPCとの対話イベントなど、密結合しやすい多様なゲームメカニクスを含んでいる。

一般的なゲーム開発手法（Canvasや描画ループ内に状態やビジネスルールをベタ書きする構造）を採用した場合、以下の深刻な問題が発生する：
1. **テスト容易性の著しい低下**: ブラウザ実機やCanvas描画がなければタイマーゼロ時の全滅判定や経済計算をテストできず、ATDD（受け入れテスト駆動開発）が形骸化する。
2. **プラットフォーム・描画エンジンへのロックイン**: 描画API（Canvas 2D / WebGL / 他エンジン）とゲームルールが癒着し、仕様変更やリファクタリングが極めて高リスクになる。
3. **副作用の制御不能**: 会話中のタイマー停止や野生採集の再起処理など、状態の遷移が分散しバグが温床化する。

## 2. 意思決定 (Decision)

プロジェクト全体で **Clean Architecture（クリーンアーキテクチャ）** を採用し、以下のレイヤ境界と依存ルールを厳格に適用する：

1. **Pure Domain (`src/domain/`)**:
   - `SafetyTimer`, `CropField`, `Crop`, `DefenseFacility`, `VillageTax`, `Player` 等のエンティティと値オブジェクトを配置。
   - DOM、Canvas、Web Audio、ブラウザAPI、外部ライブラリへの依存を一切禁止（純粋 TypeScript）。
2. **UseCases (`src/usecases/`)**:
   - `TickGameUseCase`, `WindTimerUseCase`, `FarmingUseCase`, `PayTaxUseCase` などのアプリケーション操作を集約。
   - `requirements.yml` の各受け入れ基準（`AC-xxx`）と1対1で対応。
3. **Adapters & Infrastructure (`src/adapters/`, `src/infrastructure/`)**:
   - キー入力、Canvas 2D レンダリング、LocalStorage 保存などの技術詳細を外層に閉じ込め、インターフェース経由で内層に接続する。

## 3. 結果・影響 (Consequences)

### 肯定的な結果 (Positive)
- **ヘッドレスかつ高速な受け入れテスト**: Node.js / Vitest 上でミリ秒単位で全 `AC-xxx` の受け入れテストを自動実行可能。
- **ドメインロジックの高い保守性**: 害虫被害計算や納税ルールなどの不変条件がドメインモデルにカプセル化され、変更が安全に行える。
- **将来的な描画系の置換容易性**: 将来的に PixiJS や WebGL、スタンドアロン環境へ移行する場合でも、`domain` と `usecases` は1行も変更せず流用可能。

### トレードオフ・懸念事項 (Negative)
- **クラス数・ボイラープレートの増加**: コントローラーやプレゼンター、DTOの受け渡し層が必要となる。
- **学習コスト**: ゲーム開発者にとって標準的なエンティティ・コンポーネント・システム（ECS）やモノリシックなGameLoopと比べ、レイヤ境界への意識が求められる。

