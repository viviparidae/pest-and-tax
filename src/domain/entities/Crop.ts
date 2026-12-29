export enum CropType {
  BASIC_TURNIP = "BASIC_TURNIP",
  PREMIUM_PUMPKIN = "PREMIUM_PUMPKIN"
}

export enum CropGrowthStage {
  SEED = "SEED",
  SPROUT = "SPROUT",
  GROWING = "GROWING",
  HARVESTABLE = "HARVESTABLE",
  WITHERED = "WITHERED"
}

export interface CropConfig {
  growthTimeSeconds: number;
  sellPrice: number;
  seedCost: number;
}

export const CROP_CONFIGS: Record<CropType, CropConfig> = {
  [CropType.BASIC_TURNIP]: {
    growthTimeSeconds: 60,
    sellPrice: 20,
    seedCost: 5
  },
  [CropType.PREMIUM_PUMPKIN]: {
    growthTimeSeconds: 180,
    sellPrice: 100,
    seedCost: 30
  }
};

export class Crop {
  private id: string;
  private type: CropType;
  private currentGrowthSeconds: number;
  private watered: boolean;
  private withered: boolean;

  constructor(id: string, type: CropType) {
    this.id = id;
    this.type = type;
    this.currentGrowthSeconds = 0;
    this.watered = false;
    this.withered = false;
  }

  public getId(): string {
    return this.id;
  }

  public getType(): CropType {
    return this.type;
  }

  public water(): void {
    this.watered = true;
  }

  public isWatered(): boolean {
    return this.watered;
  }

  public grow(deltaSeconds: number): void {
    if (this.withered) {
      return;
    }
    if (this.watered) {
      this.currentGrowthSeconds += deltaSeconds;
    }
  }

  public isHarvestable(): boolean {
    if (this.withered) {
      return false;
    }
    return this.currentGrowthSeconds >= CROP_CONFIGS[this.type].growthTimeSeconds;
  }

  public getGrowthProgress(): number {
    if (this.withered) {
      return 0;
    }
    const target = CROP_CONFIGS[this.type].growthTimeSeconds;
    if (target <= 0) {
      return 1;
    }
    return Math.max(0, Math.min(1, this.currentGrowthSeconds / target));
  }

  public getGrowthStage(): CropGrowthStage {
    if (this.withered) {
      return CropGrowthStage.WITHERED;
    }
    const progress = this.getGrowthProgress();
    if (progress >= 1) {
      return CropGrowthStage.HARVESTABLE;
    }
    if (progress >= 0.55) {
      return CropGrowthStage.GROWING;
    }
    if (progress >= 0.2) {
      return CropGrowthStage.SPROUT;
    }
    return CropGrowthStage.SEED;
  }

  public wither(): void {
    this.withered = true;
  }

  public isWithered(): boolean {
    return this.withered;
  }

  public getSellPrice(): number {
    return CROP_CONFIGS[this.type].sellPrice;
  }
}

