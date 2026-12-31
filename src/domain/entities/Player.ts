import {
  moveWithinWorld,
  type MovementVector,
  type WorldPosition
} from "../WorldCollision";

export interface PlayerProps {
  initialGold?: number;
  initialPosition?: WorldPosition;
}

export type PlayerPosition = WorldPosition;
export type PlayerMovement = MovementVector;

export class Player {
  private gold: number;
  private inventory: Map<string, number>;
  private position: PlayerPosition;

  constructor(props?: PlayerProps) {
    this.gold = props?.initialGold ?? 0;
    this.inventory = new Map();
    this.position = props?.initialPosition ?? { x: 0, z: 2.2 };
  }

  public getPosition(): PlayerPosition {
    return { ...this.position };
  }

  public move(
    vector: PlayerMovement,
    deltaSeconds: number,
    bridgeOpened = false
  ): void {
    this.position = moveWithinWorld(
      this.position,
      vector,
      deltaSeconds,
      undefined,
      undefined,
      bridgeOpened
    );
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

