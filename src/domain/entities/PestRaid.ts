import type { WorldPosition } from "../WorldCollision";

export type PestRaidPhase =
  | "IDLE"
  | "APPROACHING"
  | "EATING"
  | "RETREATING";

export type PestRaidResolution = "NONE" | "REPELLED" | "DEVASTATED";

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
  cropsDestroyed: boolean;
  hadCropsOnDevastation: boolean;
  resolution: PestRaidResolution;
  pests: PestSnapshot[];
}

export interface PestRaidTickResult {
  shouldWitherCrops: boolean;
}

export interface PestRaidProps {
  graceSeconds?: number;
  retreatSeconds?: number;
}

export const PEST_COUNT = 3;
export const PEST_GRACE_SECONDS = 15;
export const PEST_RETREAT_SECONDS = 3;
const PEST_RETREAT_DISTANCE = 10.5;

const PEST_SPAWN_CONFIGS: ReadonlyArray<{
  id: string;
  spawn: WorldPosition;
  plotOffset: WorldPosition;
  approachSeconds: number;
}> = [
  {
    id: "pest-1",
    spawn: { x: 5.8, z: 2.8 },
    plotOffset: { x: 0.55, z: 0.15 },
    approachSeconds: 4.4
  },
  {
    id: "pest-2",
    spawn: { x: -1.2, z: 7.6 },
    plotOffset: { x: -0.15, z: 0.52 },
    approachSeconds: 4.9
  },
  {
    id: "pest-3",
    spawn: { x: -9.6, z: 3.1 },
    plotOffset: { x: -0.55, z: -0.25 },
    approachSeconds: 5.3
  }
];

interface ActivePest {
  id: string;
  spawn: WorldPosition;
  target: WorldPosition;
  approachSeconds: number;
  x: number;
  z: number;
  facing: number;
  isEating: boolean;
  isRetreating: boolean;
  retreatStart: WorldPosition;
  retreatEnd: WorldPosition;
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
  private phase: PestRaidPhase = "IDLE";
  private targetPlotId: string | null = null;
  private elapsedSeconds = 0;
  private retreatElapsedSeconds = 0;
  private animationTime = 0;
  private cropsDestroyed = false;
  private hadCropsOnDevastation = false;
  private resolvedForCurrentExpiry = false;
  private resolution: PestRaidResolution = "NONE";
  private pests: ActivePest[] = [];

  constructor(props?: PestRaidProps) {
    const graceSeconds = props?.graceSeconds ?? PEST_GRACE_SECONDS;
    const retreatSeconds = props?.retreatSeconds ?? PEST_RETREAT_SECONDS;
    if (graceSeconds <= 0) {
      throw new Error("Grace seconds must be positive");
    }
    if (retreatSeconds <= 0) {
      throw new Error("Retreat seconds must be positive");
    }
    this.graceSeconds = graceSeconds;
    this.retreatSeconds = retreatSeconds;
  }

  public start(targetPlotId: string, plotCenter: WorldPosition): void {
    this.phase = "APPROACHING";
    this.targetPlotId = targetPlotId;
    this.elapsedSeconds = 0;
    this.retreatElapsedSeconds = 0;
    this.cropsDestroyed = false;
    this.hadCropsOnDevastation = false;
    this.resolvedForCurrentExpiry = false;
    this.resolution = "NONE";

    this.pests = PEST_SPAWN_CONFIGS.map((cfg, index) => {
      const target = {
        x: plotCenter.x + cfg.plotOffset.x,
        z: plotCenter.z + cfg.plotOffset.z
      };
      return {
        id: cfg.id,
        spawn: { ...cfg.spawn },
        target,
        approachSeconds: cfg.approachSeconds,
        x: cfg.spawn.x,
        z: cfg.spawn.z,
        facing: computeFacing(cfg.spawn, target),
        isEating: false,
        isRetreating: false,
        retreatStart: { ...cfg.spawn },
        retreatEnd: { ...cfg.spawn },
        phaseOffset: index * 1.1
      };
    });
  }

