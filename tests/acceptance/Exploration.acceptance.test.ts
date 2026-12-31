import { describe, it, expect, beforeEach } from "vitest";
import { VillageTax } from "../../src/domain/entities/VillageTax";
import { SafetyTimer } from "../../src/domain/entities/SafetyTimer";
import { Player } from "../../src/domain/entities/Player";
import { VillagerNpc } from "../../src/domain/entities/VillagerNpc";
import { ExploreUseCase } from "../../src/usecases/ExploreUseCase";

describe("US-EXPL-01：対岸エリアの探索と住民NPCの遭遇（MVPゴール）", () => {
  let tax: VillageTax;
  let timer: SafetyTimer;
  let player: Player;
  let npc: VillagerNpc;
  let exploreUseCase: ExploreUseCase;

  beforeEach(() => {
    tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 500 }); // 橋は修復済み
    timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 60 }); // タイマー稼働中
    player = new Player();
    npc = new VillagerNpc({
      id: "npc-inventor",
      name: "変わり者の発明家 ポロン",
      message:
        "おお、橋を直してくれたのか！\n納めものまでしてくれて、本当にありがとう。\nこれで向こう岸へも安心して渡れるのう。\n畑の害虫には、ぜんまいの装置が頼りじゃ。\n次はもっと役立つ発明を考えたいものじゃな。",
      questTitle: ""
    });

    exploreUseCase = new ExploreUseCase({ tax, timer, player, npc });
  });

  describe("AC-EXPL-01：新エリア到達と住民NPCとの対話イベント", () => {
    it("橋が未修復の場合は対岸へ渡ることができない", () => {
      const closedTax = new VillageTax({ targetAmount: 500, accumulatedAmount: 200 });
      const closedExplore = new ExploreUseCase({ tax: closedTax, timer, player, npc });

      const crossResult = closedExplore.crossBridge();
      expect(crossResult.success).toBe(false);
      expect(crossResult.reason).toContain("Bridge is broken");
    });

    it("タイマーが切れている場合は探索へ出発できない", () => {
      timer.tick(60); // 0秒
      expect(timer.isExpired()).toBe(true);

      const crossResult = exploreUseCase.crossBridge();
      expect(crossResult.success).toBe(false);
      expect(crossResult.reason).toContain("Safety timer expired");
    });

    it("会話を終えるとMVPクリアになり、再度話すと短い会話になる", () => {
      // 【前提】壊れた橋が修復され通行可能であり、安心タイマーが残り時間ゼロになっていない
      expect(tax.isBridgeOpened()).toBe(true);
      expect(timer.isExpired()).toBe(false);

      // 【もし】橋を渡って対岸エリアへ移動し、住民NPCに話しかけた
      const crossResult = exploreUseCase.crossBridge();
      expect(crossResult.success).toBe(true);
      expect(crossResult.currentArea).toBe("OPPOSITE_BANK");

      const talkResult = exploreUseCase.talkToVillager();

      // 【ならば】住民NPCとの会話が発生し、会話中はまだMVPクリアにならない
      expect(talkResult.success).toBe(true);
      expect(talkResult.event?.name).toBe("変わり者の発明家 ポロン");
      expect(talkResult.event?.message.split("\n")).toHaveLength(5);
      expect(talkResult.mvpCleared).toBe(false);
      expect(exploreUseCase.isMvpCleared()).toBe(false);

      // 会話中はタイマーが一時停止していること (AC-UI-02)
      expect(timer.isPaused()).toBe(true);

      // 【もし】会話を終える
      exploreUseCase.finishDialogue();

      // 【ならば】MVPクリアになり、タイマーが再開する
      expect(exploreUseCase.isMvpCleared()).toBe(true);
      expect(timer.isPaused()).toBe(false);

      // クリア後の再会話では短い一言になり、クリア達成を繰り返さない
      const repeatTalk = exploreUseCase.talkToVillager();
      expect(repeatTalk.success).toBe(true);
      expect(repeatTalk.event?.message.split("\n")).toHaveLength(1);
      expect(repeatTalk.mvpCleared).toBe(true);
      exploreUseCase.finishDialogue();
      expect(exploreUseCase.isMvpCleared()).toBe(true);
    });
  });
});

