import { SafetyTimer } from "../../domain/entities/SafetyTimer";
import { CropField } from "../../domain/entities/CropField";
import { DefenseFacility } from "../../domain/entities/DefenseFacility";
import { Player } from "../../domain/entities/Player";
import { CropType } from "../../domain/entities/Crop";
import { TickGameUseCase } from "../../usecases/TickGameUseCase";
import { WindTimerUseCase } from "../../usecases/WindTimerUseCase";
import { UpgradeDefenseUseCase } from "../../usecases/UpgradeDefenseUseCase";
import { HUDPresenter, HUDViewModel } from "../presenters/HUDPresenter";

export interface GameControllerProps {
  timer: SafetyTimer;
  field: CropField;
  defense: DefenseFacility;
  player: Player;
}

export class GameController {
  private timer: SafetyTimer;
  private field: CropField;
  private defense: DefenseFacility;
  private player: Player;

  private tickUseCase: TickGameUseCase;
  private windUseCase: WindTimerUseCase;
  private upgradeUseCase: UpgradeDefenseUseCase;

  constructor(props: GameControllerProps) {
    this.timer = props.timer;
    this.field = props.field;
    this.defense = props.defense;
    this.player = props.player;

    this.tickUseCase = new TickGameUseCase({ timer: this.timer, field: this.field });
    this.windUseCase = new WindTimerUseCase({ timer: this.timer });
    this.upgradeUseCase = new UpgradeDefenseUseCase({
      timer: this.timer,
      defense: this.defense,
      player: this.player
    });
  }

  public onTick(deltaTimeSeconds: number): void {
    this.tickUseCase.execute(deltaTimeSeconds);
  }

  public onWind(): void {
    this.windUseCase.execute();
  }

  public onPlantAndWater(plotId: string, type: CropType): void {
    this.field.plant(plotId, type);
    this.field.water(plotId);
  }

  public onUpgradeDefense(goldCost: number): boolean {
    const result = this.upgradeUseCase.execute(goldCost);
    return result.success;
  }

  public onTogglePause(): void {
    if (this.timer.isPaused()) {
      this.timer.resume();
    } else {
      this.timer.pause();
    }
  }

  public getHUDViewModel(): HUDViewModel {
    return HUDPresenter.present(this.timer, this.player, this.field, this.defense);
  }
}

