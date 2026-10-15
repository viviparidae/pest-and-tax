import { SafetyTimer } from "./domain/entities/SafetyTimer";
import { CropField } from "./domain/entities/CropField";
import { DefenseFacility } from "./domain/entities/DefenseFacility";
import { Player } from "./domain/entities/Player";
import { CropType } from "./domain/entities/Crop";
import { GameController } from "./adapters/controllers/GameController";

const timer = new SafetyTimer({ maxSeconds: 90 });
const field = new CropField();
const defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
const player = new Player({ initialGold: 50 });

const controller = new GameController({ timer, field, defense, player });

const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
const ctx = canvas?.getContext("2d");

let lastTimestamp = performance.now();

function update(now: number) {
  const dtSeconds = Math.min((now - lastTimestamp) / 1000, 0.25);
  lastTimestamp = now;

  controller.onTick(dtSeconds);
  render();

  requestAnimationFrame(update);
}

function render() {
  if (!ctx || !canvas) return;

  // 画面クリア
  ctx.fillStyle = "#2e3440";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const hud = controller.getHUDViewModel();

  // タイマーゲージ背景
  ctx.fillStyle = "#4c566a";
  ctx.fillRect(40, 30, 300, 24);

  // タイマーゲージ本体（時間減少で色変化）
  const gaugeWidth = Math.max(0, (hud.gaugePercent / 100) * 300);
  ctx.fillStyle = hud.gaugePercent > 30 ? "#a3be8c" : hud.gaugePercent > 10 ? "#ebcb8b" : "#bf616a";
  ctx.fillRect(40, 30, gaugeWidth, 24);

  // HUD テキスト
  ctx.fillStyle = "#eceff4";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText(`⏱️ 安心タイマー: ${hud.timerDisplay} (${hud.gaugePercent}%)`, 40, 22);

  ctx.fillText(`💰 所持金: ${hud.gold}G`, 400, 48);
  ctx.fillText(`🛡️ 防衛Lv: ${hud.defenseLevel}`, 550, 48);

  if (hud.isPaused) {
    ctx.fillStyle = "#ebcb8b";
    ctx.fillText("⏸️ [一時停止中]", 250, 22);
  }

  if (hud.isExpired) {
    ctx.fillStyle = "#bf616a";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("⚠️ 害虫襲来！作物が全滅しました！", 200, 240);
  }

  // 畑の区画描画
  ctx.fillStyle = "#3b4252";
  ctx.fillRect(40, 100, 720, 280);

  ctx.fillStyle = "#eceff4";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("🌱 ハタケ区画 (全4区画)", 60, 130);

  const plots = ["plot-1", "plot-2", "plot-3", "plot-4"];
  plots.forEach((plotId, i) => {
    const x = 60 + i * 170;
    const y = 160;

    // 区画土壌
    ctx.fillStyle = "#434c5e";
    ctx.fillRect(x, y, 150, 180);

    const crop = field.getCrop(plotId);
    if (!crop) {
      ctx.fillStyle = "#d8dee9";
      ctx.font = "14px sans-serif";
      ctx.fillText(`区画 ${i + 1}: 空き`, x + 35, y + 90);
    } else {
      const isReady = crop.isHarvestable();
      ctx.fillStyle = isReady ? "#a3be8c" : "#88c0d0";
      ctx.font = "bold 14px sans-serif";
      const name = crop.getType() === CropType.BASIC_TURNIP ? "カブ (基本)" : "カボチャ (高級)";
      ctx.fillText(name, x + 20, y + 50);

      ctx.fillStyle = "#eceff4";
      ctx.font = "12px sans-serif";
      ctx.fillText(isReady ? "✨ 収穫可能！" : "🌿 成長中...", x + 30, y + 90);

      ctx.fillStyle = isReady ? "#a3be8c" : "#ebcb8b";
      ctx.fillRect(x + 20, y + 120, 110, 10);
    }
  });

  // 操作ガイド
  ctx.fillStyle = "#d8dee9";
  ctx.font = "14px sans-serif";
  ctx.fillText("【操作】[W]: ゼンマイ巻き | [1]: カブ植付 | [2]: カボチャ植付 | [H]: 収穫 | [U]: 防衛強化(50G) | [Space]: ポーズ", 40, 420);
}

// キー入力イベント
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();

  if (key === "w") {
    controller.onWind();
  } else if (key === "1") {
    const emptyPlot = ["plot-1", "plot-2", "plot-3", "plot-4"].find(p => !field.getCrop(p));
    if (emptyPlot) {
      controller.onPlantAndWater(emptyPlot, CropType.BASIC_TURNIP);
    }
  } else if (key === "2") {
    const emptyPlot = ["plot-1", "plot-2", "plot-3", "plot-4"].find(p => !field.getCrop(p));
    if (emptyPlot) {
      controller.onPlantAndWater(emptyPlot, CropType.PREMIUM_PUMPKIN);
    }
  } else if (key === "h") {
    ["plot-1", "plot-2", "plot-3", "plot-4"].forEach(plotId => {
      const crop = field.getCrop(plotId);
      if (crop && crop.isHarvestable()) {
        const harvested = field.harvest(plotId);
        player.addGold(harvested.getSellPrice());
      }
    });
  } else if (key === "u") {
    controller.onUpgradeDefense(50);
  } else if (key === " ") {
    controller.onTogglePause();
  }
});

requestAnimationFrame(update);

