import { SafetyTimer } from "../../domain/entities/SafetyTimer";
import { CropField } from "../../domain/entities/CropField";
import { DefenseFacility } from "../../domain/entities/DefenseFacility";
import { Player, type PlayerMovement, type PlayerPosition } from "../../domain/entities/Player";
import { VillageTax } from "../../domain/entities/VillageTax";
import { VillagerNpc } from "../../domain/entities/VillagerNpc";
import { ScavengeSpot } from "../../domain/entities/ScavengeSpot";
import { CropType } from "../../domain/entities/Crop";
import { PestRaid, type PestSnapshot } from "../../domain/entities/PestRaid";
import {
  RIVER_CENTER,
  resolveNearestFarmPlot,
  resolveNearestInteractable
} from "../../domain/WorldCollision";
import { TickGameUseCase } from "../../usecases/TickGameUseCase";
import { WindTimerUseCase } from "../../usecases/WindTimerUseCase";
import { UpgradeDefenseUseCase } from "../../usecases/UpgradeDefenseUseCase";
import { FarmingUseCase, type ShippingResult } from "../../usecases/FarmingUseCase";
import { PayTaxUseCase } from "../../usecases/PayTaxUseCase";
import { ExploreUseCase } from "../../usecases/ExploreUseCase";
import { HUDPresenter, HUDViewModel } from "../presenters/HUDPresenter";

export const GAME_TIME_SCALES = [1, 5, 20] as const;
export type GameTimeScale = (typeof GAME_TIME_SCALES)[number];

export interface GameControllerProps {
  timer: SafetyTimer;
  field: CropField;
  defense: DefenseFacility;
  player: Player;
  tax?: VillageTax;
  npc?: VillagerNpc;
  pestRaid?: PestRaid;
}

const FEEDBACK_MESSAGE_SECONDS = 2.5;
const WIND_FEEDBACK_MESSAGE = "ぜんまいを巻いた";
const REPEL_FEEDBACK_MESSAGE = "害虫を追い返した";

interface ActiveFeedback {
  kind: "shipping" | "wind" | "pest" | "tax";
  message: string;
  remainingSeconds: number;
}

function formatShippingMessage(result: ShippingResult): string {
  const parts: string[] = [];
  if (result.turnipCount > 0) {
    parts.push(`カブ×${result.turnipCount}`);
  }
  if (result.pumpkinCount > 0) {
    parts.push(`カボチャ×${result.pumpkinCount}`);
  }
  return `${parts.join("・")}を出荷して ${result.totalEarned}G`;
}

export class GameController {
  private timer: SafetyTimer;
  private field: CropField;
  private defense: DefenseFacility;
  private player: Player;
  private tax: VillageTax;
  private npc: VillagerNpc;
  private pestRaid: PestRaid;

  private tickUseCase: TickGameUseCase;
  private windUseCase: WindTimerUseCase;
  private upgradeUseCase: UpgradeDefenseUseCase;
  private farmingUseCase: FarmingUseCase;
  private payTaxUseCase: PayTaxUseCase;
  private exploreUseCase: ExploreUseCase;

  private activeDialogue: { name: string; message: string; quest: string } | null = null;
  private activeFeedback: ActiveFeedback | null = null;
  private gameTimeScale: GameTimeScale = 1;

  constructor(props: GameControllerProps) {
    this.timer = props.timer;
    this.field = props.field;
    this.defense = props.defense;
    this.player = props.player;
    this.tax = props.tax ?? new VillageTax({ targetAmount: 500, accumulatedAmount: 0 });
    this.npc = props.npc ?? new VillagerNpc({
      id: "npc-inventor",
      name: "変わり者の発明家 ポロン",
      message:
        "おお、橋を直してくれたのか！\n納めものまでしてくれて、本当にありがとう。\nこれで向こう岸へも安心して渡れるのう。\n畑の害虫には、ぜんまいの装置が頼りじゃ。\n次はもっと役立つ発明を考えたいものじゃな。",
      questTitle: ""
    });
    this.pestRaid = props.pestRaid ?? new PestRaid();

    this.tickUseCase = new TickGameUseCase({
      timer: this.timer,
      field: this.field,
      pestRaid: this.pestRaid
    });
    this.windUseCase = new WindTimerUseCase({
      timer: this.timer,
      pestRaid: this.pestRaid
    });
    this.upgradeUseCase = new UpgradeDefenseUseCase({
      timer: this.timer,
      defense: this.defense,
      player: this.player
    });
    this.farmingUseCase = new FarmingUseCase({ field: this.field, player: this.player });
    this.payTaxUseCase = new PayTaxUseCase({ tax: this.tax, player: this.player });
    this.exploreUseCase = new ExploreUseCase({
      tax: this.tax,
      timer: this.timer,
      player: this.player,
      npc: this.npc
    });
  }

  public onTick(deltaTimeSeconds: number): void {
    const gameDeltaSeconds = deltaTimeSeconds * this.gameTimeScale;
    this.tickUseCase.execute(gameDeltaSeconds);
    if (!this.timer.isPaused() && this.activeFeedback) {
      this.activeFeedback.remainingSeconds = Math.max(
        0,
        this.activeFeedback.remainingSeconds - gameDeltaSeconds
      );
      if (this.activeFeedback.remainingSeconds === 0) {
        this.activeFeedback = null;
      }
    }
  }

