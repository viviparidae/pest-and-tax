import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { SafetyTimer } from "./domain/entities/SafetyTimer";
import { CropField } from "./domain/entities/CropField";
import { DefenseFacility } from "./domain/entities/DefenseFacility";
import { Player } from "./domain/entities/Player";
import { VillageTax } from "./domain/entities/VillageTax";
import { VillagerNpc } from "./domain/entities/VillagerNpc";
import { GameController } from "./adapters/controllers/GameController";
import { App } from "./infrastructure/ui/App";
import "./infrastructure/ui/styles.css";

const timer = new SafetyTimer({ maxSeconds: 90 });
const field = new CropField();
const defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
const player = new Player({ initialGold: 50 });
const tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 0 });
const npc = new VillagerNpc({
  id: "npc-inventor",
  name: "変わり者の発明家 ポロン",
  message:
    "おお！橋を直して渡ってきてくれたんじゃな！ハタケの害虫を追い払う珍発明を手伝っておくれ！",
  questTitle: "新型カカシの設計図集め"
});

const controller = new GameController({
  timer,
  field,
  defense,
  player,
  tax,
  npc
});

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App controller={controller} />
    </StrictMode>
  );
}
