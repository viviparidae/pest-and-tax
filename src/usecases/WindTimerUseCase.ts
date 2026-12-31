import { SafetyTimer } from "../domain/entities/SafetyTimer";
import { PestRaid } from "../domain/entities/PestRaid";
import { DEFENSE_FACILITY_BOX } from "../domain/WorldCollision";

export interface WindTimerUseCaseDependencies {
  timer: SafetyTimer;
  pestRaid?: PestRaid;
}

export class WindTimerUseCase {
  private timer: SafetyTimer;
  private pestRaid?: PestRaid;

  constructor(deps: WindTimerUseCaseDependencies) {
    this.timer = deps.timer;
    this.pestRaid = deps.pestRaid;
  }

  public execute(): "REPELLED" | "NONE" {
    // AC-DEF-02: 手作業メンテによるタイマー回復
    this.timer.wind();
    if (this.pestRaid) {
      return this.pestRaid.onWind({
        x: DEFENSE_FACILITY_BOX.x,
        z: DEFENSE_FACILITY_BOX.z
      });
    }
    return "NONE";
  }
}

