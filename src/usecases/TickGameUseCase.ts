import { SafetyTimer } from "../domain/entities/SafetyTimer";
import { CropField } from "../domain/entities/CropField";
import { PestRaid } from "../domain/entities/PestRaid";
import {
  ACTIVE_FARM_PLOT,
  ACTIVE_FARM_PLOT_ID,
  FARM_PLOT_BOXES
} from "../domain/WorldCollision";

export interface TickGameUseCaseDependencies {
  timer: SafetyTimer;
  field: CropField;
  pestRaid: PestRaid;
}

export class TickGameUseCase {
  private timer: SafetyTimer;
  private field: CropField;
  private pestRaid: PestRaid;

  constructor(deps: TickGameUseCaseDependencies) {
    this.timer = deps.timer;
    this.field = deps.field;
    this.pestRaid = deps.pestRaid;
  }

  public execute(deltaSeconds: number): void {
    if (this.timer.isPaused()) {
      return;
    }

    const prevRemaining = this.timer.getRemainingSeconds();
    this.timer.tick(deltaSeconds);

    const activeSeconds = Math.max(0, Math.min(deltaSeconds, prevRemaining));
    if (activeSeconds > 0) {
      this.field.tick(activeSeconds);
    }

    const targetPlotId =
      this.field.getFirstOccupiedPlotId() ?? ACTIVE_FARM_PLOT_ID;
    const plotBox =
      FARM_PLOT_BOXES.find((plot) => plot.id === targetPlotId) ??
      ACTIVE_FARM_PLOT;
    const targetPlotCenter = { x: plotBox.x, z: plotBox.z };

    if (activeSeconds > 0) {
      this.pestRaid.tick(activeSeconds, {
        isDefenseActive: true,
        targetPlotId,
        targetPlotCenter
      });
    }

    const overflowSeconds = Math.max(0, deltaSeconds - prevRemaining);
    if (this.timer.isExpired() && overflowSeconds > 0) {
      const result = this.pestRaid.tick(overflowSeconds, {
        isDefenseActive: false,
        targetPlotId,
        targetPlotCenter
      });
      if (result.shouldWitherCrops) {
        // AC-DEF-01: 害虫が畑に入って猶予終了後に未収穫作物が全滅する
        const hadCrops = this.field.getCropCount() > 0;
        this.field.witherAll();
        this.pestRaid.markDevastated(hadCrops);
      }
    }
  }
}

