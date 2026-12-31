import { describe, it, expect } from "vitest";
import { Player } from "../../../src/domain/entities/Player";
import {
  ACTIVE_FARM_PLOT,
  DEFENSE_FACILITY_BOX,
  SHIPPING_CRATE_BOXES,
  VILLAGER_NPC_BOX,
  isNearDefenseFacility,
  isNearFarmPlot,
  isNearShippingCrate,
  resolveNearestInteractable
} from "../../../src/domain/WorldCollision";

describe("Player (Domain Entity)", () => {
  it("初期所持金とインベントリが正しく設定される", () => {
    const player = new Player({ initialGold: 50 });
    expect(player.getGold()).toBe(50);
    expect(player.getItemCount("turnip")).toBe(0);
  });

  describe("位置と移動", () => {
    it("移動入力に応じてドメイン上の位置が更新される", () => {
      const player = new Player({ initialPosition: { x: 0, z: 4 } });

      player.move({ x: 1, y: 0 }, 0.5);

      expect(player.getPosition().x).toBeCloseTo(2.1);
      expect(player.getPosition().z).toBe(4);
    });

    it("家・畑・樹脂製コンテナ・防衛設備を通り抜けない", () => {
      const approaches = [
        {
          initialPosition: { x: 5.7, z: -2 },
          move: { x: 0, y: -1 },
          blockedBefore: -4.7
        },
        {
          initialPosition: { x: -4.1, z: -4 },
          move: { x: 0, y: 1 },
          blockedBefore: -3.1
        },
        {
          initialPosition: { x: 3.4, z: 1 },
          move: { x: 0, y: -1 },
          blockedBefore: -1
        },
        {
          initialPosition: { x: -2.6, z: -2.6 },
          move: { x: 0, y: -1 },
          blockedBefore: -3.6
        }
      ];

      for (const approach of approaches) {
        const player = new Player({ initialPosition: approach.initialPosition });
        player.move(approach.move, 1);
        expect(player.getPosition().z).toBeGreaterThan(approach.blockedBefore);
      }
    });

    it("障害物に沿う方向へ滑って移動できる", () => {
      const player = new Player({ initialPosition: { x: -2.5, z: -1.7 } });

      player.move({ x: -1, y: 1 }, 1);

      expect(player.getPosition().x).toBeCloseTo(-2.8, 1);
      expect(player.getPosition().z).toBeGreaterThan(-1.5);
    });

    it("ワールドの横方向の±10で停止する", () => {
      const player = new Player({ initialPosition: { x: 9, z: 0 } });

      player.move({ x: 1, y: 0 }, 1);

      expect(player.getPosition()).toEqual({ x: 10, z: 0 });
    });

    it("対象畑区画のそばだけで近傍判定が有効になる", () => {
      expect(isNearFarmPlot({ x: 0, z: 2.2 }, ACTIVE_FARM_PLOT)).toBe(false);
      expect(isNearFarmPlot({ x: -2.7, z: 0.65 }, ACTIVE_FARM_PLOT)).toBe(true);
      expect(isNearFarmPlot({ x: -4.0, z: 1.95 }, ACTIVE_FARM_PLOT)).toBe(true);
      expect(isNearFarmPlot({ x: -2.8, z: -1.7 }, ACTIVE_FARM_PLOT)).toBe(false);
      expect(isNearFarmPlot({ x: 3.4, z: -0.5 }, ACTIVE_FARM_PLOT)).toBe(false);
    });

    it("樹脂製コンテナのそばだけで出荷の近傍判定が有効になる", () => {
      expect(isNearShippingCrate({ x: 0, z: 2.2 }, SHIPPING_CRATE_BOXES)).toBe(false);
      expect(isNearShippingCrate({ x: -2.7, z: 0.65 }, SHIPPING_CRATE_BOXES)).toBe(false);
      expect(isNearShippingCrate({ x: 3.4, z: -0.5 }, SHIPPING_CRATE_BOXES)).toBe(true);
      expect(isNearShippingCrate({ x: 5.2, z: -1.15 }, SHIPPING_CRATE_BOXES)).toBe(true);
    });

    it("防衛設備のそばだけでぜんまい巻きの近傍判定が有効になる", () => {
      expect(isNearDefenseFacility({ x: 0, z: 2.2 }, DEFENSE_FACILITY_BOX)).toBe(false);
      expect(isNearDefenseFacility({ x: -2.7, z: 0.65 }, DEFENSE_FACILITY_BOX)).toBe(false);
      expect(isNearDefenseFacility({ x: -1.4, z: -4.0 }, DEFENSE_FACILITY_BOX)).toBe(true);
      expect(isNearDefenseFacility({ x: -2.6, z: -2.8 }, DEFENSE_FACILITY_BOX)).toBe(true);
    });

    it("畑・コンテナ・防衛設備の複数が近いときはより近い方を優先する", () => {
      const plot = { x: 0, z: 0, halfWidth: 0.5, halfDepth: 0.5, rotation: 0 };
      const crates = [{ x: 2, z: 0, halfWidth: 0.5, halfDepth: 0.5, rotation: 0 }];
      const defense = { x: 1, z: 2, halfWidth: 0.5, halfDepth: 0.5, rotation: 0 };

      expect(
        resolveNearestInteractable({ x: 0.8, z: 0 }, plot, crates, 1.1, 1.1, defense, 1.1)
      ).toBe("FARM_PLOT");
      expect(
        resolveNearestInteractable({ x: 1.2, z: 0 }, plot, crates, 1.1, 1.1, defense, 1.1)
      ).toBe("SHIPPING_CRATE");
      expect(
        resolveNearestInteractable({ x: 1, z: 1.1 }, plot, crates, 1.1, 1.1, defense, 1.1)
      ).toBe("DEFENSE_FACILITY");
      expect(
        resolveNearestInteractable({ x: 10, z: 10 }, plot, crates, 1.1, 1.1, defense, 1.1)
      ).toBeNull();
    });

    it("ポロンと他の対象が近いときは最も近い対象を優先する", () => {
      const nearNpc = { x: VILLAGER_NPC_BOX.x, z: VILLAGER_NPC_BOX.z };

      expect(resolveNearestInteractable(nearNpc)).toBe("VILLAGER");
      expect(
        resolveNearestInteractable(
          { x: VILLAGER_NPC_BOX.x + 0.8, z: VILLAGER_NPC_BOX.z },
          { x: VILLAGER_NPC_BOX.x + 0.2, z: VILLAGER_NPC_BOX.z, halfWidth: 0.2, halfDepth: 0.2, rotation: 0 }
        )
      ).toBe("FARM_PLOT");
    });
  });

  describe("所持金の加算と消費", () => {
    it("所持金を加算できる", () => {
      const player = new Player();
      player.addGold(100);
      expect(player.getGold()).toBe(100);
    });

    it("負の金額を加算しようとするとエラーをスローする", () => {
      const player = new Player();
      expect(() => player.addGold(-10)).toThrowError("Cannot add negative gold");
    });

    it("所持金が足りている場合は正常に消費できる", () => {
      const player = new Player({ initialGold: 100 });
      const result = player.spendGold(60);
      expect(result).toBe(true);
      expect(player.getGold()).toBe(40);
    });

    it("所持金が不足している場合は消費に失敗し残高は維持される", () => {
      const player = new Player({ initialGold: 30 });
      const result = player.spendGold(50);
      expect(result).toBe(false);
      expect(player.getGold()).toBe(30);
    });

    it("負の金額を消費しようとするとエラーをスローする", () => {
      const player = new Player();
      expect(() => player.spendGold(-10)).toThrowError("Cannot spend negative gold");
    });
  });

  describe("インベントリ管理", () => {
    it("アイテムを追加・個数を取得できる", () => {
      const player = new Player();
      player.addItem("seed_turnip", 3);
      expect(player.getItemCount("seed_turnip")).toBe(3);

      player.addItem("seed_turnip", 2);
      expect(player.getItemCount("seed_turnip")).toBe(5);
    });

    it("アイテムを消費できる（残数が0になるとエントリ削除）", () => {
      const player = new Player();
      player.addItem("herb", 2);
      const res1 = player.removeItem("herb", 1);
      expect(res1).toBe(true);
      expect(player.getItemCount("herb")).toBe(1);

      const res2 = player.removeItem("herb", 1);
      expect(res2).toBe(true);
      expect(player.getItemCount("herb")).toBe(0);
    });

    it("所持数以上のアイテムを消費しようとすると失敗する", () => {
      const player = new Player();
      player.addItem("herb", 1);
      const res = player.removeItem("herb", 2);
      expect(res).toBe(false);
      expect(player.getItemCount("herb")).toBe(1);
    });
  });
});

