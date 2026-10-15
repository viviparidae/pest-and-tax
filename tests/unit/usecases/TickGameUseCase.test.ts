import { describe, it, expect, beforeEach } from "vitest";
import { TickGameUseCase } from "../../../src/usecases/TickGameUseCase";
import { SafetyTimer } from "../../../src/domain/entities/SafetyTimer";
import { CropField } from "../../../src/domain/entities/CropField";
import { CropType } from "../../../src/domain/entities/Crop";

describe("TickGameUseCase (Usecase Unit)", () => {
  let timer: SafetyTimer;
  let field: CropField;
  let useCase: TickGameUseCase;

  beforeEach(() => {
    timer = new SafetyTimer({ maxSeconds: 90 });
    field = new CropField();
    useCase = new TickGameUseCase({ timer, field });
  });

  it("通常進行時、タイマーが減少し作物の成長が進む", () => {
    field.plant("plot-1", CropType.BASIC_TURNIP);
    field.water("plot-1");

    useCase.execute(30);

    expect(timer.getRemainingSeconds()).toBe(60);
    // 30秒では収穫不可
    expect(field.getCrop("plot-1")?.isHarvestable()).toBe(false);

    useCase.execute(30);
    expect(timer.getRemainingSeconds()).toBe(30);
    // 60秒で収穫可能
    expect(field.getCrop("plot-1")?.isHarvestable()).toBe(true);
  });

  it("タイマーが一時停止中の場合、時間の進行は行われない", () => {
    field.plant("plot-1", CropType.BASIC_TURNIP);
    field.water("plot-1");
    timer.pause();

    useCase.execute(60);

    expect(timer.getRemainingSeconds()).toBe(90);
    expect(field.getCrop("plot-1")?.isHarvestable()).toBe(false);
  });

  it("タイマーが0秒に到達した瞬間、畑の作物が全滅する", () => {
    field.plant("plot-1", CropType.BASIC_TURNIP);
    field.plant("plot-2", CropType.PREMIUM_PUMPKIN);
    expect(field.getCropCount()).toBe(2);

    useCase.execute(90);

    expect(timer.getRemainingSeconds()).toBe(0);
    expect(timer.isExpired()).toBe(true);
    expect(field.getCropCount()).toBe(0);
  });
});

