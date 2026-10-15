import { describe, it, expect, beforeEach } from "vitest";
import { VillageTax } from "../../src/domain/entities/VillageTax";
import { Player } from "../../src/domain/entities/Player";
import { PayTaxUseCase } from "../../src/usecases/PayTaxUseCase";

describe("US-TAX-01：村への納税と壊れた橋の修復", () => {
  let tax: VillageTax;
  let player: Player;
  let payTaxUseCase: PayTaxUseCase;

  beforeEach(() => {
    tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 0 });
    player = new Player({ initialGold: 600 });
    payTaxUseCase = new PayTaxUseCase({ tax, player });
  });

  describe("AC-TAX-01：累積納税と目標額への進捗更新", () => {
    it("所持金から任意の額を納税すると、所持金が減額され累計納税額が増加する", () => {
      // 【前提】プレイヤーが1以上の所持金を持っている（600G所持）
      expect(player.getGold()).toBe(600);
      expect(tax.getAccumulatedAmount()).toBe(0);

      // 【もし】金額（200G）を指定して納税を実行した
      const result = payTaxUseCase.execute(200);

      // 【ならば】所持金が減額され、累計納税額が増加する（未開通）
      expect(result.success).toBe(true);
      expect(player.getGold()).toBe(400);
      expect(tax.getAccumulatedAmount()).toBe(200);
      expect(tax.isBridgeOpened()).toBe(false);
      expect(result.bridgeOpened).toBe(false);
    });
  });

  describe("AC-TAX-02：目標額達成による壊れた橋の開通", () => {
    it("累計納税額が目標額（500G）に達すると壊れた橋が開通する", () => {
      // 【前提】壊れた橋が通行止め状態であり、累計納税額が目標未満である（200G納税済）
      payTaxUseCase.execute(200);
      expect(tax.isBridgeOpened()).toBe(false);

      // 【もし】追加の納税（300G）によって累計納税額が目標額（500G）に到達した
      const result = payTaxUseCase.execute(300);

      // 【ならば】壊れた橋が開通状態となり、対岸への移動が解禁される
      expect(result.success).toBe(true);
      expect(tax.getAccumulatedAmount()).toBe(500);
      expect(tax.isBridgeOpened()).toBe(true);
      expect(result.bridgeOpened).toBe(true);
    });
  });
});

