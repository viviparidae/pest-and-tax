export interface ScavengeSpotProps {
  id: string;
  itemId: string;
  itemCount: number;
}

export class ScavengeSpot {
  private id: string;
  private itemId: string;
  private itemCount: number;
  private collected: boolean;

  constructor(props: ScavengeSpotProps) {
    this.id = props.id;
    this.itemId = props.itemId;
    this.itemCount = props.itemCount;
    this.collected = false;
  }

  public getId(): string {
    return this.id;
  }

  public canHarvest(): boolean {
    return !this.collected;
  }

  public harvest(): { itemId: string; count: number } | null {
    if (this.collected) {
      return null;
    }
    this.collected = true;
    return { itemId: this.itemId, count: this.itemCount };
  }

  public respawn(): void {
    this.collected = false;
  }
}

