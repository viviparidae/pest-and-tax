import { describe, it, expect, beforeEach } from "vitest";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { CropField } from "../../src/domain/entities/CropField";
import { DefenseFacility } from "../../src/domain/entities/DefenseFacility";
import { Player } from "../../src/domain/entities/Player";
import { CropType } from "../../src/domain/entities/Crop";
import { PEST_GRACE_SECONDS } from "../../src/domain/entities/PestRaid";
import { VillageTax } from "../../src/domain/entities/VillageTax";
import { ScavengeSpot } from "../../src/domain/entities/ScavengeSpot";
import { GameController } from "../../src/adapters/controllers/GameController";

describe("E2E：『pest-and-tax』農園防衛・経済コアループ", () => {
  let timer: SafetyTimer;
  let field: CropField;
  let defense: DefenseFacility;
  let player: Player;
  let tax: VillageTax;
  let wildSpot: ScavengeSpot;
  let controller: GameController;

  beforeEach(() => {
    timer = new SafetyTimer({ maxSeconds: 90 });
    field = new CropField();
    defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
    player = new Player({ initialGold: 30 });
    tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 0 });
    wildSpot = new ScavengeSpot({ id: "wild-1", itemId: "wild_seed", itemCount: 2 });

    controller = new GameController({ timer, field, defense, player });
  });

  it("作物の育成、安心タイマーの保守、設備投資、害虫全滅、野生採集による再起までの全サイクルが破綻なく完結する", () => {
    // -------------------------------------------------------------
    // 1. 農園生活の開始と初期状態の確認
    // -------------------------------------------------------------
    let hud = controller.getHUDViewModel();
    expect(hud.timerDisplay).toBe("01:30");
    expect(hud.gold).toBe(30);
    expect(hud.cropCount).toBe(0);
    expect(tax.isBridgeOpened()).toBe(false);

    // -------------------------------------------------------------
    // 2. 基本作物（カブ）の種まきと水やり
    // -------------------------------------------------------------
    controller.onPlantAndWater("plot-1", CropType.BASIC_TURNIP);
    expect(field.getCropCount()).toBe(1);

    // 30秒経過（タイマーが減少し、作物が成長）
    controller.onTick(30);
    hud = controller.getHUDViewModel();
    expect(hud.timerDisplay).toBe("01:00"); // 60秒残り (1分00秒)
    expect(field.getCrop("plot-1")?.isHarvestable()).toBe(false);

    // -------------------------------------------------------------
    // 3. 手作業メンテ（ゼンマイ巻き）でタイマーを最大値に回復
    // -------------------------------------------------------------
    controller.onWind();
    hud = controller.getHUDViewModel();
    expect(hud.timerDisplay).toBe("01:30");
    expect(hud.gaugePercent).toBe(100);

    // さらに30秒経過（合計成長時間60秒到達 ➔ 収穫可能）
    controller.onTick(30);
    const crop = field.getCrop("plot-1");
    expect(crop?.isHarvestable()).toBe(true);

    // 収穫と出荷（20G獲得）
    const harvested = field.harvest("plot-1");
    player.addGold(harvested.getSellPrice());
    expect(player.getGold()).toBe(50); // 30G + 20G
    expect(field.getCropCount()).toBe(0);

    // -------------------------------------------------------------
    // 4. 防衛投資：所持金50Gを消費して設備を強化（タイマー上限180秒へ）
    // -------------------------------------------------------------
    const upgradeOk = controller.onUpgradeDefense(50);
    expect(upgradeOk).toBe(true);
    expect(player.getGold()).toBe(0);

    hud = controller.getHUDViewModel();
    expect(hud.defenseLevel).toBe(2);
    expect(hud.timerDisplay).toBe("02:30"); // 上限拡張差分が加算され150秒

    // ゼンマイを最大まで巻き直して180秒（3分）を確保
    controller.onWind();
    expect(controller.getHUDViewModel().timerDisplay).toBe("03:00");

    // -------------------------------------------------------------
    // 5. 高級作物（カボチャ：成長に180秒必要）の長期育成と出荷
    // -------------------------------------------------------------
    controller.onPlantAndWater("plot-pumpkin", CropType.PREMIUM_PUMPKIN);
    expect(field.getCropCount()).toBe(1);

    // AC-FARM-02に準拠: 育成の途中でゼンマイを巻き直してタイマーを維持
    controller.onTick(90);
    expect(field.getCrop("plot-pumpkin")?.isHarvestable()).toBe(false);
    controller.onWind(); // 途中で巻き直し

    // 残り90秒経過（合計180秒育成完了 ➔ 収穫可能）
    controller.onTick(90);
    const pumpkin = field.getCrop("plot-pumpkin");
    expect(pumpkin?.isHarvestable()).toBe(true);

    // 収穫・出荷で100G獲得
    const harvestedPumpkin = field.harvest("plot-pumpkin");
    player.addGold(harvestedPumpkin.getSellPrice());
    expect(player.getGold()).toBe(100);

    // -------------------------------------------------------------
    // 6. 村への納税（100G）
    // -------------------------------------------------------------
    player.spendGold(100);
    tax.contribute(100);
    expect(tax.getAccumulatedAmount()).toBe(100);
    expect(player.getGold()).toBe(0);

    // -------------------------------------------------------------
    // 7. 常時害虫の侵入による作物全滅シナリオ（フェイルセーフ動作の検証）
    // -------------------------------------------------------------
    // 新たにカブを植えるが、ゼンマイを巻き直さずに遠出を続け放置
    controller.onPlantAndWater("plot-doomed", CropType.BASIC_TURNIP);
    expect(field.getCropCount()).toBe(1);

    // タイマーが0秒に達するまで時間を進める (前の育成で90秒消費済みのため残り90秒)
    controller.onTick(90);

    // タイマー切れ直後は害虫が境界を越えて侵入前/侵入中で、猶予中は作物が残っている
    hud = controller.getHUDViewModel();
    expect(hud.isExpired).toBe(true);
    expect(hud.timerDisplay).toBe("00:00");
    expect(field.getCropCount()).toBe(1);

    // 害虫が防衛範囲に入ってから猶予時間を過ぎると、作物が全滅したことを検証
    for (let i = 0; i < 40 && controller.getHUDViewModel().pestRaid?.phase !== "EATING"; i++) {
      controller.onTick(0.25);
    }
    expect(controller.getHUDViewModel().pestRaid?.isBreached).toBe(true);
    expect(controller.getHUDViewModel().pestRaid?.phase).toBe("EATING");
    controller.onTick(
      controller.getHUDViewModel().pestRaid?.remainingGraceSeconds ?? PEST_GRACE_SECONDS
    );
    expect(field.getCropCount()).toBe(0); // 作物全滅

    // -------------------------------------------------------------
    // 8. 野生採集による再起（所持金0・作物0からのソフトロック回避）
    // -------------------------------------------------------------
    expect(player.getGold()).toBe(0);
    expect(field.getCropCount()).toBe(0);

    // プレイヤーがフィールドの野生採集スポットを調べる
    expect(wildSpot.canHarvest()).toBe(true);
    const scavenged = wildSpot.harvest();
    expect(scavenged).not.toBeNull();
    if (scavenged) {
      player.addItem(scavenged.itemId, scavenged.count);
    }

    expect(player.getItemCount("wild_seed")).toBe(2);

    // 再起：ゼンマイを巻き直し、野生の種を使って再度農園を立ち上げられることを確認
    controller.onWind();
    expect(controller.getHUDViewModel().isExpired).toBe(false);
    expect(controller.getHUDViewModel().timerDisplay).toBe("03:00");

    player.removeItem("wild_seed", 1);
    controller.onPlantAndWater("plot-revived", CropType.BASIC_TURNIP);
    expect(field.getCropCount()).toBe(1);
    expect(player.getItemCount("wild_seed")).toBe(1);
  });
});
