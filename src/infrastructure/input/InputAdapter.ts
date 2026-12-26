export interface MoveVector {
  x: number;
  y: number;
}

export interface InputCallbacks {
  onInteract?: () => void;
  onToggleMenu?: () => void;
}

export class InputAdapter {
  private stickVector: MoveVector = { x: 0, y: 0 };
  private pressedKeys = new Set<string>();
  private callbacks: InputCallbacks;
  private handleKeyDown: (e: KeyboardEvent) => void;
  private handleKeyUp: (e: KeyboardEvent) => void;
  private handleBlur: () => void;

  constructor(callbacks: InputCallbacks = {}) {
    this.callbacks = callbacks;

    this.handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (
        key === "arrowup" ||
        key === "arrowdown" ||
        key === "arrowleft" ||
        key === "arrowright" ||
        key === " "
      ) {
        e.preventDefault();
      }

      if (!e.repeat) {
        if (key === "e" || key === "enter") {
          this.callbacks.onInteract?.();
        } else if (key === " " || key === "escape") {
          this.callbacks.onToggleMenu?.();
        }
      }

      this.pressedKeys.add(key);
    };

    this.handleKeyUp = (e: KeyboardEvent) => {
      this.pressedKeys.delete(e.key.toLowerCase());
    };

    this.handleBlur = () => {
      this.pressedKeys.clear();
      this.stickVector = { x: 0, y: 0 };
    };
  }

  public attach(): void {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
  }

  public detach(): void {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    this.pressedKeys.clear();
    this.stickVector = { x: 0, y: 0 };
  }

  public setStickVector(vector: MoveVector): void {
    const len = Math.hypot(vector.x, vector.y);
    if (len > 1) {
      this.stickVector = { x: vector.x / len, y: vector.y / len };
    } else {
      this.stickVector = { x: vector.x, y: vector.y };
    }
  }

  public getMoveVector(): MoveVector {
    let kx = 0;
    let ky = 0;

    if (this.pressedKeys.has("w") || this.pressedKeys.has("arrowup")) ky -= 1;
    if (this.pressedKeys.has("s") || this.pressedKeys.has("arrowdown")) ky += 1;
    if (this.pressedKeys.has("a") || this.pressedKeys.has("arrowleft")) kx -= 1;
    if (this.pressedKeys.has("d") || this.pressedKeys.has("arrowright")) kx += 1;

    const kLen = Math.hypot(kx, ky);
    if (kLen > 0) {
      kx /= kLen;
      ky /= kLen;
    }

    const x = kx + this.stickVector.x;
    const y = ky + this.stickVector.y;
    const len = Math.hypot(x, y);

    if (len > 1) {
      return { x: x / len, y: y / len };
    }
    return { x, y };
  }
}
