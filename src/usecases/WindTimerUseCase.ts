import { SafetyTimer } from "../domain/entities/SafetyTimer";

export interface WindTimerUseCaseDependencies {
  timer: SafetyTimer;
}

export class WindTimerUseCase {
  private timer: SafetyTimer;

  constructor(deps: WindTimerUseCaseDependencies) {
    this.timer = deps.timer;
  }

  public execute(): void {
    // AC-DEF-02: 手作業メンテによるタイマー回復
    this.timer.wind();
  }
}

