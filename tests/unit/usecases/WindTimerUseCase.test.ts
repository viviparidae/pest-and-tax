import { describe, it, expect } from "vitest";
import { SafetyTimer } from "../../../src/domain/entities/SafetyTimer";
import { PestRaid } from "../../../src/domain/entities/PestRaid";
import { WindTimerUseCase } from "../../../src/usecases/WindTimerUseCase";

describe("WindTimerUseCase", () => {
  it("減少している安心タイマーを最大秒数まで回復する", () => {
    const timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 30 });
    const useCase = new WindTimerUseCase({ timer });

    const outcome = useCase.execute();

    expect(outcome).toBe("NONE");
    expect(timer.getRemainingSeconds()).toBe(90);
    expect(timer.isExpired()).toBe(false);
  });

  it("0秒で切れている安心タイマーを最大秒数まで回復し、期限切れ状態を解除する", () => {
    const timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 0 });
    const useCase = new WindTimerUseCase({ timer });

    expect(timer.isExpired()).toBe(true);
    const outcome = useCase.execute();

    expect(outcome).toBe("NONE");
    expect(timer.getRemainingSeconds()).toBe(90);
    expect(timer.isExpired()).toBe(false);
  });

  it("害虫の侵入中に巻き直すと追い返しを返し、タイマーを最大秒数まで回復する", () => {
    const timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 0 });
    const pestRaid = new PestRaid();
    pestRaid.tick(10, {
      isDefenseActive: false,
      targetPlotId: "plot-1",
      targetPlotCenter: { x: -4.0, z: 0.65 }
    });
    expect(pestRaid.isBreached()).toBe(true);
    const useCase = new WindTimerUseCase({ timer, pestRaid });

    const outcome = useCase.execute();

    expect(outcome).toBe("REPELLED");
    expect(timer.getRemainingSeconds()).toBe(90);
    expect(timer.isExpired()).toBe(false);
    expect(pestRaid.isBreached()).toBe(false);
    expect(pestRaid.isRetreating()).toBe(true);
  });

  it("稼働中（侵入なし）の巻き直しはNONEを返し、タイマーを最大秒数まで回復する", () => {
    const timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 45 });
    const pestRaid = new PestRaid();
    const useCase = new WindTimerUseCase({ timer, pestRaid });

    const outcome = useCase.execute();

    expect(outcome).toBe("NONE");
    expect(timer.getRemainingSeconds()).toBe(90);
  });
});
