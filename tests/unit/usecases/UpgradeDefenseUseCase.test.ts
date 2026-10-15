import { describe, it, expect, beforeEach } from "vitest";
import { UpgradeDefenseUseCase } from "../../../src/usecases/UpgradeDefenseUseCase";
import { SafetyTimer } from "../../../src/domain/entities/SafetyTimer";
import { DefenseFacility } from "../../../src/domain/entities/DefenseFacility";
import { Player } from "../../../src/domain/entities/Player";

describe("UpgradeDefenseUseCase (Usecase Unit)", () => {
  let timer: SafetyTimer;
  let defense: DefenseFacility;
  let player: Player;
  let useCase: UpgradeDefenseUseCase;

  beforeEach(() => {
    timer = new SafetyTimer({ maxSeconds: 90 });
    defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
    player = new Player({ initialGold: 100 });
    useCase = new UpgradeDefenseUseCase({ timer, defense, player });
  });

  it("所持金が足りている場合、資金を消費して設備とタイマー上限が強化される", () => {
    const result = useCase.execute(50);
    expect(result.success).toBe(true);
    expect(result.newMaxSeconds).toBe(180);
    expect(result.remainingGold).toBe(50);
    expect(player.getGold()).toBe(50);
    expect(defense.getLevel()).toBe(2);
    expect(timer.getMaxSeconds()).toBe(180);
  });

  it("所持金が不足している場合、強化は失敗し所持金や設備は変化しない", () => {
    const result = useCase.execute(150);
    expect(result.success).toBe(false);
    expect(result.remainingGold).toBe(100);
    expect(player.getGold()).toBe(100);
    expect(defense.getLevel()).toBe(1);
    expect(timer.getMaxSeconds()).toBe(90);
  });
});

