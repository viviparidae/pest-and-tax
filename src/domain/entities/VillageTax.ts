export interface VillageTaxProps {
  targetAmount?: number;
  accumulatedAmount?: number;
}

export class VillageTax {
  private targetAmount: number;
  private accumulatedAmount: number;
  private bridgeRepaired: boolean;

  constructor(props?: VillageTaxProps) {
    this.targetAmount = props?.targetAmount ?? 500;
    this.accumulatedAmount = props?.accumulatedAmount ?? 0;
    this.bridgeRepaired = this.accumulatedAmount >= this.targetAmount;
  }

  public contribute(amount: number): number {
    if (amount <= 0) {
      throw new Error("Tax contribution must be positive");
    }
    this.accumulatedAmount += amount;
    if (this.accumulatedAmount >= this.targetAmount) {
      this.bridgeRepaired = true;
    }
    return this.accumulatedAmount;
  }

  public getTargetAmount(): number {
    return this.targetAmount;
  }

  public getAccumulatedAmount(): number {
    return this.accumulatedAmount;
  }

  public isBridgeOpened(): boolean {
    return this.bridgeRepaired;
  }
}

