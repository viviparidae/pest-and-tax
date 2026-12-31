import { describe, it, expect, beforeEach } from "vitest";
import { TickGameUseCase } from "../../../src/usecases/TickGameUseCase";
import { SafetyTimer } from "../../../src/domain/entities/SafetyTimer";
import { CropField } from "../../../src/domain/entities/CropField";
import { CropType } from "../../../src/domain/entities/Crop";
import {
  PEST_COUNT,
  PEST_GRACE_SECONDS,
  PEST_RETREAT_SECONDS,
  PestRaid
} from "../../../src/domain/entities/PestRaid";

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

  it("タイマーが0秒に到達した瞬間、畑の作物が全滅する（PestRaid未指定の互換動作）", () => {
    field.plant("plot-1", CropType.BASIC_TURNIP);
    field.plant("plot-2", CropType.PREMIUM_PUMPKIN);
    expect(field.getCropCount()).toBe(2);

    useCase.execute(90);

    expect(timer.getRemainingSeconds()).toBe(0);
    expect(timer.isExpired()).toBe(true);
    expect(field.getCropCount()).toBe(0);
  });

  it("PestRaid指定時は稼働中に害虫が出ず、期限切れで対象区画へ現れて猶予後に全滅させる", () => {
    const pestRaid = new PestRaid();
    const raidUseCase = new TickGameUseCase({ timer, field, pestRaid });
    field.plant("plot-2", CropType.BASIC_TURNIP);

    // 稼働中は出現しない
    raidUseCase.execute(89);
    expect(pestRaid.getPests()).toHaveLength(0);
    expect(pestRaid.getStatus().phase).toBe("IDLE");

    // ちょうど0秒到達: 害虫3匹出現・作物はまだ無事
    raidUseCase.execute(1);
    expect(timer.isExpired()).toBe(true);
    expect(pestRaid.getPests()).toHaveLength(PEST_COUNT);
    expect(pestRaid.getStatus().targetPlotId).toBe("plot-2");
    expect(field.getCropCount()).toBe(1);

    // 一時停止中は害虫の移動も猶予経過も止まる
    timer.pause();
    const pausedSnapshot = pestRaid.getPests();
    raidUseCase.execute(10);
    expect(pestRaid.getPests()).toEqual(pausedSnapshot);
    expect(pestRaid.getStatus().elapsedSeconds).toBe(0);
    timer.resume();

    // 14秒時点ではまだ無事
    raidUseCase.execute(14);
    expect(field.getCropCount()).toBe(1);
    expect(pestRaid.getStatus().phase).toBe("EATING");

    // 合計15秒で全滅・撤退開始
    raidUseCase.execute(PEST_GRACE_SECONDS - 14);
    expect(field.getCropCount()).toBe(0);
    expect(pestRaid.getStatus().cropsDestroyed).toBe(true);
    expect(pestRaid.isRetreating()).toBe(true);

    // 撤退完了後は切れたままでも再出現しない
    raidUseCase.execute(PEST_RETREAT_SECONDS + 5);
    expect(pestRaid.getStatus().phase).toBe("IDLE");
    expect(pestRaid.getPests()).toHaveLength(0);
  });

  it("作物が空のときに切れてもplot-1へ向かって同じように現れ、猶予後に去る", () => {
    const pestRaid = new PestRaid();
    const raidUseCase = new TickGameUseCase({ timer, field, pestRaid });

    raidUseCase.execute(90);
    expect(pestRaid.getPests()).toHaveLength(PEST_COUNT);
    expect(pestRaid.getStatus().targetPlotId).toBe("plot-1");

    raidUseCase.execute(PEST_GRACE_SECONDS);
    expect(pestRaid.getStatus().cropsDestroyed).toBe(true);
    expect(pestRaid.getStatus().hadCropsOnDevastation).toBe(false);
    expect(pestRaid.isRetreating()).toBe(true);

    raidUseCase.execute(PEST_RETREAT_SECONDS);
    expect(pestRaid.getStatus().phase).toBe("IDLE");
    expect(pestRaid.getPests()).toHaveLength(0);
  });
});

