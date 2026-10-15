import { SafetyTimer } from "../domain/entities/SafetyTimer";
import { DefenseFacility } from "../domain/entities/DefenseFacility";
import { Player } from "../domain/entities/Player";

export interface UpgradeDefenseUseCaseDependencies {
  timer: SafetyTimer;
  defense: DefenseFacility;
  player: Player;
}

export interface UpgradeDefenseResult {
  success: boolean;
  newMaxSeconds?: number;
  remainingGold?: number;
}

export class UpgradeDefenseUseCase {
  private timer: SafetyTimer;
  private defense: DefenseFacility;
  private player: Player;

  constructor(deps: UpgradeDefenseUseCaseDependencies) {
    this.timer = deps.timer;
    this.defense = deps.defense;
    this.player = deps.player;
  }

  public execute(goldCost: number): UpgradeDefenseResult {
    // AC-DEF-03: 資金投資による最大タイマー上限の拡張
    if (!this.player.spendGold(goldCost)) {
      return { success: false, remainingGold: this.player.getGold() };
    }

    const newMaxSeconds = this.defense.upgrade();
    this.timer.upgradeMax(newMaxSeconds);

    return {
      success: true,
      newMaxSeconds,
      remainingGold: this.player.getGold()
    };
  }
}

