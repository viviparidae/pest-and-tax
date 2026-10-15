import { SafetyTimer } from "../../domain/entities/SafetyTimer";
import { Player } from "../../domain/entities/Player";
import { CropField } from "../../domain/entities/CropField";
import { DefenseFacility } from "../../domain/entities/DefenseFacility";

export interface HUDViewModel {
  timerDisplay: string;
  gaugePercent: number;
  gold: number;
  cropCount: number;
  defenseLevel: number;
  isPaused: boolean;
  isExpired: boolean;
}

export class HUDPresenter {
  public static present(
    timer: SafetyTimer,
    player: Player,
    field: CropField,
    defense: DefenseFacility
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
      isExpired: timer.isExpired()
    };
  }
}

