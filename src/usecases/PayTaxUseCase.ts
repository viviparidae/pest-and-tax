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
        reason: "Tax amount must be positive"
      };
    }

    if (!this.player.spendGold(amount)) {
      return {
        success: false,
        currentAccumulated: this.tax.getAccumulatedAmount(),
        bridgeOpened: this.tax.isBridgeOpened(),
        reason: "Insufficient gold"
      };
    }

    this.tax.contribute(amount);

    return {
      success: true,
      currentAccumulated: this.tax.getAccumulatedAmount(),
      bridgeOpened: this.tax.isBridgeOpened()
    };
  }
}

