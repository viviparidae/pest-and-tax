export interface SafetyTimerProps {
  maxSeconds: number;
  currentSeconds?: number;
}

export class SafetyTimer {
  private maxSeconds: number;
  private currentSeconds: number;
  private paused: boolean;

  constructor(props: SafetyTimerProps) {
    if (props.maxSeconds <= 0) {
      throw new Error("Max seconds must be positive");
    }
    this.maxSeconds = props.maxSeconds;
    this.currentSeconds = props.currentSeconds !== undefined ? props.currentSeconds : props.maxSeconds;
    this.paused = false;
  }

  public tick(deltaSeconds: number): void {
    if (this.paused || deltaSeconds <= 0) {
      return;
    }
    this.currentSeconds = Math.max(0, this.currentSeconds - deltaSeconds);
  }

  public wind(): void {
    this.currentSeconds = this.maxSeconds;
  }

  public upgradeMax(newMaxSeconds: number): void {
    if (newMaxSeconds <= this.maxSeconds) {
      throw new Error("New max seconds must be greater than current max");
    }
    const diff = newMaxSeconds - this.maxSeconds;
    this.maxSeconds = newMaxSeconds;
    this.currentSeconds += diff;
  }

  public pause(): void {
    this.paused = true;
  }

  public resume(): void {
    this.paused = false;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public isExpired(): boolean {
    return this.currentSeconds <= 0;
  }

  public getRemainingSeconds(): number {
    return this.currentSeconds;
  }

  public getMaxSeconds(): number {
    return this.maxSeconds;
  }

  public getRemainingDisplay(): string {
    const minutes = Math.floor(this.currentSeconds / 60);
    const seconds = Math.floor(this.currentSeconds % 60);
    const pad = (n: number) => n.toString().padStart(2, "0");
    return `${pad(minutes)}:${pad(seconds)}`;
  }
}

