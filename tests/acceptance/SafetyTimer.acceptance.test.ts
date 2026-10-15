import { describe, it, expect, beforeEach } from "vitest";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { CropField } from "../../src/domain/entities/CropField";
import { CropType } from "../../src/domain/entities/Crop";
import { DefenseFacility } from "../../src/domain/entities/DefenseFacility";
import { Player } from "../../src/domain/entities/Player";
import { TickGameUseCase } from "../../src/usecases/TickGameUseCase";
import { WindTimerUseCase } from "../../src/usecases/WindTimerUseCase";
import { UpgradeDefenseUseCase } from "../../src/usecases/UpgradeDefenseUseCase";

describe("US-DEF-01：安心タイマーの管理と防衛設備の保守", () => {
  let timer: SafetyTimer;
  let field: CropField;
  let defense: DefenseFacility;
  let player: Player;
  let tickGameUseCase: TickGameUseCase;
  let windTimerUseCase: WindTimerUseCase;
  let upgradeDefenseUseCase: UpgradeDefenseUseCase;

  beforeEach(() => {
    timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 90 });
    field = new CropField();
    defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
    player = new Player({ initialGold: 100 });

    tickGameUseCase = new TickGameUseCase({ timer, field });
    windTimerUseCase = new WindTimerUseCase({ timer });
    upgradeDefenseUseCase = new UpgradeDefenseUseCase({ timer, defense, player });
  });

  describe("AC-DEF-01：タイマーカウントダウンと0秒時の作物全損", () => {
    it("設備補給を行わずに実時間が経過し安心タイマーが0秒に達すると、未収穫の作物がすべて食害により全滅する", () => {
      // 【前提】畑に未収穫の作物が植えられており、防衛設備が稼働している
      field.plant("plot-1", CropType.BASIC_TURNIP);
      field.plant("plot-2", CropType.PREMIUM_PUMPKIN);
      expect(field.getCropCount()).toBe(2);
      expect(timer.isExpired()).toBe(false);

      // 【もし】設備補給を行わずに実時間が経過し、安心タイマーが0秒に達した (90秒経過)
      tickGameUseCase.execute(90);

      // 【ならば】安心タイマーは0秒になり、畑の未収穫作物がすべて消滅する
      expect(timer.getRemainingSeconds()).toBe(0);
      expect(timer.isExpired()).toBe(true);
      expect(field.getCropCount()).toBe(0);
    });
  });

  describe("AC-DEF-02：手作業メンテによるタイマー回復", () => {
    it("安心タイマーが減少している状態でゼンマイを巻くと、現在の最大上限値まで即座に回復する", () => {
      // 【前提】安心タイマーが最大上限値未満である（30秒消費）
      tickGameUseCase.execute(30);
      expect(timer.getRemainingSeconds()).toBe(60);
      expect(timer.getRemainingSeconds()).toBeLessThan(timer.getMaxSeconds());

      // 【もし】防衛設備に対して「ゼンマイを巻く」操作を実行した
      windTimerUseCase.execute();

      // 【ならば】安心タイマーが現在の最大上限値（90秒）まで回復する
      expect(timer.getRemainingSeconds()).toBe(90);
    });
  });

  describe("AC-DEF-03：資金投資による最大タイマー上限の拡張", () => {
    it("所持金を消費して設備強化を行うと、最大タイマー上限時間が増加する", () => {
      // 【前提】プレイヤーが設備投資に必要な資金（例: 50G）を所持している
      const upgradeCost = 50;
      expect(player.getGold()).toBe(100);
      const initialMax = timer.getMaxSeconds();

      // 【もし】設備強化を選択して指定の資金を消費した
      const result = upgradeDefenseUseCase.execute(upgradeCost);

      // 【ならば】資金が減額され、最大タイマー上限時間が増加する
      expect(result.success).toBe(true);
      expect(player.getGold()).toBe(50);
      expect(timer.getMaxSeconds()).toBeGreaterThan(initialMax);
      expect(defense.getLevel()).toBe(2);
    });
  });
});

