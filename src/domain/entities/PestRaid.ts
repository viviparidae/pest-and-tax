import type { WorldPosition } from "../WorldCollision";

export type PestRaidPhase =
  | "GUARDED"
  | "BREACHING"
  | "INVADING"
  | "EATING"
  | "DEVASTATED";

export type PestRaidResolution = "NONE" | "REPELLED" | "DEVASTATED";

export type PestState = "APPROACHING" | "EATING" | "RETREATING" | "RESPAWNING";

export interface PestSnapshot {
  id: string;
  x: number;
  z: number;
  facing: number;
  isEating: boolean;
  isRetreating: boolean;
  eatPhase: number;
}

export interface PestRaidStatus {
  phase: PestRaidPhase;
  targetPlotId: string | null;
  elapsedSeconds: number;
  graceSeconds: number;
  remainingGraceSeconds: number;
  isBreached: boolean;
  cropsDestroyed: boolean;
  hadCropsOnDevastation: boolean;
  resolution: PestRaidResolution;
  pests: PestSnapshot[];
}

export interface PestRaidTickContext {
  isDefenseActive: boolean;
  targetPlotId: string;
  targetPlotCenter: WorldPosition;
}

export interface PestRaidTickResult {
  shouldWitherCrops: boolean;
}

export interface PestRaidProps {
  graceSeconds?: number;
  retreatSeconds?: number;
  defenseCenter?: WorldPosition;
  defenseRadius?: number;
}

export const PEST_COUNT = 3;
export const PEST_GRACE_SECONDS = 15;
export const PEST_RETREAT_SECONDS = 2.8;
export const PEST_DEFENSE_CENTER: Readonly<WorldPosition> = {
  x: -5.15,
  z: -0.4
};
export const PEST_DEFENSE_RADIUS = 3.5;

const PEST_RETREAT_DISTANCE = 9.0;
const PEST_ARRIVAL_EPSILON = 0.05;
const MAX_STEP_SECONDS = 0.25;

const PEST_SPAWN_CONFIGS: ReadonlyArray<{
  id: string;
  spawn: WorldPosition;
  plotOffset: WorldPosition;
  approachSpeed: number;
  respawnDelaySeconds: number;
}> = [
  {
    id: "pest-1",
    spawn: { x: 5.2, z: 2.6 },
    plotOffset: { x: 0.55, z: 0.15 },
    approachSpeed: 1.9,
    respawnDelaySeconds: 1.8
  },
  {
    id: "pest-2",
    spawn: { x: -1.4, z: 7.4 },
    plotOffset: { x: -0.15, z: 0.52 },
    approachSpeed: 1.7,
    respawnDelaySeconds: 2.3
  },
  {
    id: "pest-3",
    spawn: { x: -10.8, z: 3.4 },
    plotOffset: { x: -0.55, z: -0.25 },
    approachSpeed: 1.55,
    respawnDelaySeconds: 2.8
  }
];

interface ActivePest {
  id: string;
  state: PestState;
  spawn: WorldPosition;
  plotOffset: WorldPosition;
  approachSpeed: number;
  respawnDelaySeconds: number;
  x: number;
  z: number;
  facing: number;
  retreatStart: WorldPosition;
  retreatEnd: WorldPosition;
  retreatElapsedSeconds: number;
  respawnElapsedSeconds: number;
  phaseOffset: number;
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

function computeFacing(from: WorldPosition, to: WorldPosition): number {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (dx === 0 && dz === 0) {
    return 0;
  }
  return Math.atan2(dx, dz);
}

export class PestRaid {
  private readonly graceSeconds: number;
  private readonly retreatSeconds: number;
  private readonly defenseCenter: WorldPosition;
  private readonly defenseRadius: number;

  private phase: PestRaidPhase = "GUARDED";
  private targetPlotId: string | null = null;
  private elapsedSeconds = 0;
  private animationTime = 0;
  private breachActive = false;
  private cropsDestroyed = false;
  private hadCropsOnDevastation = false;
  private resolution: PestRaidResolution = "NONE";
  private pests: ActivePest[];

  constructor(props?: PestRaidProps) {
    const graceSeconds = props?.graceSeconds ?? PEST_GRACE_SECONDS;
    const retreatSeconds = props?.retreatSeconds ?? PEST_RETREAT_SECONDS;
    const defenseRadius = props?.defenseRadius ?? PEST_DEFENSE_RADIUS;
    if (graceSeconds <= 0) {
      throw new Error("Grace seconds must be positive");
    }
    if (retreatSeconds <= 0) {
      throw new Error("Retreat seconds must be positive");
    }
    if (defenseRadius <= 0) {
      throw new Error("Defense radius must be positive");
    }
    this.graceSeconds = graceSeconds;
    this.retreatSeconds = retreatSeconds;
    this.defenseCenter = props?.defenseCenter
      ? { ...props.defenseCenter }
      : { ...PEST_DEFENSE_CENTER };
    this.defenseRadius = defenseRadius;

    this.pests = PEST_SPAWN_CONFIGS.map((cfg, index) => ({
      id: cfg.id,
      state: "APPROACHING",
      spawn: { ...cfg.spawn },
      plotOffset: { ...cfg.plotOffset },
      approachSpeed: cfg.approachSpeed,
      respawnDelaySeconds: cfg.respawnDelaySeconds,
      x: cfg.spawn.x,
      z: cfg.spawn.z,
      facing: computeFacing(cfg.spawn, this.defenseCenter),
      retreatStart: { ...cfg.spawn },
      retreatEnd: { ...cfg.spawn },
      retreatElapsedSeconds: 0,
      respawnElapsedSeconds: 0,
      phaseOffset: index * 1.1
    }));
  }

