import { describe, it, expect, beforeEach } from "vitest";
import { CropField } from "../../src/domain/entities/CropField";
import { CropType } from "../../src/domain/entities/Crop";
import { Player } from "../../src/domain/entities/Player";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { FarmingUseCase } from "../../src/usecases/FarmingUseCase";
import { TickGameUseCase } from "../../src/usecases/TickGameUseCase";
import { WindTimerUseCase } from "../../src/usecases/WindTimerUseCase";
import { PestRaid } from "../../src/domain/entities/PestRaid";

describe("US-FARM-01：作物の育成・収穫・出荷による資金獲得", () => {
  let field: CropField;
  let player: Player;
  let timer: SafetyTimer;
  let farmingUseCase: FarmingUseCase;
  let tickGameUseCase: TickGameUseCase;
  let windTimerUseCase: WindTimerUseCase;
  let pestRaid: PestRaid;

  beforeEach(() => {
    field = new CropField();
    player = new Player({ initialGold: 10 });
    timer = new SafetyTimer({ maxSeconds: 90 });
    pestRaid = new PestRaid();

    farmingUseCase = new FarmingUseCase({ field, player });
    tickGameUseCase = new TickGameUseCase({ timer, field, pestRaid });
    windTimerUseCase = new WindTimerUseCase({ timer, pestRaid });
  });

  describe("AC-FARM-01：基本作物の種まき・水やり・短期収穫", () => {
    it("基本の種をまいて水やりすると実時間60秒で成長し収穫できる", () => {
      // 【前提】プレイヤーが基本の種を所持しており、畑の耕作マスに空きがある
      player.addItem("seed_turnip", 1);
      expect(player.getItemCount("seed_turnip")).toBe(1);
      expect(field.getCropCount()).toBe(0);

      // 【もし】種をまき、水やりを実行した
      const plantResult = farmingUseCase.plant("plot-1", CropType.BASIC_TURNIP, "seed_turnip");
      expect(plantResult.success).toBe(true);
      expect(player.getItemCount("seed_turnip")).toBe(0);

      const waterResult = farmingUseCase.water("plot-1");
      expect(waterResult.success).toBe(true);

      // 実時間で成長が進行（30秒では未成熟、60秒で収穫可能）
      tickGameUseCase.execute(30);
      expect(farmingUseCase.harvest("plot-1").success).toBe(false);

      tickGameUseCase.execute(30);

      // 【ならば】短時間（60秒）で収穫可能状態になり、インベントリに作物が追加される
      const harvestResult = farmingUseCase.harvest("plot-1");
      expect(harvestResult.success).toBe(true);
      expect(player.getItemCount("turnip")).toBe(1);
      expect(field.getCropCount()).toBe(0);
    });
  });

  describe("AC-FARM-02：高級作物の育成と高収益売却", () => {
    it("初期タイマーより長い高級作物は途中でゼンマイを巻き直してタイマーを維持しながら育成完了できる", () => {
      // 【前提】プレイヤーが高級作物の種を所持しており、初期タイマー上限(90秒)より成長時間(180秒)が長い
      player.addItem("seed_pumpkin", 1);
      expect(timer.getMaxSeconds()).toBe(90);

      // 【もし】種をまき水やりを行い、途中でゼンマイを巻き直してタイマーを維持しながら180秒育成した
      farmingUseCase.plant("plot-2", CropType.PREMIUM_PUMPKIN, "seed_pumpkin");
      farmingUseCase.water("plot-2");

      // 60秒経過してゼンマイ巻き直し
      tickGameUseCase.execute(60);
      windTimerUseCase.execute();

      // さらに60秒経過してゼンマイ巻き直し
      tickGameUseCase.execute(60);
      windTimerUseCase.execute();

      // 残り60秒経過（合計180秒）
      tickGameUseCase.execute(60);

      // 【ならば】高級作物が収穫可能になり、インベントリに追加される
      const harvestResult = farmingUseCase.harvest("plot-2");
      expect(harvestResult.success).toBe(true);
      expect(player.getItemCount("pumpkin")).toBe(1);
    });
  });

  describe("AC-FARM-03：出荷箱による作物の売却と換金", () => {
    it("収穫済みの作物を出荷箱に投入すると売却資金が所持金に加算される", () => {
      // 【前提】プレイヤーのインベントリに収穫済みの作物（カブ20G、カボチャ100G）がある
      player.addItem("turnip", 2);
      player.addItem("pumpkin", 1);
      const initialGold = player.getGold();

      // 【もし】出荷箱で作物を出荷した
      const shipResult = farmingUseCase.shipAll();

      // 【ならば】作物がインベントリから消費され、相応の売却資金（40G + 100G = 140G）が加算される
      expect(shipResult.totalEarned).toBe(140);
      expect(player.getGold()).toBe(initialGold + 140);
      expect(player.getItemCount("turnip")).toBe(0);
      expect(player.getItemCount("pumpkin")).toBe(0);
    });
  });
});

