export interface SavedGameState {
  timer: {
    maxSeconds: number;
    currentSeconds: number;
  };
  player: {
    gold: number;
    inventory: Record<string, number>;
  };
  defense: {
    level: number;
    maxTimerSeconds: number;
  };
}

export interface IGameStateRepository {
  save(state: SavedGameState): Promise<void>;
  load(): Promise<SavedGameState | null>;
  clear(): Promise<void>;
}

