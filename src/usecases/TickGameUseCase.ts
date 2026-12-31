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
  pestRaid?: PestRaid;
}

export class TickGameUseCase {
  private timer: SafetyTimer;
  private field: CropField;
  private pestRaid?: PestRaid;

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

    if (!this.pestRaid) {
      if (this.timer.isExpired()) {
        // AC-DEF-01: タイマー0秒で作物全損（猶予なし・既存受け入れ互換）
        this.field.witherAll();
      } else {
        this.field.tick(deltaSeconds);
      }
      return;
    }

    const activeSeconds = Math.max(0, Math.min(deltaSeconds, prevRemaining));
    if (activeSeconds > 0) {
      this.field.tick(activeSeconds);
    }

    if (this.timer.isExpired()) {
      const overflowSeconds = Math.max(0, deltaSeconds - prevRemaining);
      if (!this.pestRaid.isActive() && !this.pestRaid.hasResolvedForCurrentExpiry()) {
        const targetPlotId =
          this.field.getFirstOccupiedPlotId() ?? ACTIVE_FARM_PLOT_ID;
        const plotBox =
          FARM_PLOT_BOXES.find((plot) => plot.id === targetPlotId) ??
          ACTIVE_FARM_PLOT;
        this.pestRaid.start(targetPlotId, { x: plotBox.x, z: plotBox.z });
      }

      const result = this.pestRaid.tick(overflowSeconds);
      if (result.shouldWitherCrops) {
        // AC-DEF-01: 猶予終了後に害虫食害で未収穫作物が全滅する
        const hadCrops = this.field.getCropCount() > 0;
        this.field.witherAll();
        this.pestRaid.markDevastated(hadCrops);
      }
    } else if (this.pestRaid.isRetreating()) {
      this.pestRaid.tick(deltaSeconds);
    }
  }
}

