# pest-and-tax アーキテクチャ設計書 (Architecture Overview)

本ドキュメントは、[requirements.yml](../requirements/requirements.yml) で定義された要求仕様を満たすための、システムの全体構造、境界、Clean Architecture に基づく責務分離、および要求トレーサビリティを定義する。
画面構成・仮想コントローラー・カメラ・初期 3D マップ方針は [mobile-3d-mvp.md](../design/mobile-3d-mvp.md)、AI 開発時の運用ルールは [AGENTS.md](../../AGENTS.md) を参照。

---

## 1. アーキテクチャ原則

[architecture スキル](file:///workspaces/pest-and-tax/.agents/skills/architecture/SKILL.md) および [cording スキル](file:///workspaces/pest-and-tax/.agents/skills/cording/SKILL.md) に基づき、以下の原則を徹底する。

1. **ドメイン純粋性 (Domain Purity)**:
   - `src/domain/` は DOM、Canvas API、Web Audio、LocalStorage、タイマー関数（`setTimeout`/`requestAnimationFrame`）等の外部依存を一切持たない。
   - 純粋な TypeScript クラス、値オブジェクト（Value Objects）、状態機械として実装し、Node.js / Vitest 環境で 100% 高速かつ決定論的にテスト可能とする。
2. **依存の方向 (Dependency Rule)**:
   - 依存は常に外側（UI / Infrastructure）から内側（Domain）へ向かう。
   - `Infrastructure / Canvas -> Adapters / Controllers -> UseCases -> Domain`
3. **決定論的ゲームループ (Deterministic Game Loop)**:
   - ゲーム内時間（Tick）と描画（Render）を明確に分離する。
   - 会話やメニューによる一時停止（ポーズ）はドメイン状態として追跡し、描画ループが稼働していてもドメインの時間は完全停止する。
4. **ATDD / BDD 適合性**:
   - すべてのユースケースは `requirements.yml` の `AC-xxx` と 1対1 で対応し、受け入れテスト（`tests/acceptance/`）から直接実行・検証可能とする。

---

## 2. システム境界とコンポーネント構成 (C4 Model)

### 2.1 C4 Level 1: システムコンテキスト図 (System Context)

```mermaid
flowchart TD
    Player["プレイヤー (Player)"]
    Game["pest-and-tax Web アプリケーション\n(Three.js 3D / React UI / TypeScript)"]
    Storage["ブラウザ LocalStorage\n(セーブデータ・永続化)"]

    Player -->|"キーボード / マウス / タッチ操作"| Game
    Game -->|"3D画面描画 (60fps目標)\nHUD / SE・効果音"| Player
    Game -.->|"ゲーム状態の保存・読込"| Storage
```

### 2.2 C4 Level 2 & 3: レイヤード・アーキテクチャ (Clean Architecture)

```mermaid
flowchart TD
    subgraph UI_Infrastructure ["Infrastructure & Presentation (外層)"]
        ThreeRenderer["Three3DRenderer\n(Three.js 手続き生成 / Toon・輪郭線描画)"]
        ReactUI["React HUD / Dialog UI\n(HTML/CSS オーバーレイ / タッチUI)"]
        InputAdapter["InputAdapter\n(キーボード / タッチ入力受付)"]
        RAFGameLoop["RequestAnimationFrameLoop\n(可変描画ループ)"]
        LocalStorageRepo["LocalStorageRepository\n(永続化アダプタ)"]
    end

    subgraph Adapters ["Adapters / Boundary (境界層)"]
        GameController["GameController\n(入力イベントからユースケース呼出)"]
        HUDPresenter["HUDPresenter\n(ドメイン状態をUI表示形式へ変換)"]
        GameStateRepositoryPort["IGameStateRepository\n(永続化インターフェース)"]
    end

    subgraph UseCases ["Application UseCases (ユースケース層)"]
        TickGameUC["TickGameUseCase\n(実時間進行 / 常時害虫・食害全滅判定)"]
        WindTimerUC["WindTimerUseCase\n(ゼンマイ巻き・簡易メンテ)"]
        UpgradeDefenseUC["UpgradeDefenseUseCase\n(設備強化・タイマー上限拡張)"]
        FarmingUC["FarmingUseCase\n(種まき / 水やり / 収穫 / 出荷)"]
        PayTaxUC["PayTaxUseCase\n(納税 / 壊れた橋の修復判定)"]
        ExploreUC["ExploreUseCase\n(エリア移動 / 野生採集 / NPC対話)"]
    end

    subgraph Domain ["Pure Domain (ドメイン層 - 依存なし)"]
        SafetyTimer["SafetyTimer (Entity)\n(残り秒数, 上限秒数, 一時停止フラグ)"]
        PestRaid["PestRaid (Entity)\n(常時接近・防衛境界追い返し・食害猶予)"]
        CropField["CropField (Aggregate)\n(耕作区画, 作物リスト)"]
        Crop["Crop (Entity)\n(種類: 基本/高級, 成長度, 水分)"]
        DefenseFacility["DefenseFacility (Entity)\n(レベル, タイマー上限倍率)"]
        VillageTax["VillageTax (Entity)\n(目標額: 500G, 累計額, 橋復旧フラグ)"]
        PlayerEntity["Player (Entity)\n(位置, 所持金, インベントリ)"]
        ScavengeSpot["ScavengeSpot (Entity)\n(野生資材・種の再起スポット)"]
    end

    ThreeRenderer --> HUDPresenter
    ReactUI --> HUDPresenter
    ReactUI --> GameController
    InputAdapter --> GameController
    RAFGameLoop --> GameController

    GameController --> TickGameUC
    GameController --> WindTimerUC
    GameController --> UpgradeDefenseUC
    GameController --> FarmingUC
    GameController --> PayTaxUC
    GameController --> ExploreUC

    TickGameUC --> SafetyTimer
    TickGameUC --> CropField
    TickGameUC --> PestRaid
    WindTimerUC --> SafetyTimer
    WindTimerUC --> PestRaid
    UpgradeDefenseUC --> DefenseFacility
    UpgradeDefenseUC --> SafetyTimer
    FarmingUC --> CropField
    FarmingUC --> PlayerEntity
    PayTaxUC --> VillageTax
    PayTaxUC --> PlayerEntity
    ExploreUC --> ScavengeSpot
    ExploreUC --> PlayerEntity
    ExploreUC --> SafetyTimer

    LocalStorageRepo -.->|implements| GameStateRepositoryPort
```

---

## 3. ドメインモデル設計 (Domain Model)

各エンティティ・値オブジェクトの責務と関係性を以下に定義する。

```mermaid
classDiagram
    class SafetyTimer {
        -number currentSeconds
        -number maxSeconds
        -boolean isPaused
        +tick(deltaSeconds: number): TimerTickResult
        +wind(): void
        +upgradeMax(newMaxSeconds: number): void
        +pause(): void
        +resume(): void
        +isExpired(): boolean
        +getRemainingDisplay(): string
    }

    class CropType {
        <<enumeration>>
        BASIC_TURNIP
        PREMIUM_PUMPKIN
    }

    class Crop {
        -string id
        -CropType type
        -number growthTimeSeconds
        -number currentGrowthSeconds
        -boolean isWatered
        -boolean isHarvestable
        -boolean isWithered
        +water(): void
        +grow(deltaSeconds: number): void
        +wither(): void
        +harvest(): CropItem
    }

    class CropField {
        -Map~string, Crop~ plots
        +plant(plotId: string, type: CropType): void
        +water(plotId: string): void
        +tick(deltaSeconds: number): void
        +witherAll(): void
        +harvest(plotId: string): CropItem
    }

    class DefenseFacility {
        -number level
        -number maxTimerSeconds
        +upgrade(goldCost: number): number
        +getMaxTimer(): number
    }

    class VillageTax {
        -number targetAmount
        -number accumulatedAmount
        -boolean isBridgeRepaired
        +contribute(amount: number): number
        +isBridgeOpened(): boolean
    }

    class Player {
        -Vector2 position
        -number gold
        -Inventory inventory
        +addGold(amount: number): void
        +spendGold(amount: number): boolean
        +addToInventory(item: Item): void
        +removeFromInventory(itemId: string): Item
    }

    CropField "1" *-- "*" Crop
    Crop --> CropType
    Player "1" *-- "1" Inventory
```

### 3.1 主要ビジネスルールの不変条件 (Invariants)
1. **常時害虫と防衛停止時の侵入・作物全滅**:
   - 防衛稼働中（`SafetyTimer.isExpired() === false`）は、常時畑をめがけて接近する害虫が防衛範囲の境界で追い返され、再出現を循環する。
   - `SafetyTimer.isExpired() === true` で装置が止まると害虫が防衛範囲を突破して畑へ侵入し、食害を始めてから15秒以内に `wind()` されなければ `CropField.witherAll()` が実行されて未収穫作物が全滅する。全滅後は害虫が撤退し、常時襲来の循環に戻る。
2. **高級作物の時間制約**:
   - `CropType.PREMIUM_PUMPKIN.growthTimeSeconds`（例: 180秒） > 初期 `SafetyTimer.maxSeconds`（例: 90秒）。
   - 途中で `wind()` を行うか、`DefenseFacility.upgrade()` でタイマー上限を拡張しなければ収穫まで生存できない。
3. **インフラ復旧条件**:
   - `VillageTax.accumulatedAmount >= 500` となった時点で `isBridgeRepaired` が恒久的に `true` に遷移する。
4. **ポーズ中のドメイン時間停止**:
   - ダイアログ・メニュー表示中は `SafetyTimer.isPaused === true` となり、Tick が実行されても `currentSeconds` および作物の `currentGrowthSeconds` は一切進まない。

---

## 4. コアシナリオ・シーケンス設計

### 4.1 シナリオ 1: 実時間 Tick と常時害虫・防衛停止時の作物全損

```mermaid
sequenceDiagram
    autonumber
    actor Player as プレイヤー
    participant RAF as RAFGameLoop
    participant Controller as GameController
    participant TickUC as TickGameUseCase
    participant Timer as SafetyTimer
    participant Pest as PestRaid
    participant Field as CropField
    participant Presenter as HUDPresenter

    RAF->>Controller: update(deltaTime)
    Controller->>TickUC: execute(deltaTime)
    alt ポーズ中 (ダイアログ開等)
        TickUC->>Timer: isPaused()
        Timer-->>TickUC: true
        Note over TickUC: 時間進行・害虫移動をスキップ
    else 通常プレイ中
        TickUC->>Timer: tick(deltaTime)
        alt タイマー残り時間 > 0 (防衛稼働中)
            TickUC->>Field: tick(activeSeconds) (作物の成長)
            TickUC->>Pest: tick(activeSeconds, isDefenseActive=true)
            Note over Pest: 害虫は防衛範囲の境界で追い返され循環
        else タイマーが 0 (防衛停止中)
            TickUC->>Pest: tick(overflowSeconds, isDefenseActive=false)
            Note over Pest: 害虫が防衛範囲を突破し畑で食害開始
            alt 猶予終了 (畑侵入から15秒)
                TickUC->>Field: witherAll()
                TickUC->>Pest: markDevastated(hadCrops)
                Note over Pest: 撤退後に常時襲来の循環へ戻る
            end
        end
    end
    TickUC-->>Controller: GameStateSnapshot
    Controller->>Presenter: present(GameStateSnapshot)
    Presenter-->>Player: HUD更新 (ゼンマイゲージ減少 / 侵入警告・全損アラート)
```

### 4.2 シナリオ 2: 収穫・出荷・納税・橋の修復開通

```mermaid
sequenceDiagram
    autonumber
    actor Player as プレイヤー
    participant Controller as GameController
    participant FarmUC as FarmingUseCase
    participant TaxUC as PayTaxUseCase
    participant PlayerEntity as Player
    participant Field as CropField
    participant Tax as VillageTax

    Player->>Controller: 出荷箱インタラクト(作物出荷)
    Controller->>FarmUC: shipCrops(cropIds)
    FarmUC->>PlayerEntity: addGold(salesAmount)
    FarmUC-->>Controller: 出荷完了 (所持金増加)

    Player->>Controller: 納税箱インタラクト(納税 200G)
    Controller->>TaxUC: payTax(amount: 200)
    TaxUC->>PlayerEntity: spendGold(200)
    TaxUC->>Tax: contribute(200)
    alt 累計納税額 >= 500G
        Tax->>Tax: repairBridge() (橋開通)
        Tax-->>TaxUC: BridgeRepairedEvent
    end
    TaxUC-->>Controller: TaxResult (橋開通フラグ: true)
    Controller-->>Player: 橋開通演出 & 対岸通行解禁
```

---

## 5. ディレクトリ構造

Clean Architecture および [cording スキル](file:///workspaces/pest-and-tax/.agents/skills/cording/SKILL.md) の標準構成に準拠する。

```text
pest-and-tax/
├── requirements.yml               # 要件仕様書 (Single Source of Truth)
├── docs/
│   ├── architecture/
│   │   └── overview.md            # 本ドキュメント
│   └── adr/                       # アーキテクチャ決定記録 (ADR)
│       ├── ADR-001-clean-architecture-for-game-core.md
│       ├── ADR-002-deterministic-game-loop-and-time-management.md
│       ├── ADR-003-web-canvas2d-rendering-pipeline.md # Superseded by ADR-004
│       └── ADR-004-threejs-react-web-3d-stack.md      # 現行 (Three.js + React)
├── src/
│   ├── domain/                    # 純粋ドメイン層 (Zero external dependencies)
│   │   ├── entities/
│   │   │   ├── SafetyTimer.ts
│   │   │   ├── PestRaid.ts
│   │   │   ├── Crop.ts
│   │   │   ├── CropField.ts
│   │   │   ├── DefenseFacility.ts
│   │   │   ├── VillageTax.ts
│   │   │   └── Player.ts
│   │   └── valueobjects/
│   │       ├── Vector2.ts
│   │       └── Inventory.ts
│   ├── usecases/                  # アプリケーションユースケース
│   │   ├── TickGameUseCase.ts
│   │   ├── WindTimerUseCase.ts
│   │   ├── UpgradeDefenseUseCase.ts
│   │   ├── FarmingUseCase.ts
│   │   ├── PayTaxUseCase.ts
│   │   └── ExploreUseCase.ts
│   ├── adapters/                  # 境界変換層
│   │   ├── controllers/
│   │   │   └── GameController.ts
│   │   ├── presenters/
│   │   │   └── HUDPresenter.ts
│   │   └── ports/
│   │       └── IGameStateRepository.ts
│   └── infrastructure/            # 技術詳細・具象実装
│       ├── three/                 # 3D描画 (Three.js / 手続き生成 / シェーダー)
│       │   ├── ThreeSceneRenderer.ts
│       │   └── ProceduralAssets.ts
│       ├── ui/                    # HTML/CSS オーバーレイ (React HUD / ダイアログ)
│       │   ├── App.tsx
│       │   └── components/
│       ├── input/                 # キーボード・タッチ入力抽象化
│       │   └── InputAdapter.ts
│       ├── loop/
│       │   └── RequestAnimationFrameLoop.ts
│       └── storage/
│           └── LocalStorageGameStateRepository.ts
└── tests/
    ├── acceptance/                # BDD受け入れテスト (AC-xxxと1対1)
    │   ├── SafetyTimer.acceptance.test.ts
    │   ├── Farming.acceptance.test.ts
    │   ├── TaxAndBridge.acceptance.test.ts
    │   ├── Recovery.acceptance.test.ts
    │   └── HUDAndPause.acceptance.test.ts
    ├── unit/                      # ドメイン・ユースケース単体テスト
    │   ├── domain/
    │   └── usecases/
    └── integration/               # 結合テスト (Repository / GameController)
```

---

## 6. 要求トレーサビリティ・マトリクス

[requirements.yml](file:///workspaces/pest-and-tax/requirements.yml) の各要求と本アーキテクチャの対応付けを示す。

| 要求 ID | 要求概要 | ドメイン層 | ユースケース層 | インフラ・プレゼンテーション層 |
| :--- | :--- | :--- | :--- | :--- |
| `AC-DEF-01` | 常時害虫の防衛境界ブロック・停止時の侵入と猶予後の作物全損 | `SafetyTimer`, `PestRaid`, `CropField.witherAll()` | `TickGameUseCase` | `HUDPresenter`, `ReactUI`, `ThreeSceneRenderer` |
| `AC-DEF-02` | 手作業メンテによるタイマー回復・害虫追い返し | `SafetyTimer.wind()`, `PestRaid.onWind()` | `WindTimerUseCase` | `GameController`, `InputAdapter` |
| `AC-DEF-03` | 資金投資によるタイマー上限拡張 | `DefenseFacility.upgrade()`, `SafetyTimer.upgradeMax()` | `UpgradeDefenseUseCase` | `GameController`, `HUDPresenter`, `ReactUI` |
| `AC-FARM-01` | 基本作物の種まき・水やり・収穫 | `CropField.plant()`, `Crop.grow()` | `FarmingUseCase` | `ThreeSceneRenderer`, `ReactUI` |
| `AC-FARM-02` | 高級作物の育成（タイマー維持必須） | `CropType.PREMIUM_PUMPKIN` | `FarmingUseCase`, `TickGameUseCase` | `ThreeSceneRenderer` |
| `AC-FARM-03` | 出荷箱による売却・資金獲得 | `Player.addGold()`, `CropField.harvest()` | `FarmingUseCase` | `HUDPresenter`, `ReactUI` |
| `AC-TAX-01` | 累積納税と目標進捗 | `VillageTax.contribute()`, `Player.spendGold()` | `PayTaxUseCase` | `HUDPresenter`, `ReactUI` |
| `AC-TAX-02` | 目標達成による橋開通 | `VillageTax.isBridgeOpened()` | `PayTaxUseCase` | `ThreeSceneRenderer` |
| `AC-EXPL-01` | 対岸到達と住民NPC遭遇（MVPクリア） | `Player.position`, `VillageTax.isBridgeRepaired` | `ExploreUseCase` | `ThreeSceneRenderer`, `HUDPresenter`, `ReactUI` |
| `AC-RECOV-01` | 野生採集によるソフトロック防止 | `ScavengeSpot`, `Player.addToInventory()` | `ExploreUseCase` | `ThreeSceneRenderer`, `ReactUI` |
| `AC-UI-01` | ゼンマイゲージと残り時間のHUD表示 | `SafetyTimer.getRemainingDisplay()` | `HUDPresenter` | `ReactUI` |
| `AC-UI-02` | 会話・メニュー中のタイマー停止 | `SafetyTimer.pause()`, `SafetyTimer.resume()` | `TickGameUseCase` | `GameController`, `ReactUI` |
| `NFR-PERF-01` | ブラウザ描画と低遅延 | - | - | `RequestAnimationFrameLoop`, `ThreeSceneRenderer` |
| `NFR-REL-01` | 実時間タイマー精度・ポーズ完全性 | `SafetyTimer` | `TickGameUseCase` | `RequestAnimationFrameLoop` |

