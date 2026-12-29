import { describe, it, expect } from "vitest";
import {
  Crop,
  CropGrowthStage,
  CropType,
  CROP_CONFIGS
} from "../../../src/domain/entities/Crop";

describe("Crop (Domain Entity)", () => {
  it("基本作物の設定（成長時間60秒、売却額20G）が正しく初期化される", () => {
    const crop = new Crop("crop-1", CropType.BASIC_TURNIP);
    expect(crop.getType()).toBe(CropType.BASIC_TURNIP);
    expect(crop.getSellPrice()).toBe(CROP_CONFIGS[CropType.BASIC_TURNIP].sellPrice);
    expect(crop.isWatered()).toBe(false);
    expect(crop.isHarvestable()).toBe(false);
    expect(crop.isWithered()).toBe(false);
  });

  it("水やりされていない作物はgrowしても成長しない", () => {
    const crop = new Crop("crop-1", CropType.BASIC_TURNIP);
    crop.grow(60);
    expect(crop.isHarvestable()).toBe(false);
  });

  it("水やりされた作物はgrowにより成長し、必要秒数に達すると収穫可能になる", () => {
    const crop = new Crop("crop-1", CropType.BASIC_TURNIP);
    crop.water();
    expect(crop.isWatered()).toBe(true);

    crop.grow(59);
    expect(crop.isHarvestable()).toBe(false); // 境界値: 59秒では未収穫可能

    crop.grow(1);
    expect(crop.isHarvestable()).toBe(true); // 境界値: 60秒で収穫可能
  });

  it("高級作物は成長に180秒を要し、売却額が100Gとなる", () => {
    const crop = new Crop("crop-2", CropType.PREMIUM_PUMPKIN);
    crop.water();
    expect(crop.getSellPrice()).toBe(100);

    crop.grow(120);
    expect(crop.isHarvestable()).toBe(false);

    crop.grow(60);
    expect(crop.isHarvestable()).toBe(true);
  });

  it("枯れた作物（withered）は成長が停止し収穫不可となる", () => {
    const crop = new Crop("crop-1", CropType.BASIC_TURNIP);
    crop.water();
    crop.grow(60);
    expect(crop.isHarvestable()).toBe(true);

    crop.wither();
    expect(crop.isWithered()).toBe(true);
    expect(crop.isHarvestable()).toBe(false);

    // 枯れた後はgrowしても収穫可能に戻らない
    crop.grow(10);
    expect(crop.isHarvestable()).toBe(false);
    expect(crop.getGrowthStage()).toBe(CropGrowthStage.WITHERED);
    expect(crop.getGrowthProgress()).toBe(0);
  });

  it("成長進行に応じて段階（SEED → SPROUT → GROWING → HARVESTABLE）が遷移する", () => {
    const crop = new Crop("crop-1", CropType.BASIC_TURNIP);
    crop.water();

    expect(crop.getGrowthProgress()).toBe(0);
    expect(crop.getGrowthStage()).toBe(CropGrowthStage.SEED);

    crop.grow(11.9);
    expect(crop.getGrowthStage()).toBe(CropGrowthStage.SEED);

    crop.grow(0.1); // 12s (0.2)
    expect(crop.getGrowthProgress()).toBeCloseTo(0.2);
    expect(crop.getGrowthStage()).toBe(CropGrowthStage.SPROUT);

    crop.grow(20.9); // 32.9s
    expect(crop.getGrowthStage()).toBe(CropGrowthStage.SPROUT);

    crop.grow(0.1); // 33s (0.55)
    expect(crop.getGrowthProgress()).toBeCloseTo(0.55);
    expect(crop.getGrowthStage()).toBe(CropGrowthStage.GROWING);

    crop.grow(26.9); // 59.9s
    expect(crop.getGrowthStage()).toBe(CropGrowthStage.GROWING);

    crop.grow(0.1); // 60s (1.0)
    expect(crop.getGrowthProgress()).toBe(1);
    expect(crop.getGrowthStage()).toBe(CropGrowthStage.HARVESTABLE);

    crop.grow(30); // 上限1.0でクランプ
    expect(crop.getGrowthProgress()).toBe(1);
    expect(crop.getGrowthStage()).toBe(CropGrowthStage.HARVESTABLE);
  });
});