  public onMove(vector: PlayerMovement, deltaTimeSeconds: number): void {
    this.player.move(vector, deltaTimeSeconds, this.tax.isBridgeOpened());
    if (
      this.player.getPosition().z < RIVER_CENTER.z &&
      this.exploreUseCase.getCurrentArea() !== "OPPOSITE_BANK"
    ) {
      this.onCrossBridge();
    }
  }

  public getPlayerPosition(): PlayerPosition {
    return this.player.getPosition();
  }

  public getPestSnapshots(): PestSnapshot[] {
    return this.pestRaid.getPests();
  }

  public onWind(): void {
    const outcome = this.windUseCase.execute();
    if (outcome === "REPELLED") {
      this.activeFeedback = {
        kind: "pest",
        message: REPEL_FEEDBACK_MESSAGE,
        remainingSeconds: FEEDBACK_MESSAGE_SECONDS
      };
      return;
    }
    this.activeFeedback = {
      kind: "wind",
      message: WIND_FEEDBACK_MESSAGE,
      remainingSeconds: FEEDBACK_MESSAGE_SECONDS
    };
  }

  public onPlantAndWater(plotId: string, type: CropType, seedItemId?: string): boolean {
    const res = this.farmingUseCase.plant(plotId, type, seedItemId);
    if (!res.success) return false;
    this.farmingUseCase.water(plotId);
    return true;
  }

  public onHarvest(plotId: string): boolean {
    const res = this.farmingUseCase.harvest(plotId);
    return res.success;
  }

  public onMainAction(): boolean {
    if (this.activeDialogue) {
      this.onFinishDialogue();
      return true;
    }

    if (this.timer.isPaused()) {
      return false;
    }

    const target = resolveNearestInteractable(this.player.getPosition());
    if (target === "DEFENSE_FACILITY") {
      if (this.timer.getRemainingSeconds() >= this.timer.getMaxSeconds()) {
        return false;
      }
      this.onWind();
      return true;
    }

    if (this.timer.isExpired()) {
      return false;
    }

    if (target === "FARM_PLOT") {
      const plot = resolveNearestFarmPlot(this.player.getPosition());
      if (!plot) return false;
      const crop = this.field.getCrop(plot.id);
      if (!crop) {
        return this.onPlantAndWater(plot.id, CropType.BASIC_TURNIP);
      }

      if (crop.isHarvestable()) {
        return this.onHarvest(plot.id);
      }

      return false;
    }

    if (target === "SHIPPING_CRATE") {
      return this.onShipAll() > 0;
    }

    if (target === "VILLAGER") {
      return this.onTalkToNpc();
    }

    if (target === "TAX_BOX") {
      return this.onPayTax(this.player.getGold());
    }

    return false;
  }

  public onShipAll(): number {
    const res = this.farmingUseCase.shipAll();
    if (res.count > 0) {
      this.activeFeedback = {
        kind: "shipping",
        message: formatShippingMessage(res),
        remainingSeconds: FEEDBACK_MESSAGE_SECONDS
      };
    }
    return res.totalEarned;
  }

  public onUpgradeDefense(goldCost: number): boolean {
    const result = this.upgradeUseCase.execute(goldCost);
    return result.success;
  }

  public onPayTax(amount: number): boolean {
    const res = this.payTaxUseCase.execute(amount);
    if (res.success) {
      const contribution = `${res.contributedAmount}G納税した（累計${res.currentAccumulated}/${this.tax.getTargetAmount()}G）`;
      this.activeFeedback = {
        kind: "tax",
        message: `${contribution}${res.bridgeOpened ? "橋が直った！" : ""}`,
        remainingSeconds: FEEDBACK_MESSAGE_SECONDS
      };
    }
    return res.success;
  }

  public onCrossBridge(): boolean {
    const res = this.exploreUseCase.crossBridge();
    return res.success;
  }

  public onTalkToNpc(): boolean {
    const res = this.exploreUseCase.talkToVillager();
    if (res.success && res.event) {
      this.activeDialogue = res.event;
      return true;
    }
    return false;
  }

  public onFinishDialogue(): void {
    this.activeDialogue = null;
    this.exploreUseCase.finishDialogue();
  }

  public onScavenge(spot: ScavengeSpot): boolean {
    const res = this.exploreUseCase.scavenge(spot);
    return res.success;
  }

  public onTogglePause(): void {
    if (this.timer.isPaused()) {
      this.timer.resume();
    } else {
      this.timer.pause();
    }
  }

  public setGameTimeScale(scale: GameTimeScale): void {
    this.gameTimeScale = scale;
  }

  public getGameTimeScale(): GameTimeScale {
    return this.gameTimeScale;
  }

  public getHUDViewModel(): HUDViewModel {
    return HUDPresenter.present(this.timer, this.player, this.field, this.defense, this.tax, {
      currentArea: this.exploreUseCase.getCurrentArea(),
      mvpCleared: this.exploreUseCase.isMvpCleared(),
      activeDialogue: this.activeDialogue,
      shippingMessage:
        this.activeFeedback?.kind === "shipping" ? this.activeFeedback.message : null,
      feedbackMessage: this.activeFeedback?.message ?? null,
      pestRaid: this.pestRaid.getStatus()
    });
  }

  public getTax(): VillageTax {
    return this.tax;
  }

  public getNpc(): VillagerNpc {
    return this.npc;
  }
}
