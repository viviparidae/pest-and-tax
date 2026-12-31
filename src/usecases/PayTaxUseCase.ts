import { VillageTax } from "../domain/entities/VillageTax";
import { Player } from "../domain/entities/Player";

export interface PayTaxUseCaseDependencies {
  tax: VillageTax;
  player: Player;
}

export interface PayTaxResult {
  success: boolean;
  currentAccumulated: number;
  bridgeOpened: boolean;
  contributedAmount: number;
  reason?: string;
}

export class PayTaxUseCase {
  private tax: VillageTax;
  private player: Player;

  constructor(deps: PayTaxUseCaseDependencies) {
    this.tax = deps.tax;
    this.player = deps.player;
  }

  public execute(amount: number): PayTaxResult {
    if (amount <= 0) {
      return {
        success: false,
        currentAccumulated: this.tax.getAccumulatedAmount(),
        bridgeOpened: this.tax.isBridgeOpened(),
        contributedAmount: 0,
        reason: "Tax amount must be positive"
      };
    }

    const remainingAmount =
      this.tax.getTargetAmount() - this.tax.getAccumulatedAmount();
    if (remainingAmount <= 0) {
      return {
        success: false,
        currentAccumulated: this.tax.getAccumulatedAmount(),
        bridgeOpened: this.tax.isBridgeOpened(),
        contributedAmount: 0,
        reason: "Tax target already reached"
      };
    }

    const contributedAmount = Math.min(amount, remainingAmount);
    if (!this.player.spendGold(contributedAmount)) {
      return {
        success: false,
        currentAccumulated: this.tax.getAccumulatedAmount(),
        bridgeOpened: this.tax.isBridgeOpened(),
        contributedAmount: 0,
        reason: "Insufficient gold"
      };
    }

    this.tax.contribute(contributedAmount);

    return {
      success: true,
      currentAccumulated: this.tax.getAccumulatedAmount(),
      bridgeOpened: this.tax.isBridgeOpened(),
      contributedAmount
    };
  }
}

