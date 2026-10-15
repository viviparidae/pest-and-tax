import { describe, it, expect } from "vitest";
import { VillagerNpc } from "../../../src/domain/entities/VillagerNpc";

describe("VillagerNpc (Domain Entity)", () => {
  it("NPC情報が正しく初期化される", () => {
    const npc = new VillagerNpc({
      id: "npc-1",
      name: "ポロン",
      message: "困ったのう",
      questTitle: "ネジ探し"
    });

    expect(npc.getId()).toBe("npc-1");
    expect(npc.getName()).toBe("ポロン");
    expect(npc.getMessage()).toBe("困ったのう");
    expect(npc.getQuestTitle()).toBe("ネジ探し");
    expect(npc.hasInteracted()).toBe(false);

    npc.markInteracted();
    expect(npc.hasInteracted()).toBe(true);
  });
});

