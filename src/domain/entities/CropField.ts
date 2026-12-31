import { Crop, CropType } from "./Crop";

export class CropField {
  private plots: Map<string, Crop>;

  constructor() {
    this.plots = new Map();
  }

  public plant(plotId: string, type: CropType): Crop {
    if (this.plots.has(plotId)) {
      throw new Error(`Plot ${plotId} is already occupied`);
    }
    const crop = new Crop(plotId, type);
    this.plots.set(plotId, crop);
    return crop;
  }

  public water(plotId: string): void {
    const crop = this.plots.get(plotId);
    if (!crop) {
      throw new Error(`Plot ${plotId} has no crop to water`);
    }
    crop.water();
  }

  public tick(deltaSeconds: number): void {
    for (const crop of this.plots.values()) {
      crop.grow(deltaSeconds);
    }
  }

  public witherAll(): void {
    // 害虫の食害によりすべての未収穫作物が消滅する (AC-DEF-01)
    for (const crop of this.plots.values()) {
      crop.wither();
    }
    this.plots.clear();
  }

  public harvest(plotId: string): Crop {
    const crop = this.plots.get(plotId);
    if (!crop) {
      throw new Error(`Plot ${plotId} has no crop`);
    }
    if (!crop.isHarvestable()) {
      throw new Error(`Crop at ${plotId} is not ready for harvest`);
    }
    this.plots.delete(plotId);
    return crop;
  }

  public getCrop(plotId: string): Crop | undefined {
    return this.plots.get(plotId);
  }

  public getCropCount(): number {
    return this.plots.size;
  }

  public getFirstOccupiedPlotId(): string | null {
    for (const plotId of this.plots.keys()) {
      return plotId;
    }
    return null;
  }
}

