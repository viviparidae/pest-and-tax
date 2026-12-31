import { describe, it, expect } from "vitest";
import { SafetyTimer } from "../../../src/domain/entities/SafetyTimer";
import { WindTimerUseCase } from "../../../src/usecases/WindTimerUseCase";

describe("WindTimerUseCase", () => {
  it("減少している安心タイマーを最大秒数まで回復する", () => {
    const timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 30 });
    const useCase = new WindTimerUseCase({ timer });

    useCase.execute();

    expect(timer.getRemainingSeconds()).toBe(90);
    expect(timer.isExpired()).toBe(false);
  });

  it("0秒で切れている安心タイマーを最大秒数まで回復し、期限切れ状態を解除する", () => {
    const timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 0 });
    const useCase = new WindTimerUseCase({ timer });

    expect(timer.isExpired()).toBe(true);
    useCase.execute();

    expect(timer.getRemainingSeconds()).toBe(90);
    expect(timer.isExpired()).toBe(false);
  });
});
