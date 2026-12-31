import { describe, it, expect } from "vitest";
import {
  PEST_COUNT,
  PEST_GRACE_SECONDS,
  PEST_RETREAT_SECONDS,
  PestRaid
} from "../../../src/domain/entities/PestRaid";

describe("PestRaid (Domain Entity)", () => {
  const plotCenter = { x: -4.0, z: 0.65 };
  const defenseCenter = { x: -2.6, z: -4.0 };

  it("初期状態では害虫は出現していない", () => {
    const raid = new PestRaid();
    const status = raid.getStatus();

    expect(status.phase).toBe("IDLE");
    expect(status.pests).toHaveLength(0);
    expect(raid.isActive()).toBe(false);
    expect(raid.isRetreating()).toBe(false);
  });

  it("開始すると3匹の害虫が画面端から決定的な位置に出現し、畑へ向かって移動・食害する", () => {
    const raidA = new PestRaid();
    const raidB = new PestRaid();

    raidA.start("plot-1", plotCenter);
    raidB.start("plot-1", plotCenter);

    expect(raidA.getPests()).toHaveLength(PEST_COUNT);
    expect(raidA.getStatus().phase).toBe("APPROACHING");
    expect(raidA.getStatus().targetPlotId).toBe("plot-1");
    expect(raidA.getPests()).toEqual(raidB.getPests());

    const initialDistances = raidA.getPests().map((pest) =>
      Math.hypot(pest.x - plotCenter.x, pest.z - plotCenter.z)
    );

    // 3秒経過: 畑に近づいている（まだ食害前）
    const midTick = raidA.tick(3);
    raidB.tick(3);
    expect(midTick.shouldWitherCrops).toBe(false);
    expect(raidA.getPests()).toEqual(raidB.getPests());
    raidA.getPests().forEach((pest, index) => {
      const dist = Math.hypot(pest.x - plotCenter.x, pest.z - plotCenter.z);
      expect(dist).toBeLessThan(initialDistances[index]);
    });

    // さらに3秒経過（合計6秒）: 畑に到達して食害中（猶予はまだ残っている）
    const eatingTick = raidA.tick(3);
    expect(eatingTick.shouldWitherCrops).toBe(false);
    expect(raidA.getStatus().phase).toBe("EATING");
    expect(raidA.getPests().every((pest) => pest.isEating)).toBe(true);
    expect(raidA.getStatus().remainingGraceSeconds).toBe(PEST_GRACE_SECONDS - 6);
  });

  it("猶予内にぜんまいを巻くと防衛設備から離れる向きに逃げ、時間経過で消える", () => {
    const raid = new PestRaid();
    raid.start("plot-1", plotCenter);
    raid.tick(6);

    const beforeDistances = raid.getPests().map((pest) =>
      Math.hypot(pest.x - defenseCenter.x, pest.z - defenseCenter.z)
    );

    const outcome = raid.onWind(defenseCenter);
    expect(outcome).toBe("REPELLED");
    expect(raid.isActive()).toBe(false);
    expect(raid.isRetreating()).toBe(true);
    expect(raid.getStatus().resolution).toBe("REPELLED");
    expect(raid.getPests().every((pest) => pest.isRetreating && !pest.isEating)).toBe(true);

    raid.tick(1);
    raid.getPests().forEach((pest, index) => {
      const dist = Math.hypot(pest.x - defenseCenter.x, pest.z - defenseCenter.z);
      expect(dist).toBeGreaterThan(beforeDistances[index]);
    });

    raid.tick(PEST_RETREAT_SECONDS);
    expect(raid.getStatus().phase).toBe("IDLE");
    expect(raid.getPests()).toHaveLength(0);
  });

  it("猶予秒数を過ぎると全滅シグナルを返し、markDevastated後は去って再出現しない", () => {
    const raid = new PestRaid();
    raid.start("plot-1", plotCenter);

    expect(raid.tick(PEST_GRACE_SECONDS - 0.5).shouldWitherCrops).toBe(false);
    expect(raid.tick(0.5).shouldWitherCrops).toBe(true);

    raid.markDevastated(true);
    expect(raid.getStatus().cropsDestroyed).toBe(true);
    expect(raid.getStatus().hadCropsOnDevastation).toBe(true);
    expect(raid.getStatus().resolution).toBe("DEVASTATED");
    expect(raid.hasResolvedForCurrentExpiry()).toBe(true);
    expect(raid.isRetreating()).toBe(true);

    // 去りきった後はIDLE・害虫0匹
    raid.tick(PEST_RETREAT_SECONDS);
    expect(raid.getStatus().phase).toBe("IDLE");
    expect(raid.getPests()).toHaveLength(0);

    // 全滅後の巻き直しは追い返し扱いにならず、次の期限切れ用にリセットされる
    expect(raid.onWind(defenseCenter)).toBe("NONE");
    expect(raid.hasResolvedForCurrentExpiry()).toBe(false);
    expect(raid.getStatus().cropsDestroyed).toBe(false);
  });
});
