import { describe, it, expect, beforeEach } from "vitest";
import { TickGameUseCase } from "../../../src/usecases/TickGameUseCase";
import { SafetyTimer } from "../../../src/domain/entities/SafetyTimer";
import { CropField } from "../../../src/domain/entities/CropField";
import { CropType } from "../../../src/domain/entities/Crop";
import {
  PEST_COUNT,
  PestRaid
} from "../../../src/domain/entities/PestRaid";

describe("TickGameUseCase (Usecase Unit)", () => {
  let timer: SafetyTimer;
  let field: CropField;
  let useCase: TickGameUseCase;
  let pestRaid: PestRaid;

  beforeEach(() => {
    timer = new SafetyTimer({ maxSeconds: 90 });
    field = new CropField();
    pestRaid = new PestRaid();
    useCase = new TickGameUseCase({ timer, field, pestRaid });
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

  it("タイマーが0秒に達しただけでは全滅せず、食害開始から15秒後に全滅する", () => {
    field.plant("plot-1", CropType.BASIC_TURNIP);
    field.plant("plot-2", CropType.PREMIUM_PUMPKIN);
    expect(field.getCropCount()).toBe(2);

    useCase.execute(90);

    expect(timer.getRemainingSeconds()).toBe(0);
    expect(timer.isExpired()).toBe(true);
    expect(field.getCropCount()).toBe(2);

    for (let i = 0; i < 40 && pestRaid.getStatus().phase !== "EATING"; i++) {
      useCase.execute(0.25);
    }
    expect(pestRaid.getStatus().phase).toBe("EATING");
    expect(field.getCropCount()).toBe(2);
    expect(pestRaid.getStatus().remainingGraceSeconds).toBeLessThanOrEqual(15);

    useCase.execute(pestRaid.getStatus().remainingGraceSeconds);
    expect(field.getCropCount()).toBe(0);
  });

  it("PestRaid指定時は稼働中に害虫が常時接近しつつ境界で追い返され、停止後に侵入して猶予15秒で全滅させる", () => {
    const pestRaid = new PestRaid();
    const raidUseCase = new TickGameUseCase({ timer, field, pestRaid });
    field.plant("plot-2", CropType.BASIC_TURNIP);

    // 稼働中は害虫が常時動いているが畑には入れず、作物は無事
    raidUseCase.execute(89);
    expect(pestRaid.getStatus().phase).toBe("GUARDED");
    expect(pestRaid.isBreached()).toBe(false);
    expect(pestRaid.getStatus().targetPlotId).toBe("plot-2");
    expect(field.getCropCount()).toBe(1);

    // ちょうど0秒到達: まだ侵入前または直後で作物は無事
    raidUseCase.execute(1);
    expect(timer.isExpired()).toBe(true);
    expect(field.getCropCount()).toBe(1);

    // 害虫が防衛範囲に入るまで進める
    for (let i = 0; i < 40 && !pestRaid.isBreached(); i++) {
      raidUseCase.execute(0.25);
    }
    expect(pestRaid.isBreached()).toBe(true);
    expect(field.getCropCount()).toBe(1);

    // 一時停止中は害虫の移動も猶予経過も止まる
    timer.pause();
    const pausedSnapshot = pestRaid.getPests();
    const pausedElapsed = pestRaid.getStatus().elapsedSeconds;
    raidUseCase.execute(10);
    expect(pestRaid.getPests()).toEqual(pausedSnapshot);
    expect(pestRaid.getStatus().elapsedSeconds).toBe(pausedElapsed);
    timer.resume();

    for (let i = 0; i < 40 && pestRaid.getStatus().phase !== "EATING"; i++) {
      raidUseCase.execute(0.25);
    }
    expect(pestRaid.getStatus().phase).toBe("EATING");

    // 残り猶予の0.5秒前まではまだ無事
    const remaining = pestRaid.getStatus().remainingGraceSeconds;
    if (remaining > 0.5) {
      raidUseCase.execute(remaining - 0.5);
    }
    expect(field.getCropCount()).toBe(1);
    expect(pestRaid.getStatus().phase).toBe("EATING");

    // 猶予終了で全滅・撤退開始
    raidUseCase.execute(0.5);
    expect(field.getCropCount()).toBe(0);
    expect(pestRaid.getStatus().cropsDestroyed).toBe(true);
    expect(pestRaid.isRetreating()).toBe(true);

    // 装置が止まったままなら撤退・再出現後に再び侵入してくる
    let reEntered = false;
    for (let i = 0; i < 60; i++) {
      raidUseCase.execute(0.25);
      if (pestRaid.isBreached()) {
        reEntered = true;
        break;
      }
    }
    expect(reEntered).toBe(true);
  });

  it("作物が空のときも同じようにplot-1へ来て、切れれば侵入し猶予後に去る", () => {
    const pestRaid = new PestRaid();
    const raidUseCase = new TickGameUseCase({ timer, field, pestRaid });

    raidUseCase.execute(90);
    expect(pestRaid.getStatus().targetPlotId).toBe("plot-1");
    expect(pestRaid.getPests().length).toBeLessThanOrEqual(PEST_COUNT);

    for (let i = 0; i < 40 && pestRaid.getStatus().phase !== "EATING"; i++) {
      raidUseCase.execute(0.25);
    }
    expect(pestRaid.isBreached()).toBe(true);
    expect(pestRaid.getStatus().phase).toBe("EATING");

    raidUseCase.execute(pestRaid.getStatus().remainingGraceSeconds);
    expect(pestRaid.getStatus().cropsDestroyed).toBe(true);
    expect(pestRaid.getStatus().hadCropsOnDevastation).toBe(false);
    expect(pestRaid.isRetreating()).toBe(true);
  });
});

