import { describe, it, expect, beforeEach } from "vitest";
import { PayTaxUseCase } from "../../../src/usecases/PayTaxUseCase";
import { VillageTax } from "../../../src/domain/entities/VillageTax";
import { Player } from "../../../src/domain/entities/Player";

describe("PayTaxUseCase (Usecase Unit)", () => {
  let tax: VillageTax;
  let player: Player;
  let useCase: PayTaxUseCase;

  beforeEach(() => {
    tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 0 });
    player = new Player({ initialGold: 300 });
    useCase = new PayTaxUseCase({ tax, player });
  });

  it("0以下の金額を納税しようとするとエラーとなり失敗する", () => {
    const result1 = useCase.execute(0);
    expect(result1.success).toBe(false);
    expect(result1.reason).toContain("positive");

    const result2 = useCase.execute(-50);
    expect(result2.success).toBe(false);
  });

  it("所持金を超える金額を納税しようとすると失敗し残高は維持される", () => {
    const result = useCase.execute(350);
    expect(result.success).toBe(false);
    expect(result.reason).toContain("Insufficient gold");
    expect(player.getGold()).toBe(300);
    expect(tax.getAccumulatedAmount()).toBe(0);
  });

  it("所持金以内の金額を納税すると、残高が減り累計額が増加する", () => {
    const result = useCase.execute(100);
    expect(result.success).toBe(true);
    expect(player.getGold()).toBe(200);
    expect(result.currentAccumulated).toBe(100);
    expect(result.bridgeOpened).toBe(false);
  });

  it("目標額500Gに達するとbridgeOpenedがtrueになる", () => {
    player.addGold(300); // 所持金 600G
    const result = useCase.execute(500);
    expect(result.success).toBe(true);
    expect(result.bridgeOpened).toBe(true);
    expect(tax.isBridgeOpened()).toBe(true);
  });
});

