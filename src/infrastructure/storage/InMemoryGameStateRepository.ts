import { IGameStateRepository, SavedGameState } from "../../adapters/ports/IGameStateRepository";

export class InMemoryGameStateRepository implements IGameStateRepository {
  private data: SavedGameState | null = null;

  public async save(state: SavedGameState): Promise<void> {
    // ディープコピーで保存
    this.data = JSON.parse(JSON.stringify(state));
  }

  public async load(): Promise<SavedGameState | null> {
    if (!this.data) {
      return null;
    }
    return JSON.parse(JSON.stringify(this.data));
  }

  public async clear(): Promise<void> {
    this.data = null;
  }
}

