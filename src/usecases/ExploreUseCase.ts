import { VillageTax } from "../domain/entities/VillageTax";
import { SafetyTimer } from "../domain/entities/SafetyTimer";
import { Player } from "../domain/entities/Player";
import { VillagerNpc } from "../domain/entities/VillagerNpc";
import { ScavengeSpot } from "../domain/entities/ScavengeSpot";

const REPEAT_DIALOGUE_MESSAGE = "次はどんな仕掛けを作ろうかのう。";

export interface ExploreUseCaseDependencies {
  tax: VillageTax;
  timer: SafetyTimer;
  player: Player;
  npc: VillagerNpc;
}

export interface CrossBridgeResult {
  success: boolean;
  currentArea: string;
  reason?: string;
}

export interface TalkEventResult {
  success: boolean;
  event?: {
    name: string;
    message: string;
    quest: string;
  };
  mvpCleared: boolean;
  reason?: string;
}

export interface ScavengeResult {
  success: boolean;
  itemId?: string;
  count?: number;
  reason?: string;
}

export class ExploreUseCase {
  private tax: VillageTax;
  private timer: SafetyTimer;
  private player: Player;
  private npc: VillagerNpc;
  private currentArea: string;
  private mvpCleared: boolean;
  private firstDialoguePendingClear: boolean;

  constructor(deps: ExploreUseCaseDependencies) {
    this.tax = deps.tax;
    this.timer = deps.timer;
    this.player = deps.player;
    this.npc = deps.npc;
    this.currentArea = "FARM_VILLAGE";
    this.mvpCleared = false;
    this.firstDialoguePendingClear = false;
  }

  public crossBridge(): CrossBridgeResult {
    if (!this.tax.isBridgeOpened()) {
      return { success: false, currentArea: this.currentArea, reason: "Bridge is broken" };
    }
    if (this.timer.isExpired()) {
      return { success: false, currentArea: this.currentArea, reason: "Safety timer expired" };
    }

    this.currentArea = "OPPOSITE_BANK";
    return { success: true, currentArea: this.currentArea };
  }

  public talkToVillager(): TalkEventResult {
    if (this.currentArea !== "OPPOSITE_BANK") {
      return { success: false, mvpCleared: false, reason: "Not in opposite bank area" };
    }

    const isFirstConversation = !this.npc.hasInteracted();
    const message = isFirstConversation
      ? this.npc.getMessage()
      : REPEAT_DIALOGUE_MESSAGE;

    // 会話中はタイマー一時停止 (AC-UI-02)
    this.timer.pause();
    this.npc.markInteracted();
    this.firstDialoguePendingClear = isFirstConversation && !this.mvpCleared;

    return {
      success: true,
      event: {
        name: this.npc.getName(),
        message,
        quest: this.npc.getQuestTitle()
      },
      mvpCleared: this.mvpCleared
    };
  }

  public finishDialogue(): void {
    if (this.firstDialoguePendingClear) {
      this.mvpCleared = true;
      this.firstDialoguePendingClear = false;
    }
    this.timer.resume();
  }

  public scavenge(spot: ScavengeSpot): ScavengeResult {
    if (!spot.canHarvest()) {
      return { success: false, reason: "Spot is empty" };
    }
    const harvested = spot.harvest();
    if (!harvested) {
      return { success: false, reason: "Failed to scavenge" };
    }
    this.player.addItem(harvested.itemId, harvested.count);
    return { success: true, itemId: harvested.itemId, count: harvested.count };
  }

  public isMvpCleared(): boolean {
    return this.mvpCleared;
  }

  public getCurrentArea(): string {
    return this.currentArea;
  }
}

