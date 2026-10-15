export interface VillagerNpcProps {
  id: string;
  name: string;
  message: string;
  questTitle: string;
}

export class VillagerNpc {
  private id: string;
  private name: string;
  private message: string;
  private questTitle: string;
  private interacted: boolean;

  constructor(props: VillagerNpcProps) {
    this.id = props.id;
    this.name = props.name;
    this.message = props.message;
    this.questTitle = props.questTitle;
    this.interacted = false;
  }

  public getId(): string {
    return this.id;
  }

  public getName(): string {
    return this.name;
  }

  public getMessage(): string {
    return this.message;
  }

  public getQuestTitle(): string {
    return this.questTitle;
  }

  public markInteracted(): void {
    this.interacted = true;
  }

  public hasInteracted(): boolean {
    return this.interacted;
  }
}

