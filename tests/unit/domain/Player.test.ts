import { describe, it, expect } from "vitest";
import { Player } from "../../../src/domain/entities/Player";

describe("Player (Domain Entity)", () => {
  it("初期所持金とインベントリが正しく設定される", () => {
    const player = new Player({ initialGold: 50 });
    expect(player.getGold()).toBe(50);
    expect(player.getItemCount("turnip")).toBe(0);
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

