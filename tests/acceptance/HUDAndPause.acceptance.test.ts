import { describe, it, expect, beforeEach } from "vitest";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { CropField } from "../../src/domain/entities/CropField";
import { DefenseFacility } from "../../src/domain/entities/DefenseFacility";
import { Player } from "../../src/domain/entities/Player";
import { GameController } from "../../src/adapters/controllers/GameController";

describe("US-UI-01：安心タイマーのHUD表示と会話時の一時停止", () => {
  let timer: SafetyTimer;
  let field: CropField;
  let defense: DefenseFacility;
  let player: Player;
  let controller: GameController;

  beforeEach(() => {
    timer = new SafetyTimer({ maxSeconds: 90 });
    field = new CropField();
    defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
    player = new Player({ initialGold: 100 });
    controller = new GameController({ timer, field, defense, player });
  });

  describe("AC-UI-01：ゼンマイゲージと残り時間の常時HUD表示", () => {
    it("HUD上にゼンマイゲージ残量割合と分:秒フォーマットがリアルタイムに正確に提供される", () => {
      // 【前提】ゲームプレイの探索・移動画面である
      // 【もし】画面を描画した（初期状態）
      let hud = controller.getHUDViewModel();

      // 【ならば】ゼンマイゲージが100%、「01:30」と表示される
      expect(hud.gaugePercent).toBe(100);
      expect(hud.timerDisplay).toBe("01:30");

      // 45秒経過
      controller.onTick(45);
      hud = controller.getHUDViewModel();
      expect(hud.gaugePercent).toBe(50);
      expect(hud.timerDisplay).toBe("00:45");
    });
  });

  describe("AC-UI-02：NPC会話およびメニュー閲覧時のタイマー一時停止", () => {
    it("ダイアログ・メニューを開くとタイマーが一時停止し、閉じるまで時間は減少しない", () => {
      // 【前提】安心タイマーがカウントダウン中である
      controller.onTick(20);
      expect(timer.getRemainingSeconds()).toBe(70);

      // 【もし】NPC会話・メニューを開く操作を実行した
      controller.onTogglePause(); // 一時停止開始
      expect(controller.getHUDViewModel().isPaused).toBe(true);

      // 60秒分の時間が経過してもタイマーは減少しない (NFR-REL-01: 一時停止中はタイマー消費0秒)
      controller.onTick(60);
      expect(timer.getRemainingSeconds()).toBe(70);
      expect(controller.getHUDViewModel().timerDisplay).toBe("01:10");

      // 【ならば】ダイアログを閉じるとタイマーが再開し、再び時間が進む
      controller.onTogglePause(); // 再開
      expect(controller.getHUDViewModel().isPaused).toBe(false);

      controller.onTick(10);
      expect(timer.getRemainingSeconds()).toBe(60);
      expect(controller.getHUDViewModel().timerDisplay).toBe("01:00");
    });
  });
});

