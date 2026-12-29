import { describe, it, expect, beforeEach } from "vitest";
import { GameController } from "../../src/adapters/controllers/GameController";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { CropField } from "../../src/domain/entities/CropField";
import { DefenseFacility } from "../../src/domain/entities/DefenseFacility";
import { Player } from "../../src/domain/entities/Player";
import { VillageTax } from "../../src/domain/entities/VillageTax";
import { VillagerNpc } from "../../src/domain/entities/VillagerNpc";
import { ScavengeSpot } from "../../src/domain/entities/ScavengeSpot";
import { CropGrowthStage, CropType } from "../../src/domain/entities/Crop";

describe("GameController Integration", () => {
  let controller: GameController;
  let timer: SafetyTimer;
  let field: CropField;
  let defense: DefenseFacility;
  let player: Player;
  let tax: VillageTax;
  let npc: VillagerNpc;

  beforeEach(() => {
    timer = new SafetyTimer({ maxSeconds: 90 });
    field = new CropField();
    defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
    player = new Player({ initialGold: 100 });
    tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 0 });
    npc = new VillagerNpc({
      id: "npc-1",
      name: "ポロン",
      message: "助けておくれ！",
      questTitle: "ネジ集め"
    });

    controller = new GameController({ timer, field, defense, player, tax, npc });
  });

  it("作物の植付から成長・収穫・出荷・納税・橋の開通・NPC対話までをコントローラー経由で一貫操作できる", () => {
    // 1. 作物の植え付けと成長
    const planted = controller.onPlantAndWater("plot-1", CropType.BASIC_TURNIP);
    expect(planted).toBe(true);

    controller.onTick(60); // 成長完了
    const harvested = controller.onHarvest("plot-1");
    expect(harvested).toBe(true);
    expect(player.getItemCount("turnip")).toBe(1);

    // 2. 一括出荷 (20G獲得)
    const earned = controller.onShipAll();
    expect(earned).toBe(20);
    expect(player.getGold()).toBe(120);

    // 3. 納税操作 (120G全額納税)
    const paid = controller.onPayTax(120);
    expect(paid).toBe(true);
    expect(controller.getHUDViewModel().taxAccumulated).toBe(120);
    expect(controller.getHUDViewModel().isBridgeOpened).toBe(false);

    // 4. 残り380Gを追加納税して橋を開通
    player.addGold(380);
    controller.onPayTax(380);
    expect(controller.getHUDViewModel().isBridgeOpened).toBe(true);

    // 5. 橋を渡って対岸へ
    const crossed = controller.onCrossBridge();
    expect(crossed).toBe(true);
    expect(controller.getHUDViewModel().currentArea).toBe("OPPOSITE_BANK");

    // 6. NPCと対話
    const talked = controller.onTalkToNpc();
    expect(talked).toBe(true);
    expect(controller.getHUDViewModel().mvpCleared).toBe(true);
    expect(controller.getHUDViewModel().activeDialogue?.name).toBe("ポロン");
    expect(controller.getHUDViewModel().isPaused).toBe(true); // 会話中は一時停止

    // 7. 会話終了
    controller.onFinishDialogue();
    expect(controller.getHUDViewModel().activeDialogue).toBeNull();
    expect(controller.getHUDViewModel().isPaused).toBe(false); // タイマー再開

    // 8. 野生採集
    const spot = new ScavengeSpot({ id: "wild-1", itemId: "scrap", itemCount: 1 });
    const scavenged = controller.onScavenge(spot);
    expect(scavenged).toBe(true);
    expect(player.getItemCount("scrap")).toBe(1);
  });

  it("畑1区画の近傍でだけメインボタンが有効になり、まく→育つ→収穫→またまけるが一巡する（所持金は増えない）", () => {
    // 初期位置（畑から離れている）では無効
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);
    expect(field.getCropCount()).toBe(0);

    // 対象畑（plot-1: x=-4, z=0.65）の右脇へ移動
    controller.onMove({ x: -1, y: -0.5 }, 0.6);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "PLANT",
      label: "まく",
      disabled: false
    });
    expect(controller.getHUDViewModel().activePlot?.stage).toBeNull();

    // 1. まく
    expect(controller.onMainAction()).toBe(true);
    expect(field.getCropCount()).toBe(1);
    expect(controller.getHUDViewModel().activePlot?.stage).toBe(CropGrowthStage.SEED);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "育成中",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);

    // 2. 育つ（芽 → 育成中）
    controller.onTick(15);
    expect(controller.getHUDViewModel().activePlot?.stage).toBe(CropGrowthStage.SPROUT);
    expect(controller.getHUDViewModel().mainAction?.disabled).toBe(true);

    controller.onTick(20); // 合計35秒
    expect(controller.getHUDViewModel().activePlot?.stage).toBe(CropGrowthStage.GROWING);
    expect(controller.getHUDViewModel().mainAction?.disabled).toBe(true);

    // 畑から離れている間は、育っても収穫ボタンにならない
    controller.onMove({ x: 1, y: 0.5 }, 0.6);
    controller.onTick(25); // 合計60秒
    expect(controller.getHUDViewModel().activePlot?.stage).toBe(CropGrowthStage.HARVESTABLE);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);

    // 畑に戻ると「収穫する」が有効になる
    controller.onMove({ x: -1, y: -0.5 }, 0.6);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "HARVEST",
      label: "収穫する",
      disabled: false
    });

    // 一時停止中は無効
    controller.onTogglePause();
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);
    controller.onTogglePause();

    // 3. 収穫する（所持金は増えない・出荷されない）
    expect(controller.onMainAction()).toBe(true);
    expect(player.getItemCount("turnip")).toBe(1);
    expect(player.getGold()).toBe(100);
    expect(field.getCropCount()).toBe(0);
    expect(controller.getHUDViewModel().activePlot?.stage).toBeNull();

    // 4. またまける
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "PLANT",
      label: "まく",
      disabled: false
    });
    expect(controller.onMainAction()).toBe(true);
    expect(field.getCropCount()).toBe(1);
    expect(controller.getHUDViewModel().activePlot?.stage).toBe(CropGrowthStage.SEED);

    // タイマー切れ後は無効になる
    controller.onTick(30);
    expect(controller.getHUDViewModel().isExpired).toBe(true);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);
  });

  it("樹脂コンテナのそばで出荷ボタンに切り替わり、収穫物があるときだけ出荷して所持金が増える", () => {
    // 初期位置から樹脂コンテナ（x=3.4, z=-1.6）の手前へ移動
    controller.onMove({ x: 1, y: -0.8 }, 0.8);

    // 収穫物が0個のときは無効な「出荷する」
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "SHIP",
      label: "出荷する",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);
    expect(controller.getHUDViewModel().gold).toBe(100);
    expect(controller.getHUDViewModel().shippingMessage).toBeNull();

    // カブ1個を持つと「出荷する」が有効になる
    player.addItem("turnip", 1);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "SHIP",
      label: "出荷する",
      disabled: false
    });

    // 一時停止中は無効で出荷できない
    controller.onTogglePause();
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);
    expect(player.getItemCount("turnip")).toBe(1);
    controller.onTogglePause();

    // 出荷すると所持金が20G増え、所持数が0になり、メッセージが出る
    expect(controller.onMainAction()).toBe(true);
    expect(player.getItemCount("turnip")).toBe(0);
    expect(controller.getHUDViewModel().gold).toBe(120);
    expect(controller.getHUDViewModel().shippingMessage).toBe("カブ×1を出荷して 20G");
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "SHIP",
      label: "出荷する",
      disabled: true
    });

    // 2.5秒経過でフィードバックメッセージが消える
    controller.onTick(2.5);
    expect(controller.getHUDViewModel().shippingMessage).toBeNull();

    // 複数種類をまとめて出荷
    player.addItem("turnip", 2);
    player.addItem("pumpkin", 1);
    expect(controller.onMainAction()).toBe(true);
    expect(player.getItemCount("turnip")).toBe(0);
    expect(player.getItemCount("pumpkin")).toBe(0);
    expect(controller.getHUDViewModel().gold).toBe(260);
    expect(controller.getHUDViewModel().shippingMessage).toBe(
      "カブ×2・カボチャ×1を出荷して 140G"
    );

    // タイマー切れ後は出荷できない
    player.addItem("turnip", 1);
    controller.onTick(90);
    expect(controller.getHUDViewModel().isExpired).toBe(true);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);
    expect(player.getItemCount("turnip")).toBe(1);
  });
});
