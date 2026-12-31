import { describe, it, expect } from "vitest";
import {
  PEST_COUNT,
  PEST_DEFENSE_CENTER,
  PEST_DEFENSE_RADIUS,
  PEST_GRACE_SECONDS,
  PEST_RETREAT_SECONDS,
  PestRaid
} from "../../../src/domain/entities/PestRaid";

function distanceToDefenseCenter(x: number, z: number): number {
  return Math.hypot(x - PEST_DEFENSE_CENTER.x, z - PEST_DEFENSE_CENTER.z);
}

describe("PestRaid (Domain Entity)", () => {
  const plotCenter = { x: -4.0, z: 0.65 };

  it("初期状態から3匹の害虫が防衛範囲の外側に決定的に出現している", () => {
    const raidA = new PestRaid();
    const raidB = new PestRaid();

    const status = raidA.getStatus();
    expect(status.phase).toBe("GUARDED");
    expect(status.isBreached).toBe(false);
    expect(status.pests).toHaveLength(PEST_COUNT);
    expect(status.pests).toEqual(raidB.getPests());

    for (const pest of status.pests) {
      expect(distanceToDefenseCenter(pest.x, pest.z)).toBeGreaterThan(
        PEST_DEFENSE_RADIUS
      );
    }
  });

  it("防衛稼働中は害虫が防衛範囲の境界で追い返されて畑に入れず、再出現して循環する", () => {
    const raid = new PestRaid();
    let sawRetreating = false;
    let sawRespawnedCycle = false;

    for (let i = 0; i < 60; i++) {
      const result = raid.tick(0.5, {
        isDefenseActive: true,
        targetPlotId: "plot-1",
        targetPlotCenter: plotCenter
      });
      expect(result.shouldWitherCrops).toBe(false);
      expect(raid.isBreached()).toBe(false);
      expect(raid.getStatus().phase).toBe("GUARDED");

      for (const pest of raid.getPests()) {
        expect(pest.isEating).toBe(false);
        expect(distanceToDefenseCenter(pest.x, pest.z)).toBeGreaterThanOrEqual(
          PEST_DEFENSE_RADIUS - 0.001
        );
        if (pest.isRetreating) {
          sawRetreating = true;
        }
      }

      if (sawRetreating && raid.getPests().length === PEST_COUNT) {
        sawRespawnedCycle = true;
      }
    }

    expect(sawRetreating).toBe(true);
    expect(sawRespawnedCycle).toBe(true);
  });

  it("防衛稼働中に大きなdeltaSecondsで進めても境界をすり抜けて侵入しない", () => {
    const raid = new PestRaid();
    const result = raid.tick(30, {
      isDefenseActive: true,
      targetPlotId: "plot-1",
      targetPlotCenter: plotCenter
    });

    expect(result.shouldWitherCrops).toBe(false);
    expect(raid.isBreached()).toBe(false);
    for (const pest of raid.getPests()) {
      expect(pest.isEating).toBe(false);
      expect(distanceToDefenseCenter(pest.x, pest.z)).toBeGreaterThanOrEqual(
        PEST_DEFENSE_RADIUS - 0.001
      );
    }
  });

  it("防衛停止中は境界を突破して畑に入り、猶予内の巻き直しで追い返される", () => {
    const raid = new PestRaid();
    let enteredEating = false;

    for (let i = 0; i < 40; i++) {
      const result = raid.tick(0.25, {
        isDefenseActive: false,
        targetPlotId: "plot-1",
        targetPlotCenter: plotCenter
      });
      expect(result.shouldWitherCrops).toBe(false);
      if (raid.getStatus().phase === "EATING") {
        enteredEating = true;
        break;
      }
    }

    expect(enteredEating).toBe(true);
    expect(raid.isBreached()).toBe(true);
    expect(raid.getPests().some((pest) => pest.isEating)).toBe(true);

    const outcome = raid.onWind();
    expect(outcome).toBe("REPELLED");
    expect(raid.isBreached()).toBe(false);
    expect(raid.isRetreating()).toBe(true);
    expect(raid.getStatus().phase).toBe("GUARDED");
    expect(raid.getStatus().resolution).toBe("REPELLED");
    expect(raid.getPests().every((pest) => !pest.isEating)).toBe(true);

    // 稼働中に戻れば、逃げた害虫が消えたあとも再び接近・循環する
    raid.tick(PEST_RETREAT_SECONDS + 4, {
      isDefenseActive: true,
      targetPlotId: "plot-1",
      targetPlotCenter: plotCenter
    });
    expect(raid.getPests().length).toBeGreaterThan(0);
    expect(raid.isBreached()).toBe(false);
  });

  it("侵入から猶予15秒を過ぎると全滅シグナルを返し、撤退後は常時襲来の循環に戻る", () => {
    const raid = new PestRaid();

    // 防衛境界を突破して侵入する
    while (!raid.isBreached()) {
      const res = raid.tick(0.25, {
        isDefenseActive: false,
        targetPlotId: "plot-1",
        targetPlotCenter: plotCenter
      });
      expect(res.shouldWitherCrops).toBe(false);
    }

    expect(raid.getStatus().phase).toBe("INVADING");
    expect(raid.getStatus().remainingGraceSeconds).toBe(PEST_GRACE_SECONDS);

    // 畑で食害を始める
    while (raid.getStatus().phase !== "EATING") {
      expect(
        raid.tick(0.25, {
          isDefenseActive: false,
          targetPlotId: "plot-1",
          targetPlotCenter: plotCenter
        }).shouldWitherCrops
      ).toBe(false);
    }

    const remainingBeforeWither = raid.getStatus().remainingGraceSeconds;
    expect(remainingBeforeWither).toBeGreaterThan(0);
    expect(remainingBeforeWither).toBeLessThanOrEqual(PEST_GRACE_SECONDS);
    expect(remainingBeforeWither).toBeGreaterThanOrEqual(
      PEST_GRACE_SECONDS - 0.25
    );

    // 猶予終了の0.25秒前までは全滅しない
    if (remainingBeforeWither > 0.25) {
      expect(
        raid.tick(remainingBeforeWither - 0.25, {
          isDefenseActive: false,
          targetPlotId: "plot-1",
          targetPlotCenter: plotCenter
        }).shouldWitherCrops
      ).toBe(false);
    }

    expect(
      raid.tick(0.25, {
        isDefenseActive: false,
        targetPlotId: "plot-1",
        targetPlotCenter: plotCenter
      }).shouldWitherCrops
    ).toBe(true);

    raid.markDevastated(true);
    expect(raid.getStatus().phase).toBe("DEVASTATED");
    expect(raid.getStatus().cropsDestroyed).toBe(true);
    expect(raid.getStatus().hadCropsOnDevastation).toBe(true);
    expect(raid.isBreached()).toBe(false);
    expect(raid.isRetreating()).toBe(true);

    // 装置が止まったままなら、撤退・再出現後に再び畑へ侵入する
    let reEntered = false;
    for (let i = 0; i < 60; i++) {
      raid.tick(0.25, {
        isDefenseActive: false,
        targetPlotId: "plot-1",
        targetPlotCenter: plotCenter
      });
      if (raid.isBreached()) {
        reEntered = true;
        break;
      }
    }
    expect(reEntered).toBe(true);
    expect(raid.getStatus().cropsDestroyed).toBe(false);
  });

  it("作物が空で全滅扱いの後の巻き直しは追い返しにならない", () => {
    const raid = new PestRaid();
    raid.markDevastated(false);

    expect(raid.onWind()).toBe("NONE");
    expect(raid.getStatus().cropsDestroyed).toBe(false);
    expect(raid.getStatus().phase).toBe("GUARDED");
  });
});
