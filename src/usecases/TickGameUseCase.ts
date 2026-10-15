import { SafetyTimer } from "../domain/entities/SafetyTimer";
import { CropField } from "../domain/entities/CropField";

export interface TickGameUseCaseDependencies {
  timer: SafetyTimer;
  field: CropField;
}

export class TickGameUseCase {
  private timer: SafetyTimer;
  private field: CropField;

  constructor(deps: TickGameUseCaseDependencies) {
    this.timer = deps.timer;
    this.field = deps.field;
  }

  public execute(deltaSeconds: number): void {
    if (this.timer.isPaused()) {
      return;
    }

    this.timer.tick(deltaSeconds);

    if (this.timer.isExpired()) {
      // AC-DEF-01: タイマー0秒で作物全損
      this.field.witherAll();
    } else {
      this.field.tick(deltaSeconds);
    }
  }
}

