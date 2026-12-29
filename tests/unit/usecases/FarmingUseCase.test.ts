import { describe, it, expect, beforeEach } from "vitest";
import { FarmingUseCase } from "../../../src/usecases/FarmingUseCase";
import { CropField } from "../../../src/domain/entities/CropField";
import { CropType } from "../../../src/domain/entities/Crop";
import { Player } from "../../../src/domain/entities/Player";

describe("FarmingUseCase (Usecase Unit)", () => {
  let field: CropField;
  let player: Player;
  let useCase: FarmingUseCase;

  beforeEach(() => {
    field = new CropField();
    player = new Player({ initialGold: 0 });
    useCase = new FarmingUseCase({ field, player });
  });

  it("種アイテムを持たずに植えようとすると失敗する", () => {
    const result = useCase.plant("plot-1", CropType.BASIC_TURNIP, "seed_turnip");
    expect(result.success).toBe(false);
    expect(result.reason).toContain("No seed_turnip in inventory");
    expect(field.getCropCount()).toBe(0);
  });

  it("空き区画に種を植え、インベントリから種が1つ消費される", () => {
    player.addItem("seed_turnip", 2);
    const result = useCase.plant("plot-1", CropType.BASIC_TURNIP, "seed_turnip");
    expect(result.success).toBe(true);
    expect(player.getItemCount("seed_turnip")).toBe(1);
    expect(field.getCropCount()).toBe(1);
  });

  it("既に作物が存在する区画に植えようとすると失敗する", () => {
    player.addItem("seed_turnip", 2);
    useCase.plant("plot-1", CropType.BASIC_TURNIP, "seed_turnip");
    const result = useCase.plant("plot-1", CropType.BASIC_TURNIP, "seed_turnip");
    expect(result.success).toBe(false);
    expect(result.reason).toContain("already occupied");
  });

  it("存在しない区画に水をやろうとすると失敗する", () => {
    const result = useCase.water("non-existent");
    expect(result.success).toBe(false);
  });

  it("未成熟の作物を収穫しようとすると失敗する", () => {
    player.addItem("seed_turnip", 1);
    useCase.plant("plot-1", CropType.BASIC_TURNIP, "seed_turnip");
    const result = useCase.harvest("plot-1");
    expect(result.success).toBe(false);
    expect(player.getItemCount("turnip")).toBe(0);
  });

  it("作物がない状態での一括出荷は0G獲得となる", () => {
    const result = useCase.shipAll();
    expect(result).toEqual({
      totalEarned: 0,
      count: 0,
      turnipCount: 0,
      pumpkinCount: 0
    });
    expect(player.getGold()).toBe(0);
  });

  it("カブだけを持っている状態で一括出荷すると個数×20G増え、所持数が0になる", () => {
    player.addItem("turnip", 3);

    const result = useCase.shipAll();

    expect(result).toEqual({
      totalEarned: 60,
      count: 3,
      turnipCount: 3,
      pumpkinCount: 0
    });
    expect(player.getGold()).toBe(60);
    expect(player.getItemCount("turnip")).toBe(0);
  });

  it("カブとカボチャを持っている状態で一括出荷すると既存sellPrice合計が増え、両方0になる", () => {
    player.addGold(15);
    player.addItem("turnip", 2);
    player.addItem("pumpkin", 1);

    const result = useCase.shipAll();

    expect(result).toEqual({
      totalEarned: 140,
      count: 3,
      turnipCount: 2,
      pumpkinCount: 1
    });
    expect(player.getGold()).toBe(155);
    expect(player.getItemCount("turnip")).toBe(0);
    expect(player.getItemCount("pumpkin")).toBe(0);
  });
});

