import { describe, it, expect } from "vitest";
import { ScavengeSpot } from "../../../src/domain/entities/ScavengeSpot";

describe("ScavengeSpot (Domain Entity)", () => {
  it("初期状態では採集可能で、採集後はnullを返しリスポーンで復帰する", () => {
    const spot = new ScavengeSpot({ id: "spot-1", itemId: "scrap", itemCount: 2 });
    expect(spot.getId()).toBe("spot-1");
    expect(spot.canHarvest()).toBe(true);

    const harvested = spot.harvest();
    expect(harvested).toEqual({ itemId: "scrap", count: 2 });
    expect(spot.canHarvest()).toBe(false);

    // 2回目の採取はnull
    expect(spot.harvest()).toBeNull();

    // リスポーン
    spot.respawn();
    expect(spot.canHarvest()).toBe(true);
    expect(spot.harvest()).toEqual({ itemId: "scrap", count: 2 });
  });
});