  public tick(
    deltaSeconds: number,
    context: PestRaidTickContext
  ): PestRaidTickResult {
    if (deltaSeconds <= 0) {
      return { shouldWitherCrops: false };
    }

    this.targetPlotId = context.targetPlotId;
    let remaining = deltaSeconds;

    while (remaining > 0) {
      const step = Math.min(remaining, MAX_STEP_SECONDS);
      remaining -= step;
      const result = this.stepSimulation(step, context);
      if (result.shouldWitherCrops) {
        return result;
      }
    }

    return { shouldWitherCrops: false };
  }

  private stepSimulation(
    stepSeconds: number,
    context: PestRaidTickContext
  ): PestRaidTickResult {
    this.animationTime += stepSeconds;

    let anyInside = false;
    let anyEating = false;

    for (const pest of this.pests) {
      if (pest.state === "RESPAWNING") {
        pest.respawnElapsedSeconds += stepSeconds;
        if (pest.respawnElapsedSeconds >= pest.respawnDelaySeconds) {
          this.respawnPest(pest, context.targetPlotCenter);
        }
        continue;
      }

      if (pest.state === "RETREATING") {
        pest.retreatElapsedSeconds += stepSeconds;
        const t = Math.min(1, pest.retreatElapsedSeconds / this.retreatSeconds);
        pest.x = lerp(pest.retreatStart.x, pest.retreatEnd.x, t);
        pest.z = lerp(pest.retreatStart.z, pest.retreatEnd.z, t);
        if (pest.retreatElapsedSeconds >= this.retreatSeconds) {
          pest.state = "RESPAWNING";
          pest.respawnElapsedSeconds = 0;
        }
        continue;
      }

      const target = {
        x: context.targetPlotCenter.x + pest.plotOffset.x,
        z: context.targetPlotCenter.z + pest.plotOffset.z
      };

      if (pest.state === "EATING") {
        if (context.isDefenseActive) {
          this.beginRetreatForPest(pest, this.defenseCenter);
        } else {
          pest.x = target.x;
          pest.z = target.z;
          anyInside = true;
          anyEating = true;
        }
        continue;
      }

      // APPROACHING
      const dx = target.x - pest.x;
      const dz = target.z - pest.z;
      const distToTarget = Math.hypot(dx, dz);
      const moveDist = pest.approachSpeed * stepSeconds;

      if (distToTarget <= moveDist + PEST_ARRIVAL_EPSILON) {
        pest.x = target.x;
        pest.z = target.z;
      } else {
        const inv = 1 / distToTarget;
        pest.x += dx * inv * moveDist;
        pest.z += dz * inv * moveDist;
        pest.facing = computeFacing({ x: 0, z: 0 }, { x: dx, z: dz });
      }

      const distToCenter = Math.hypot(
        pest.x - this.defenseCenter.x,
        pest.z - this.defenseCenter.z
      );

      if (context.isDefenseActive) {
        if (distToCenter <= this.defenseRadius) {
          // 防衛範囲の境界に到達したら押し戻されて逃げ去る
          if (distToCenter > 0.001) {
            const nx = (pest.x - this.defenseCenter.x) / distToCenter;
            const nz = (pest.z - this.defenseCenter.z) / distToCenter;
            pest.x = this.defenseCenter.x + nx * this.defenseRadius;
            pest.z = this.defenseCenter.z + nz * this.defenseRadius;
          }
          this.beginRetreatForPest(pest, this.defenseCenter);
        }
        continue;
      }

      // 防衛停止中: 境界を突破して畑に入り、到達したら食害開始
      if (distToCenter <= this.defenseRadius) {
        anyInside = true;
      }
      if (Math.hypot(target.x - pest.x, target.z - pest.z) <= PEST_ARRIVAL_EPSILON) {
        pest.state = "EATING";
        pest.facing = computeFacing({ x: pest.x, z: pest.z }, context.targetPlotCenter);
        anyInside = true;
        anyEating = true;
      }
    }

    if (context.isDefenseActive) {
      this.breachActive = false;
      this.elapsedSeconds = 0;
      this.phase = "GUARDED";
      return { shouldWitherCrops: false };
    }

    // 防衛停止中: 全滅直後の撤退中かつ新規侵入がない間は DEVASTATED を維持
    if (this.cropsDestroyed && !anyInside) {
      this.phase = "DEVASTATED";
      return { shouldWitherCrops: false };
    }

    if (anyInside) {
      if (this.cropsDestroyed) {
        // 装置が止まったまま再び侵入されたら新しい猶予サイクルを始める
        this.cropsDestroyed = false;
        this.hadCropsOnDevastation = false;
        this.resolution = "NONE";
        this.elapsedSeconds = 0;
      }
      this.breachActive = true;
    if (anyEating) {
      this.elapsedSeconds += stepSeconds;
      this.phase = "EATING";
      if (this.elapsedSeconds >= this.graceSeconds) {
        return { shouldWitherCrops: true };
      }
    } else {
      this.phase = "INVADING";
      }
      return { shouldWitherCrops: false };
    }

    if (this.breachActive) {
      this.phase = "INVADING";
    if (this.elapsedSeconds > 0) {
      this.elapsedSeconds += stepSeconds;
      if (this.elapsedSeconds >= this.graceSeconds) {
        return { shouldWitherCrops: true };
      }
      }
      return { shouldWitherCrops: false };
    }

    this.phase = "BREACHING";
    return { shouldWitherCrops: false };
  }

