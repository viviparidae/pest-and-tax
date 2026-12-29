import { CropField } from "../domain/entities/CropField";
import { Crop, CropType, CROP_CONFIGS } from "../domain/entities/Crop";
import { Player } from "../domain/entities/Player";

export interface FarmingUseCaseDependencies {
  field: CropField;
  player: Player;
}

export interface FarmingActionResult {
  success: boolean;
  reason?: string;
  crop?: Crop;
}

export interface ShippingResult {
  totalEarned: number;
  count: number;
  turnipCount: number;
  pumpkinCount: number;
}

export class FarmingUseCase {
  private field: CropField;
  private player: Player;

  constructor(deps: FarmingUseCaseDependencies) {
    this.field = deps.field;
    this.player = deps.player;
  }

  public plant(plotId: string, type: CropType, seedItemId?: string): FarmingActionResult {
    if (seedItemId) {
      if (this.player.getItemCount(seedItemId) <= 0) {
        return { success: false, reason: `No ${seedItemId} in inventory` };
      }
    }

    try {
      const crop = this.field.plant(plotId, type);
      if (seedItemId) {
        this.player.removeItem(seedItemId, 1);
      }
      return { success: true, crop };
    } catch (err: any) {
      return { success: false, reason: err.message };
    }
  }

  public water(plotId: string): FarmingActionResult {
    try {
      this.field.water(plotId);
      return { success: true };
    } catch (err: any) {
      return { success: false, reason: err.message };
    }
  }

  public harvest(plotId: string): FarmingActionResult {
    try {
      const crop = this.field.harvest(plotId);
      const itemKey = crop.getType() === CropType.BASIC_TURNIP ? "turnip" : "pumpkin";
      this.player.addItem(itemKey, 1);
      return { success: true, crop };
    } catch (err: any) {
      return { success: false, reason: err.message };
    }
  }

  public shipAll(): ShippingResult {
    let totalEarned = 0;
    let count = 0;

    const turnipCount = this.player.getItemCount("turnip");
    if (turnipCount > 0) {
      const turnipPrice = CROP_CONFIGS[CropType.BASIC_TURNIP].sellPrice;
      const earnings = turnipCount * turnipPrice;
      this.player.removeItem("turnip", turnipCount);
      totalEarned += earnings;
      count += turnipCount;
    }

    const pumpkinCount = this.player.getItemCount("pumpkin");
    if (pumpkinCount > 0) {
      const pumpkinPrice = CROP_CONFIGS[CropType.PREMIUM_PUMPKIN].sellPrice;
      const earnings = pumpkinCount * pumpkinPrice;
      this.player.removeItem("pumpkin", pumpkinCount);
      totalEarned += earnings;
      count += pumpkinCount;
    }

    this.player.addGold(totalEarned);
    return { totalEarned, count, turnipCount, pumpkinCount };
  }
}

