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
import { FARM_PLOT_BOXES } from "../../src/domain/WorldCollision";
import {
  PEST_COUNT,
  PEST_GRACE_SECONDS,
  PEST_RETREAT_SECONDS
} from "../../src/domain/entities/PestRaid";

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
      message:
        "おお、橋を直してくれたのか！\n納めものまでしてくれて、本当にありがとう。\nこれで向こう岸へも安心して渡れるのう。\n畑の害虫には、ぜんまいの装置が頼りじゃ。\n次はもっと役立つ発明を考えたいものじゃな。",
      questTitle: ""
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
    expect(controller.getHUDViewModel().mvpCleared).toBe(false);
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

  it("ポロンの近くで話し、会話中は害虫も止まり、会話終了後は一度だけクリア表示状態になる", () => {
    player = new Player({
      initialPosition: {
        x: 0.55,
        z: -7
      }
    });
    tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 500 });
    controller = new GameController({ timer, field, defense, player, tax, npc });
    controller.setGameTimeScale(20);
    controller.onPlantAndWater("plot-1", CropType.BASIC_TURNIP);
    expect(controller.getHUDViewModel().mainAction?.type).not.toBe("TALK");

    controller.onMove({ x: 0, y: -1 }, 1.7);
    expect(controller.getHUDViewModel().currentArea).toBe("OPPOSITE_BANK");

    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "TALK",
      label: "はなす",
      disabled: false
    });
    expect(controller.onMainAction()).toBe(true);
    const firstDialogue = controller.getHUDViewModel().activeDialogue;
    expect(firstDialogue?.message.split("\n")).toHaveLength(5);
    expect(controller.getHUDViewModel().isPaused).toBe(true);

    const pestsDuringDialogue = controller.getPestSnapshots();
    const timerDuringDialogue = timer.getRemainingSeconds();
    const cropGrowthDuringDialogue = field.getCrop("plot-1")?.getGrowthProgress();
    controller.onTick(10);
    expect(controller.getPestSnapshots()).toEqual(pestsDuringDialogue);
    expect(timer.getRemainingSeconds()).toBe(timerDuringDialogue);
    expect(field.getCrop("plot-1")?.getGrowthProgress()).toBe(cropGrowthDuringDialogue);
    expect(controller.getHUDViewModel().mvpCleared).toBe(false);

    expect(controller.onMainAction()).toBe(true);
    expect(controller.getHUDViewModel().mvpCleared).toBe(true);
    expect(controller.getHUDViewModel().activeDialogue).toBeNull();
    expect(controller.getHUDViewModel().isPaused).toBe(false);

    expect(controller.onMainAction()).toBe(true);
    const repeatDialogue = controller.getHUDViewModel().activeDialogue;
    expect(repeatDialogue?.message.split("\n")).toHaveLength(1);
    expect(controller.getHUDViewModel().mvpCleared).toBe(true);
    expect(controller.onMainAction()).toBe(true);
    expect(controller.getHUDViewModel().mvpCleared).toBe(true);
  });

  it("納税箱で所持金を分納し、目標額を超えずに橋を開通できる", () => {
    const tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 200 });
    const player = new Player({
      initialGold: 120,
      initialPosition: { x: 2.2, z: -6.8 }
    });
    const controller = new GameController({
      timer: new SafetyTimer({ maxSeconds: 90 }),
      field: new CropField(),
      defense: new DefenseFacility({ level: 1, maxTimerSeconds: 90 }),
      player,
      tax
    });

    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "TAX",
      label: "納税する",
      disabled: false
    });
    expect(controller.onMainAction()).toBe(true);
    expect(player.getGold()).toBe(0);
    expect(tax.getAccumulatedAmount()).toBe(320);
    expect(controller.getHUDViewModel().feedbackMessage).toBe(
      "120G納税した（累計320/500G）"
    );
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "TAX",
      label: "納税する",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);

    player.addGold(500);
    expect(controller.onMainAction()).toBe(true);
    expect(player.getGold()).toBe(320);
    expect(tax.getAccumulatedAmount()).toBe(500);
    expect(tax.isBridgeOpened()).toBe(true);
    expect(controller.getHUDViewModel().feedbackMessage).toBe(
      "180G納税した（累計500/500G）橋が直った！"
    );
  });

  it("修復前は橋を渡れず、500G納税後は歩いて対岸へ渡れる", () => {
    const tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 0 });
    const player = new Player({
      initialGold: 500,
      initialPosition: { x: -0.2, z: -7 }
    });
    const controller = new GameController({
      timer: new SafetyTimer({ maxSeconds: 90 }),
      field: new CropField(),
      defense: new DefenseFacility({ level: 1, maxTimerSeconds: 90 }),
      player,
      tax
    });

    controller.onMove({ x: 0, y: -1 }, 2);
    expect(player.getPosition().z).toBeGreaterThan(-9.2);

    expect(controller.onPayTax(500)).toBe(true);
    controller.onMove({ x: 0, y: -1 }, 2);
    expect(player.getPosition().z).toBeLessThan(-13);
    expect(controller.getHUDViewModel().currentArea).toBe("OPPOSITE_BANK");
  });

  it("近づいた畑ごとにメインボタンが切り替わり、4区画すべてで作物を収穫できる", () => {
    for (const plot of FARM_PLOT_BOXES) {
      const field = new CropField();
      const approachOffset = plot.id === "plot-2" || plot.id === "plot-3" ? -1.2 : 1.2;
      const player = new Player({
        initialGold: 100,
        initialPosition: { x: plot.x, z: plot.z + approachOffset }
      });
      const controller = new GameController({
        timer: new SafetyTimer({ maxSeconds: 90 }),
        field,
        defense: new DefenseFacility({ level: 1, maxTimerSeconds: 90 }),
        player
      });

      expect(controller.getHUDViewModel().mainAction).toEqual({
        type: "PLANT",
        label: "まく",
        disabled: false
      });
      expect(controller.getHUDViewModel().activePlot?.plotId).toBe(plot.id);
      expect(controller.onMainAction()).toBe(true);
      controller.onTick(60);
      expect(controller.getHUDViewModel().mainAction).toEqual({
        type: "HARVEST",
        label: "収穫する",
        disabled: false
      });
      expect(controller.getHUDViewModel().pestRaid?.targetPlotId).toBe(plot.id);
      expect(controller.onMainAction()).toBe(true);
      expect(player.getItemCount("turnip")).toBe(1);
    }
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

  it("防衛設備のそばでぜんまいボタンに切り替わり、満タン以外やタイマー切れから巻き直して通常状態に戻せる", () => {
    // 先に作物を1つ植えておく
    expect(controller.onPlantAndWater("plot-1", CropType.BASIC_TURNIP)).toBe(true);
    expect(field.getCropCount()).toBe(1);

    // 初期位置（防衛設備から離れている）では無効
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });

    // 防衛設備（x=-2.6, z=-4.0）の右脇へ移動
    controller.onMove({ x: 0, y: -1 }, 1.48);
    controller.onMove({ x: -1, y: 0 }, 0.35);

    // 満タン時は無効表示で巻けない
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "WIND",
      label: "ぜんまいを巻く",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);
    expect(controller.getHUDViewModel().feedbackMessage).toBeNull();

    // 30秒経過して満タンでなくなると有効になる
    controller.onTick(30);
    expect(controller.getHUDViewModel().timerDisplay).toBe("01:00");
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "WIND",
      label: "ぜんまいを巻く",
      disabled: false
    });

    // 一時停止中は無効で巻けない
    controller.onTogglePause();
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);
    expect(controller.getHUDViewModel().timerDisplay).toBe("01:00");
    controller.onTogglePause();

    // ぜんまいを巻くと全回復し、フィードバックバナーが出る
    expect(controller.onMainAction()).toBe(true);
    expect(controller.getHUDViewModel().timerDisplay).toBe("01:30");
    expect(controller.getHUDViewModel().gaugePercent).toBe(100);
    expect(controller.getHUDViewModel().feedbackMessage).toBe("ぜんまいを巻いた");
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "WIND",
      label: "ぜんまいを巻く",
      disabled: true
    });

    // 2.5秒経過でフィードバックバナーが消える
    controller.onTick(2.5);
    expect(controller.getHUDViewModel().feedbackMessage).toBeNull();

    // タイマーを0秒まで進めて切れ状態にする（猶予中はまだ作物が残っている）
    controller.onTick(90);
    expect(controller.getHUDViewModel().isExpired).toBe(true);
    expect(controller.getHUDViewModel().timerDisplay).toBe("00:00");
    expect(controller.getHUDViewModel().gaugePercent).toBe(0);
    expect(field.getCropCount()).toBe(1);

    // 害虫が畑に入ってから猶予15秒を過ぎると作物が全滅する
    for (
      let i = 0;
      i < 40 && controller.getHUDViewModel().pestRaid?.phase !== "EATING";
      i++
    ) {
      controller.onTick(0.25);
    }
    expect(controller.getHUDViewModel().pestRaid?.isBreached).toBe(true);
    expect(controller.getHUDViewModel().pestRaid?.phase).toBe("EATING");
    const remainGrace =
      controller.getHUDViewModel().pestRaid?.remainingGraceSeconds ?? PEST_GRACE_SECONDS;
    controller.onTick(remainGrace);
    expect(field.getCropCount()).toBe(0);

    // 切れている間も防衛設備のそばでは「ぜんまいを巻く」が有効
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "WIND",
      label: "ぜんまいを巻く",
      disabled: false
    });

    // 防衛設備から離れて畑のそばに行っても、切れている間は無効のまま
    controller.onMove({ x: 1, y: 0 }, 0.35);
    controller.onMove({ x: 0, y: 1 }, 1.48);
    controller.onMove({ x: -1, y: -0.5 }, 0.6);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);

    // 樹脂コンテナのそばでも、切れている間は無効のまま
    player.addItem("turnip", 1);
    controller.onMove({ x: 1, y: 0.5 }, 0.6);
    controller.onMove({ x: 1, y: -0.8 }, 0.8);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "NONE",
      label: "たいき",
      disabled: true
    });
    expect(controller.onMainAction()).toBe(false);

    // 防衛設備に戻って巻き直すと通常状態に戻る
    const pos = controller.getPlayerPosition();
    controller.onMove({ x: -1, y: 0 }, (pos.x - -1.47) / 4.2);
    controller.onMove({ x: 0, y: -1 }, (pos.z - -4.0) / 4.2);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "WIND",
      label: "ぜんまいを巻く",
      disabled: false
    });
    expect(controller.onMainAction()).toBe(true);
    expect(controller.getHUDViewModel().isExpired).toBe(false);
    expect(controller.getHUDViewModel().timerDisplay).toBe("01:30");
    expect(controller.getHUDViewModel().gaugePercent).toBe(100);
    expect(controller.getHUDViewModel().feedbackMessage).toBe("ぜんまいを巻いた");
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "WIND",
      label: "ぜんまいを巻く",
      disabled: true
    });

    // 回復後は畑のそばで通常どおり「まく」が有効になる
    controller.onMove({ x: 1, y: 0 }, 0.35);
    controller.onMove({ x: 0, y: 1 }, 1.48);
    controller.onMove({ x: -1, y: -0.5 }, 0.6);
    expect(controller.getHUDViewModel().mainAction).toEqual({
      type: "PLANT",
      label: "まく",
      disabled: false
    });
  });

  it("稼働中は害虫が畑に入れず、切れると侵入・食害し、猶予内の巻き直しで追い返せ、過ぎると全滅して去る", () => {
    expect(controller.onPlantAndWater("plot-1", CropType.BASIC_TURNIP)).toBe(true);

    // 稼働中は害虫が常に近づき境界で追い返されて畑に入れない
    controller.onTick(89);
    expect(controller.getHUDViewModel().pestRaid?.phase).toBe("GUARDED");
    expect(controller.getHUDViewModel().pestRaid?.isBreached).toBe(false);
    expect(controller.getPestSnapshots().length).toBeLessThanOrEqual(PEST_COUNT);
    expect(field.getCropCount()).toBe(1);

    // 切れたあと、害虫が防衛範囲を突破して畑に入り食べ始めるが、猶予中は作物が無事
    controller.onTick(1);
    expect(controller.getHUDViewModel().isExpired).toBe(true);
    for (let i = 0; i < 40 && controller.getHUDViewModel().pestRaid?.phase !== "EATING"; i++) {
      controller.onTick(0.25);
    }
    expect(controller.getHUDViewModel().pestRaid?.phase).toBe("EATING");
    expect(controller.getHUDViewModel().pestRaid?.isBreached).toBe(true);
    expect(controller.getHUDViewModel().pestRaid?.cropsDestroyed).toBe(false);
    expect(field.getCropCount()).toBe(1);

    // 猶予内に防衛設備で巻き直すと追い返して作物が無事
    controller.onMove({ x: 0, y: -1 }, 1.48);
    controller.onMove({ x: -1, y: 0 }, 0.35);
    expect(controller.onMainAction()).toBe(true);
    expect(controller.getHUDViewModel().isExpired).toBe(false);
    expect(controller.getHUDViewModel().timerDisplay).toBe("01:30");
    expect(controller.getHUDViewModel().feedbackMessage).toBe("害虫を追い返した");
    expect(controller.getHUDViewModel().pestRaid?.phase).toBe("GUARDED");
    expect(controller.getHUDViewModel().pestRaid?.isBreached).toBe(false);
    expect(field.getCropCount()).toBe(1);

    // 時間が進むと追い返された害虫は逃げて再び常時襲来の循環に戻る
    controller.onTick(PEST_RETREAT_SECONDS + 3);
    expect(controller.getHUDViewModel().pestRaid?.phase).toBe("GUARDED");
    expect(controller.getPestSnapshots().length).toBeGreaterThan(0);
    expect(field.getCropCount()).toBe(1);

    // 再びタイマー切れにして侵入させ、猶予15秒を放置すると全滅して害虫は去る
    controller.onTick(timer.getRemainingSeconds());
    expect(controller.getHUDViewModel().isExpired).toBe(true);
    for (let i = 0; i < 40 && controller.getHUDViewModel().pestRaid?.phase !== "EATING"; i++) {
      controller.onTick(0.25);
    }
    expect(controller.getHUDViewModel().pestRaid?.isBreached).toBe(true);
    expect(controller.getHUDViewModel().pestRaid?.phase).toBe("EATING");

    const remainingGrace =
      controller.getHUDViewModel().pestRaid?.remainingGraceSeconds ?? PEST_GRACE_SECONDS;
    controller.onTick(remainingGrace);
    expect(field.getCropCount()).toBe(0);
    expect(controller.getHUDViewModel().pestRaid?.cropsDestroyed).toBe(true);
    expect(controller.getHUDViewModel().pestRaid?.hadCropsOnDevastation).toBe(true);
    expect(controller.getHUDViewModel().pestRaid?.phase).toBe("DEVASTATED");

    // 全滅後に巻き直すと通常状態に戻る
    expect(controller.onMainAction()).toBe(true);
    expect(controller.getHUDViewModel().isExpired).toBe(false);
    expect(controller.getHUDViewModel().timerDisplay).toBe("01:30");
    expect(controller.getHUDViewModel().feedbackMessage).toBe("ぜんまいを巻いた");
  });
});
