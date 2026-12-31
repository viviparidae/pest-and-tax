import { SafetyTimer } from "../../domain/entities/SafetyTimer";
import { Player } from "../../domain/entities/Player";
import { CropField } from "../../domain/entities/CropField";
import { DefenseFacility } from "../../domain/entities/DefenseFacility";
import { VillageTax } from "../../domain/entities/VillageTax";
import { CropGrowthStage, CropType } from "../../domain/entities/Crop";
import type { PestRaidStatus } from "../../domain/entities/PestRaid";
import {
  ACTIVE_FARM_PLOT_ID,
  resolveNearestInteractable
} from "../../domain/WorldCollision";

export type MainActionType =
  | "NONE"
  | "PLANT"
  | "HARVEST"
  | "SHIP"
  | "WIND"
  | "CLOSE_DIALOGUE";

export interface MainActionViewModel {
  type: MainActionType;
  label: string;
  disabled: boolean;
}

export interface PlotVisualState {
  plotId: string;
  stage: CropGrowthStage | null;
  progress: number;
  cropType: CropType | null;
}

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
  mainAction?: MainActionViewModel;
  activePlot?: PlotVisualState;
  shippingMessage?: string | null;
  feedbackMessage?: string | null;
  pestRaid?: PestRaidStatus;
}

export class HUDPresenter {
  private static resolveMainAction(
    timer: SafetyTimer,
    player: Player,
    field: CropField,
    activeDialogue: { name: string; message: string; quest: string } | null
  ): MainActionViewModel {
    if (activeDialogue) {
      return { type: "CLOSE_DIALOGUE", label: "とじる", disabled: false };
    }

    if (timer.isPaused()) {
      return { type: "NONE", label: "たいき", disabled: true };
    }

    const target = resolveNearestInteractable(player.getPosition());
    if (timer.isExpired()) {
      if (target === "DEFENSE_FACILITY") {
        return { type: "WIND", label: "ぜんまいを巻く", disabled: false };
      }
      return { type: "NONE", label: "たいき", disabled: true };
    }

    if (target === "FARM_PLOT") {
      const crop = field.getCrop(ACTIVE_FARM_PLOT_ID);
      if (!crop) {
        return { type: "PLANT", label: "まく", disabled: false };
      }

      if (crop.isHarvestable()) {
        return { type: "HARVEST", label: "収穫する", disabled: false };
      }

      return { type: "NONE", label: "育成中", disabled: true };
    }

    if (target === "SHIPPING_CRATE") {
      const hasShippableCrop =
        player.getItemCount("turnip") + player.getItemCount("pumpkin") > 0;
      return { type: "SHIP", label: "出荷する", disabled: !hasShippableCrop };
    }

    if (target === "DEFENSE_FACILITY") {
      const isFull = timer.getRemainingSeconds() >= timer.getMaxSeconds();
      return { type: "WIND", label: "ぜんまいを巻く", disabled: isFull };
    }

    return { type: "NONE", label: "たいき", disabled: true };
  }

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
      shippingMessage?: string | null;
      feedbackMessage?: string | null;
      pestRaid?: PestRaidStatus;
    }
  ): HUDViewModel {
    const max = timer.getMaxSeconds();
    const remaining = timer.getRemainingSeconds();
    const gaugePercent = max > 0 ? Math.round((remaining / max) * 100) : 0;
    const activeDialogue = extra?.activeDialogue ?? null;
    const activeCrop = field.getCrop(ACTIVE_FARM_PLOT_ID);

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
      activeDialogue,
      mainAction: HUDPresenter.resolveMainAction(timer, player, field, activeDialogue),
      activePlot: {
        plotId: ACTIVE_FARM_PLOT_ID,
        stage: activeCrop ? activeCrop.getGrowthStage() : null,
        progress: activeCrop ? activeCrop.getGrowthProgress() : 0,
        cropType: activeCrop ? activeCrop.getType() : null
      },
      shippingMessage: extra?.shippingMessage ?? null,
      feedbackMessage: extra?.feedbackMessage ?? extra?.shippingMessage ?? null,
      pestRaid: extra?.pestRaid
    };
  }
}
