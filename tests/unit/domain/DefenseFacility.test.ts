import { describe, it, expect } from "vitest";
import { DefenseFacility } from "../../../src/domain/entities/DefenseFacility";

describe("DefenseFacility (Domain Entity)", () => {
  it("デフォルトレベル1、最大タイマー90秒で初期化される", () => {
    const defense = new DefenseFacility();
    expect(defense.getLevel()).toBe(1);
    expect(defense.getMaxTimerSeconds()).toBe(90);
  });

  it("アップグレードするとレベルが1増加し、最大タイマーが90秒延長される", () => {
    const defense = new DefenseFacility();
    const newMax = defense.upgrade();
    expect(defense.getLevel()).toBe(2);
    expect(defense.getMaxTimerSeconds()).toBe(180);
    expect(newMax).toBe(180);

    defense.upgrade();
    expect(defense.getLevel()).toBe(3);
    expect(defense.getMaxTimerSeconds()).toBe(270);
  });
});

