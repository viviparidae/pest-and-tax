export interface DefenseFacilityProps {
  level?: number;
  maxTimerSeconds?: number;
}

export class DefenseFacility {
  private level: number;
  private maxTimerSeconds: number;

  constructor(props?: DefenseFacilityProps) {
    this.level = props?.level ?? 1;
    this.maxTimerSeconds = props?.maxTimerSeconds ?? 90;
  }

  public getLevel(): number {
    return this.level;
  }

  public getMaxTimerSeconds(): number {
    return this.maxTimerSeconds;
  }

  public upgrade(): number {
    this.level += 1;
    // レベルアップごとに最大タイマー上限を90秒延長
    this.maxTimerSeconds += 90;
    return this.maxTimerSeconds;
  }
}