  private respawnPest(pest: ActivePest, plotCenter: WorldPosition): void {
    const target = {
      x: plotCenter.x + pest.plotOffset.x,
      z: plotCenter.z + pest.plotOffset.z
    };
    pest.state = "APPROACHING";
    pest.x = pest.spawn.x;
    pest.z = pest.spawn.z;
    pest.retreatElapsedSeconds = 0;
    pest.respawnElapsedSeconds = 0;
    pest.facing = computeFacing(pest.spawn, target);
  }

  private beginRetreatForPest(pest: ActivePest, origin: WorldPosition): void {
    pest.state = "RETREATING";
    pest.retreatElapsedSeconds = 0;
    pest.retreatStart = { x: pest.x, z: pest.z };

    const dx = pest.x - origin.x;
    const dz = pest.z - origin.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 0.001 ? dx / dist : 0;
    const dirZ = dist > 0.001 ? dz / dist : 1;
    pest.retreatEnd = {
      x: pest.x + dirX * PEST_RETREAT_DISTANCE,
      z: pest.z + dirZ * PEST_RETREAT_DISTANCE
    };
    pest.facing = computeFacing(pest.retreatStart, pest.retreatEnd);
  }

  public markDevastated(hadCrops: boolean): void {
    this.cropsDestroyed = true;
    this.hadCropsOnDevastation = hadCrops;
    this.resolution = "DEVASTATED";
    this.breachActive = false;
    this.elapsedSeconds = 0;
    this.phase = "DEVASTATED";

    for (const pest of this.pests) {
      if (pest.state === "APPROACHING" || pest.state === "EATING") {
        this.beginRetreatForPest(pest, this.defenseCenter);
      }
    }
  }

  public onWind(origin: WorldPosition = this.defenseCenter): "REPELLED" | "NONE" {
    const hadIntruders =
      this.breachActive ||
      this.pests.some((pest) => {
        if (pest.state === "EATING") return true;
        if (pest.state === "APPROACHING") {
          return (
            Math.hypot(
              pest.x - this.defenseCenter.x,
              pest.z - this.defenseCenter.z
            ) <= this.defenseRadius
          );
        }
        return false;
      });

    this.cropsDestroyed = false;
    this.hadCropsOnDevastation = false;
    this.breachActive = false;
    this.elapsedSeconds = 0;
    this.phase = "GUARDED";

    if (hadIntruders) {
      this.resolution = "REPELLED";
      for (const pest of this.pests) {
        if (
          pest.state === "EATING" ||
          (pest.state === "APPROACHING" &&
            Math.hypot(
              pest.x - this.defenseCenter.x,
              pest.z - this.defenseCenter.z
            ) <= this.defenseRadius)
        ) {
          this.beginRetreatForPest(pest, origin);
        }
      }
      return "REPELLED";
    }

    this.resolution = "NONE";
    return "NONE";
  }

  public getDefenseCenter(): WorldPosition {
    return { ...this.defenseCenter };
  }

  public getDefenseRadius(): number {
    return this.defenseRadius;
  }

  public isBreached(): boolean {
    return this.breachActive;
  }

  public isRetreating(): boolean {
    return this.pests.some((pest) => pest.state === "RETREATING");
  }

  public getPests(): PestSnapshot[] {
    return this.pests
      .filter((pest) => pest.state !== "RESPAWNING")
      .map((pest) => ({
        id: pest.id,
        x: pest.x,
        z: pest.z,
        facing: pest.facing,
        isEating: pest.state === "EATING",
        isRetreating: pest.state === "RETREATING",
        eatPhase: this.animationTime + pest.phaseOffset
      }));
  }

  public getStatus(): PestRaidStatus {
    return {
      phase: this.phase,
      targetPlotId: this.targetPlotId,
      elapsedSeconds: this.elapsedSeconds,
      graceSeconds: this.graceSeconds,
      remainingGraceSeconds: Math.max(0, this.graceSeconds - this.elapsedSeconds),
      isBreached: this.breachActive,
      cropsDestroyed: this.cropsDestroyed,
      hadCropsOnDevastation: this.hadCropsOnDevastation,
      resolution: this.resolution,
      pests: this.getPests()
    };
  }
}
