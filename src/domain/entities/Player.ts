export interface PlayerProps {
  initialGold?: number;
}

export class Player {
  private gold: number;
  private inventory: Map<string, number>;

  constructor(props?: PlayerProps) {
    this.gold = props?.initialGold ?? 0;
    this.inventory = new Map();
  }

  public getGold(): number {
    return this.gold;
  }

  public addGold(amount: number): void {
    if (amount < 0) {
      throw new Error("Cannot add negative gold");
    }
    this.gold += amount;
  }

  public spendGold(amount: number): boolean {
    if (amount < 0) {
      throw new Error("Cannot spend negative gold");
    }
    if (this.gold < amount) {
      return false;
    }
    this.gold -= amount;
    return true;
  }

  public addItem(itemId: string, count = 1): void {
    const current = this.inventory.get(itemId) ?? 0;
    this.inventory.set(itemId, current + count);
  }

  public removeItem(itemId: string, count = 1): boolean {
    const current = this.inventory.get(itemId) ?? 0;
    if (current < count) {
      return false;
    }
    const remaining = current - count;
    if (remaining === 0) {
      this.inventory.delete(itemId);
    } else {
      this.inventory.set(itemId, remaining);
    }
    return true;
  }

  public getItemCount(itemId: string): number {
    return this.inventory.get(itemId) ?? 0;
  }
}

