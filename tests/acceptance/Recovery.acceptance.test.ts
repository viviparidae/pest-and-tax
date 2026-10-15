import { describe, it, expect, beforeEach } from "vitest";
import { Player } from "../../src/domain/entities/Player";
import { ScavengeSpot } from "../../src/domain/entities/ScavengeSpot";
import { CropField } from "../../src/domain/entities/CropField";
import { CropType } from "../../src/domain/entities/Crop";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { VillageTax } from "../../src/domain/entities/VillageTax";
import { VillagerNpc } from "../../src/domain/entities/VillagerNpc";
import { ExploreUseCase } from "../../src/usecases/ExploreUseCase";
import { FarmingUseCase } from "../../src/usecases/FarmingUseCase";

describe("US-RECOV-01：野生採集によるソフトロック防止", () => {
  let player: Player;
  let field: CropField;
  let timer: SafetyTimer;
  let tax: VillageTax;
  let npc: VillagerNpc;
  let exploreUseCase: ExploreUseCase;
  let farmingUseCase: FarmingUseCase;

  beforeEach(() => {
    player = new Player({ initialGold: 0 }); // 資金0G
    field = new CropField(); // 作物0
    timer = new SafetyTimer({ maxSeconds: 90 });
    tax = new VillageTax();
    npc = new VillagerNpc({ id: "npc", name: "村人", message: "やあ", questTitle: "なし" });

    exploreUseCase = new ExploreUseCase({ tax, timer, player, npc });
    farmingUseCase = new FarmingUseCase({ field, player });
  });

  describe("AC-RECOV-01：野生の種・ゴミ資材の採集と再起", () => {
    it("所持金0かつ種0の状態でも、野生スポットを採集することで種と換金資材を入手し農業を再開できる", () => {
      // 【前提】所持金0G、インベントリ空、フィールド上に採集スポットが存在
      expect(player.getGold()).toBe(0);
      expect(player.getItemCount("seed_turnip")).toBe(0);

      const wildSeedSpot = new ScavengeSpot({ id: "wild-seed-1", itemId: "seed_turnip", itemCount: 2 });
      const scrapSpot = new ScavengeSpot({ id: "scrap-1", itemId: "scrap_metal", itemCount: 1 });

      // 【もし】プレイヤーが採集スポットを調べた
      const scavengeSeed = exploreUseCase.scavenge(wildSeedSpot);
      const scavengeScrap = exploreUseCase.scavenge(scrapSpot);

      // 【ならば】基本の種と資材を入手でき、所持金0の状態からでも農業を再開できる
      expect(scavengeSeed.success).toBe(true);
      expect(scavengeScrap.success).toBe(true);
      expect(player.getItemCount("seed_turnip")).toBe(2);
      expect(player.getItemCount("scrap_metal")).toBe(1);

      // 再起: 入手した種で植え付け可能
      const plantResult = farmingUseCase.plant("plot-1", CropType.BASIC_TURNIP, "seed_turnip");
      expect(plantResult.success).toBe(true);
      expect(field.getCropCount()).toBe(1);
    });
  });
});

