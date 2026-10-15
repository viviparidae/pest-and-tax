import { describe, it, expect } from "vitest";
import { CropField } from "../../../src/domain/entities/CropField";
import { CropType } from "../../../src/domain/entities/Crop";

describe("CropField (Domain Aggregate)", () => {
  it("区画に作物を植え付けできる", () => {
    const field = new CropField();
    const crop = field.plant("plot-1", CropType.BASIC_TURNIP);
    expect(crop.getId()).toBe("plot-1");
    expect(field.getCropCount()).toBe(1);
    expect(field.getCrop("plot-1")).toBe(crop);
  });

  it("既に作物が植えられている区画への植え付けはエラーをスローする", () => {
    const field = new CropField();
    field.plant("plot-1", CropType.BASIC_TURNIP);
    expect(() => field.plant("plot-1", CropType.PREMIUM_PUMPKIN)).toThrowError("Plot plot-1 is already occupied");
  });

  it("作物のない区画への水やりはエラーをスローする", () => {
    const field = new CropField();
    expect(() => field.water("plot-empty")).toThrowError("Plot plot-empty has no crop to water");
  });

  it("全作物のtick進行が同期して行われる", () => {
    const field = new CropField();
    field.plant("plot-1", CropType.BASIC_TURNIP);
    field.plant("plot-2", CropType.BASIC_TURNIP);
    field.water("plot-1");
    field.water("plot-2");

    field.tick(60);
    expect(field.getCrop("plot-1")?.isHarvestable()).toBe(true);
    expect(field.getCrop("plot-2")?.isHarvestable()).toBe(true);
  });

  it("未成長の作物を収穫しようとするとエラーをスローする", () => {
    const field = new CropField();
    field.plant("plot-1", CropType.BASIC_TURNIP);
    expect(() => field.harvest("plot-1")).toThrowError("Crop at plot-1 is not ready for harvest");
  });

  it("収穫が完了すると区画から作物が削除され、収穫した作物が返る", () => {
    const field = new CropField();
    field.plant("plot-1", CropType.BASIC_TURNIP);
    field.water("plot-1");
    field.tick(60);

    const harvested = field.harvest("plot-1");
    expect(harvested.getType()).toBe(CropType.BASIC_TURNIP);
    expect(field.getCropCount()).toBe(0);
    expect(field.getCrop("plot-1")).toBeUndefined();
  });

  it("witherAllによりすべての未収穫作物が全滅して区画がクリアされる", () => {
    const field = new CropField();
    field.plant("plot-1", CropType.BASIC_TURNIP);
    field.plant("plot-2", CropType.PREMIUM_PUMPKIN);
    expect(field.getCropCount()).toBe(2);

    field.witherAll();
    expect(field.getCropCount()).toBe(0);
  });
});

