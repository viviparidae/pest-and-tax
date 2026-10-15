import { SafetyTimer } from "../../domain/entities/SafetyTimer";
import { Player } from "../../domain/entities/Player";
import { CropField } from "../../domain/entities/CropField";
import { DefenseFacility } from "../../domain/entities/DefenseFacility";
import { VillageTax } from "../../domain/entities/VillageTax";

export interface HUDViewModel {
  timerDisplay: string;
  gaugePercent: number;
  gold: number;
  cropCount: number;
  defenseLevel: number;
  isPaused: boolean;
  isExpired: boolean;
  taxAccumulated?: number;
  taxTarget?: number;
  isBridgeOpened?: boolean;
  currentArea?: string;
  mvpCleared?: boolean;
  activeDialogue?: { name: string; message: string; quest: string } | null;
}

export class HUDPresenter {
  public static present(
    timer: SafetyTimer,
    player: Player,
    field: CropField,
    defense: DefenseFacility,
    tax?: VillageTax,
    extra?: {
      currentArea?: string;
      mvpCleared?: boolean;
      activeDialogue?: { name: string; message: string; quest: string } | null;
    }
  ): HUDViewModel {
    const max = timer.getMaxSeconds();
    const remaining = timer.getRemainingSeconds();
    const gaugePercent = max > 0 ? Math.round((remaining / max) * 100) : 0;

    return {
      timerDisplay: timer.getRemainingDisplay(),
      gaugePercent,
      gold: player.getGold(),
      cropCount: field.getCropCount(),
      defenseLevel: defense.getLevel(),
      isPaused: timer.isPaused(),
      isExpired: timer.isExpired(),
      taxAccumulated: tax?.getAccumulatedAmount() ?? 0,
      taxTarget: tax?.getTargetAmount() ?? 500,
      isBridgeOpened: tax?.isBridgeOpened() ?? false,
      currentArea: extra?.currentArea ?? "FARM_VILLAGE",
      mvpCleared: extra?.mvpCleared ?? false,
      activeDialogue: extra?.activeDialogue ?? null
    };
  }
}