  public tick(deltaSeconds: number): PestRaidTickResult {
    if (deltaSeconds <= 0 || this.phase === "IDLE") {
      return { shouldWitherCrops: false };
    }

    this.animationTime += deltaSeconds;

    if (this.phase === "RETREATING") {
      this.retreatElapsedSeconds += deltaSeconds;
      const t = Math.min(1, this.retreatElapsedSeconds / this.retreatSeconds);
      for (const pest of this.pests) {
        pest.x = lerp(pest.retreatStart.x, pest.retreatEnd.x, t);
        pest.z = lerp(pest.retreatStart.z, pest.retreatEnd.z, t);
      }
      if (this.retreatElapsedSeconds >= this.retreatSeconds) {
        this.phase = "IDLE";
        this.pests = [];
      }
      return { shouldWitherCrops: false };
    }

    this.elapsedSeconds += deltaSeconds;
    let anyEating = false;

    for (const pest of this.pests) {
      const t = Math.min(1, this.elapsedSeconds / pest.approachSeconds);
      pest.x = lerp(pest.spawn.x, pest.target.x, t);
      pest.z = lerp(pest.spawn.z, pest.target.z, t);
      pest.facing = computeFacing(pest.spawn, pest.target);
      pest.isEating = t >= 1;
      if (pest.isEating) {
        anyEating = true;
      }
    }

    this.phase = anyEating ? "EATING" : "APPROACHING";

    if (this.elapsedSeconds >= this.graceSeconds) {
      return { shouldWitherCrops: true };
    }

    return { shouldWitherCrops: false };
  }

  public markDevastated(hadCrops: boolean): void {
    this.cropsDestroyed = true;
    this.hadCropsOnDevastation = hadCrops;
    this.resolvedForCurrentExpiry = true;
    this.resolution = "DEVASTATED";
    this.beginRetreat();
  }

  public onWind(defenseCenter: WorldPosition): "REPELLED" | "NONE" {
    const wasActive = this.isActive();

    this.cropsDestroyed = false;
    this.hadCropsOnDevastation = false;
    this.resolvedForCurrentExpiry = false;

    if (wasActive) {
      this.resolution = "REPELLED";
      this.beginRetreat(defenseCenter);
      return "REPELLED";
    }

    this.resolution = "NONE";
    return "NONE";
  }

  private beginRetreat(repelOrigin?: WorldPosition): void {
    this.phase = "RETREATING";
    this.retreatElapsedSeconds = 0;

    for (const pest of this.pests) {
      pest.isEating = false;
      pest.isRetreating = true;
      pest.retreatStart = { x: pest.x, z: pest.z };

      if (repelOrigin) {
        const dx = pest.x - repelOrigin.x;
        const dz = pest.z - repelOrigin.z;
        const dist = Math.hypot(dx, dz);
        const dirX = dist > 0.001 ? dx / dist : 0;
        const dirZ = dist > 0.001 ? dz / dist : 1;
        pest.retreatEnd = {
          x: pest.x + dirX * PEST_RETREAT_DISTANCE,
          z: pest.z + dirZ * PEST_RETREAT_DISTANCE
        };
      } else {
        pest.retreatEnd = { ...pest.spawn };
      }

      pest.facing = computeFacing(pest.retreatStart, pest.retreatEnd);
    }
  }

  public isActive(): boolean {
    return this.phase === "APPROACHING" || this.phase === "EATING";
  }

  public isRetreating(): boolean {
    return this.phase === "RETREATING";
  }

  public hasResolvedForCurrentExpiry(): boolean {
    return this.resolvedForCurrentExpiry;
  }

  public getPests(): PestSnapshot[] {
    return this.pests.map((pest) => ({
      id: pest.id,
      x: pest.x,
      z: pest.z,
      facing: pest.facing,
      isEating: pest.isEating,
      isRetreating: pest.isRetreating,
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
      cropsDestroyed: this.cropsDestroyed,
      hadCropsOnDevastation: this.hadCropsOnDevastation,
      resolution: this.resolution,
      pests: this.getPests()
    };
  }
}
