import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryGameStateRepository } from "../../src/infrastructure/storage/InMemoryGameStateRepository";
import { SavedGameState } from "../../src/adapters/ports/IGameStateRepository";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { Player } from "../../src/domain/entities/Player";
import { DefenseFacility } from "../../src/domain/entities/DefenseFacility";

describe("GameStateRepository Integration", () => {
  let repository: InMemoryGameStateRepository;

  beforeEach(() => {
    repository = new InMemoryGameStateRepository();
  });

  it("ゲーム状態を保存し、再読込してドメインエンティティを復元できる", () => {
    const timer = new SafetyTimer({ maxSeconds: 180, currentSeconds: 120 });
    const player = new Player({ initialGold: 75 });
    player.addItem("turnip", 3);
    const defense = new DefenseFacility({ level: 2, maxTimerSeconds: 180 });

    const stateToSave: SavedGameState = {
      timer: {
        maxSeconds: timer.getMaxSeconds(),
        currentSeconds: timer.getRemainingSeconds()
      },
      player: {
        gold: player.getGold(),
        inventory: {
          turnip: player.getItemCount("turnip")
        }
      },
      defense: {
        level: defense.getLevel(),
        maxTimerSeconds: defense.getMaxTimerSeconds()
      }
    };

    return repository.save(stateToSave).then(() => {
      return repository.load().then((loaded) => {
        expect(loaded).not.toBeNull();
        if (!loaded) return;

        // 復元したデータからドメインエンティティを再構築
        const restoredTimer = new SafetyTimer({
          maxSeconds: loaded.timer.maxSeconds,
          currentSeconds: loaded.timer.currentSeconds
        });
        const restoredPlayer = new Player({ initialGold: loaded.player.gold });
        for (const [item, count] of Object.entries(loaded.player.inventory)) {
          restoredPlayer.addItem(item, count);
        }
        const restoredDefense = new DefenseFacility({
          level: loaded.defense.level,
          maxTimerSeconds: loaded.defense.maxTimerSeconds
        });

        expect(restoredTimer.getMaxSeconds()).toBe(180);
        expect(restoredTimer.getRemainingSeconds()).toBe(120);
        expect(restoredPlayer.getGold()).toBe(75);
        expect(restoredPlayer.getItemCount("turnip")).toBe(3);
        expect(restoredDefense.getLevel()).toBe(2);
      });
    });
  });

  it("データが存在しない場合はnullを返す", () => {
    return repository.load().then((loaded) => {
      expect(loaded).toBeNull();
    });
  });
});

