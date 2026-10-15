import { describe, it, expect, beforeEach } from "vitest";
import { ExploreUseCase } from "../../../src/usecases/ExploreUseCase";
import { VillageTax } from "../../../src/domain/entities/VillageTax";
import { SafetyTimer } from "../../../src/domain/entities/SafetyTimer";
import { Player } from "../../../src/domain/entities/Player";
import { VillagerNpc } from "../../../src/domain/entities/VillagerNpc";
import { ScavengeSpot } from "../../../src/domain/entities/ScavengeSpot";

describe("ExploreUseCase (Usecase Unit)", () => {
  let tax: VillageTax;
  let timer: SafetyTimer;
  let player: Player;
  let npc: VillagerNpc;
  let useCase: ExploreUseCase;

  beforeEach(() => {
    tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 500 });
    timer = new SafetyTimer({ maxSeconds: 90 });
    player = new Player();
    npc = new VillagerNpc({
      id: "npc-1",
      name: "村人A",
      message: "こんにちは！",
      questTitle: "頼み事"
    });
    useCase = new ExploreUseCase({ tax, timer, player, npc });
  });

  it("初期エリアはFARM_VILLAGEでMVPクリアはfalse", () => {
    expect(useCase.getCurrentArea()).toBe("FARM_VILLAGE");
    expect(useCase.isMvpCleared()).toBe(false);
  });

  it("対岸エリア以外でNPCに話しかけようとすると失敗する", () => {
    const result = useCase.talkToVillager();
    expect(result.success).toBe(false);
    expect(result.reason).toContain("Not in opposite bank area");
  });

  it("野生採集スポットからアイテムを入手できる", () => {
    const spot = new ScavengeSpot({ id: "s-1", itemId: "herb", itemCount: 3 });
    const result = useCase.scavenge(spot);
    expect(result.success).toBe(true);
    expect(result.itemId).toBe("herb");
    expect(result.count).toBe(3);
    expect(player.getItemCount("herb")).toBe(3);

    // 採集済みスポットは再度採集できない
    const res2 = useCase.scavenge(spot);
    expect(res2.success).toBe(false);
  });
});

