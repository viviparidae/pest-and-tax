import { describe, it, expect, beforeEach } from "vitest";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { CropField } from "../../src/domain/entities/CropField";
import { CropType } from "../../src/domain/entities/Crop";
import { DefenseFacility } from "../../src/domain/entities/DefenseFacility";
import { Player } from "../../src/domain/entities/Player";
import { TickGameUseCase } from "../../src/usecases/TickGameUseCase";
import { WindTimerUseCase } from "../../src/usecases/WindTimerUseCase";
import { UpgradeDefenseUseCase } from "../../src/usecases/UpgradeDefenseUseCase";
import { PestRaid } from "../../src/domain/entities/PestRaid";

describe("US-DEF-01：安心タイマーの管理と防衛設備の保守", () => {
  let timer: SafetyTimer;
  let field: CropField;
  let defense: DefenseFacility;
  let player: Player;
  let pestRaid: PestRaid;
  let tickGameUseCase: TickGameUseCase;
  let windTimerUseCase: WindTimerUseCase;
  let upgradeDefenseUseCase: UpgradeDefenseUseCase;

  beforeEach(() => {
    timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 90 });
    field = new CropField();
    defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
    player = new Player({ initialGold: 100 });
    pestRaid = new PestRaid();

    tickGameUseCase = new TickGameUseCase({ timer, field, pestRaid });
    windTimerUseCase = new WindTimerUseCase({ timer, pestRaid });
    upgradeDefenseUseCase = new UpgradeDefenseUseCase({ timer, defense, player });
  });

  describe("AC-DEF-01：常時害虫の防衛境界と侵入後の食害猶予", () => {
    it("タイマー0秒では作物は無事で、害虫の食害開始から15秒後に未収穫作物が全滅する", () => {
      // 【前提】畑に未収穫の作物が植えられており、防衛設備が稼働している
      field.plant("plot-1", CropType.BASIC_TURNIP);
      field.plant("plot-2", CropType.PREMIUM_PUMPKIN);
      expect(field.getCropCount()).toBe(2);
      expect(timer.isExpired()).toBe(false);

      // 【もし】設備補給を行わずに実時間が経過し、安心タイマーが0秒に達した
      tickGameUseCase.execute(90);

      // 【ならば】タイマー切れ直後は害虫が防衛範囲の外におり、作物は残っている
      expect(timer.getRemainingSeconds()).toBe(0);
      expect(timer.isExpired()).toBe(true);
      expect(field.getCropCount()).toBe(2);

      // 害虫が畑に到達して食べ始めてから15秒間は猶予がある
      for (let i = 0; i < 40 && pestRaid.getStatus().phase !== "EATING"; i++) {
        tickGameUseCase.execute(0.25);
      }
      expect(pestRaid.getStatus().phase).toBe("EATING");
      expect(field.getCropCount()).toBe(2);
      tickGameUseCase.execute(pestRaid.getStatus().remainingGraceSeconds);
      expect(field.getCropCount()).toBe(0);
    });

    it("常時害虫モデルでは稼働中は境界で追い返され、タイマー切れ後の侵入と猶予経過で全滅し、猶予内の巻き直しで作物が守られる", () => {
      const raidTick = new TickGameUseCase({ timer, field, pestRaid });
      const raidWind = new WindTimerUseCase({ timer, pestRaid });
      field.plant("plot-1", CropType.BASIC_TURNIP);

      // 稼働中は境界で追い返され、作物は無事
      raidTick.execute(90);
      expect(timer.isExpired()).toBe(true);
      expect(pestRaid.isBreached()).toBe(false);
      expect(field.getCropCount()).toBe(1);

      // 防衛停止後に害虫が侵入・食害する
      for (let i = 0; i < 40 && pestRaid.getStatus().phase !== "EATING"; i++) {
        raidTick.execute(0.25);
      }
      expect(pestRaid.isBreached()).toBe(true);
      expect(pestRaid.getStatus().phase).toBe("EATING");
      expect(field.getCropCount()).toBe(1);

      // 猶予内に巻き直すと追い返されて作物は無事
      expect(raidWind.execute()).toBe("REPELLED");
      expect(pestRaid.isBreached()).toBe(false);
      expect(field.getCropCount()).toBe(1);

      // 再び停止して侵入させ、猶予終了まで放置すると全滅する
      raidTick.execute(90);
      for (let i = 0; i < 40 && pestRaid.getStatus().phase !== "EATING"; i++) {
        raidTick.execute(0.25);
      }
      expect(pestRaid.getStatus().phase).toBe("EATING");
      raidTick.execute(pestRaid.getStatus().remainingGraceSeconds);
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

