import { describe, it, expect, beforeEach } from "vitest";
import { GameController } from "../../src/adapters/controllers/GameController";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { CropField } from "../../src/domain/entities/CropField";
import { DefenseFacility } from "../../src/domain/entities/DefenseFacility";
import { Player } from "../../src/domain/entities/Player";
import { CropType } from "../../src/domain/entities/Crop";

describe("GameController Integration", () => {
  let controller: GameController;
  let timer: SafetyTimer;
  let field: CropField;
  let defense: DefenseFacility;
  let player: Player;

  beforeEach(() => {
    timer = new SafetyTimer({ maxSeconds: 90 });
    field = new CropField();
    defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
    player = new Player({ initialGold: 100 });

    controller = new GameController({ timer, field, defense, player });
  });

  it("コントローラーの操作とTickが連動し、HUD表示ViewModelが正しく更新される", () => {
    // 初期状態のHUD
    let hud = controller.getHUDViewModel();
    expect(hud.timerDisplay).toBe("01:30");
    expect(hud.gaugePercent).toBe(100);
    expect(hud.gold).toBe(100);
    expect(hud.cropCount).toBe(0);
    expect(hud.defenseLevel).toBe(1);
    expect(hud.isPaused).toBe(false);
    expect(hud.isExpired).toBe(false);

    // 作物の植え付け
    controller.onPlantAndWater("plot-1", CropType.BASIC_TURNIP);
    hud = controller.getHUDViewModel();
    expect(hud.cropCount).toBe(1);

    // 45秒経過 (タイマー半減)
    controller.onTick(45);
    hud = controller.getHUDViewModel();
    expect(hud.timerDisplay).toBe("00:45");
    expect(hud.gaugePercent).toBe(50);

    // ゼンマイ巻き操作
    controller.onWind();
    hud = controller.getHUDViewModel();
    expect(hud.timerDisplay).toBe("01:30");
    expect(hud.gaugePercent).toBe(100);

    // 一時停止操作
    controller.onTogglePause();
    hud = controller.getHUDViewModel();
    expect(hud.isPaused).toBe(true);

    controller.onTick(30); // 停止中のため減少しない
    hud = controller.getHUDViewModel();
    expect(hud.timerDisplay).toBe("01:30");

    // 再開
    controller.onTogglePause();
    expect(controller.getHUDViewModel().isPaused).toBe(false);

    // 防衛設備のアップグレード (費用50G)
    const success = controller.onUpgradeDefense(50);
    expect(success).toBe(true);

    hud = controller.getHUDViewModel();
    expect(hud.gold).toBe(50);
    expect(hud.defenseLevel).toBe(2);
    expect(hud.timerDisplay).toBe("03:00"); // 180秒
  });
});

