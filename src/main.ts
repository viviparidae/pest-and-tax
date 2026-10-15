import { SafetyTimer } from "./domain/entities/SafetyTimer";
import { CropField } from "./domain/entities/CropField";
import { DefenseFacility } from "./domain/entities/DefenseFacility";
import { Player } from "./domain/entities/Player";
import { VillageTax } from "./domain/entities/VillageTax";
import { VillagerNpc } from "./domain/entities/VillagerNpc";
import { ScavengeSpot } from "./domain/entities/ScavengeSpot";
import { CropType } from "./domain/entities/Crop";
import { GameController } from "./adapters/controllers/GameController";

const timer = new SafetyTimer({ maxSeconds: 90 });
const field = new CropField();
const defense = new DefenseFacility({ level: 1, maxTimerSeconds: 90 });
const player = new Player({ initialGold: 50 });
const tax = new VillageTax({ targetAmount: 500, accumulatedAmount: 0 });
const npc = new VillagerNpc({
  id: "npc-inventor",
  name: "変わり者の発明家 ポロン",
  message: "おお！橋を直して渡ってきてくれたんじゃな！ハタケの害虫を追い払う珍発明を手伝っておくれ！",
  questTitle: "新型カカシの設計図集め"
});

const wildSpot = new ScavengeSpot({ id: "wild-1", itemId: "seed_turnip", itemCount: 2 });

const controller = new GameController({ timer, field, defense, player, tax, npc });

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
  ctx.fillStyle = "#1e1e2e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const hud = controller.getHUDViewModel();

  // 上部HUD
  ctx.fillStyle = "#313244";
  ctx.fillRect(20, 16, 760, 48);

  // タイマーゲージ背景
  ctx.fillStyle = "#45475a";
  ctx.fillRect(36, 28, 220, 24);

  // タイマーゲージ本体
  const gaugeWidth = Math.max(0, (hud.gaugePercent / 100) * 220);
  ctx.fillStyle = hud.gaugePercent > 30 ? "#a6e3a1" : hud.gaugePercent > 10 ? "#f9e2af" : "#f38ba8";
  ctx.fillRect(36, 28, gaugeWidth, 24);

  // HUD テキスト
  ctx.fillStyle = "#cdd6f4";
  ctx.font = "bold 14px sans-serif";
  ctx.fillText(`⏱️ タイマー: ${hud.timerDisplay} (${hud.gaugePercent}%)`, 40, 22);

  ctx.fillText(`💰 所持金: ${hud.gold}G`, 270, 44);
  ctx.fillText(`🛡️ 防衛Lv: ${hud.defenseLevel}`, 380, 44);
  ctx.fillText(`🌉 納税: ${hud.taxAccumulated}/${hud.taxTarget}G`, 480, 44);

  ctx.fillStyle = hud.currentArea === "OPPOSITE_BANK" ? "#89b4fa" : "#a6adc8";
  ctx.fillText(`📍 エリア: ${hud.currentArea === "OPPOSITE_BANK" ? "川の対岸" : "農園・村"}`, 640, 44);

  if (hud.isPaused) {
    ctx.fillStyle = "#fab387";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText("⏸️ [一時停止]", 180, 22);
  }

  // 畑エリア描画
  ctx.fillStyle = "#282a36";
  ctx.fillRect(20, 76, 480, 290);

  ctx.fillStyle = "#cdd6f4";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText("🌱 ハタケ区画 (全4マス)", 36, 100);

  const plots = ["plot-1", "plot-2", "plot-3", "plot-4"];
  plots.forEach((plotId, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 36 + col * 224;
    const y = 115 + row * 115;

    ctx.fillStyle = "#383a59";
    ctx.fillRect(x, y, 208, 95);

    const crop = field.getCrop(plotId);
    if (!crop) {
      ctx.fillStyle = "#6272a4";
      ctx.font = "13px sans-serif";
      ctx.fillText(`区画 ${i + 1}: 空き地`, x + 50, y + 50);
    } else {
      const isReady = crop.isHarvestable();
      ctx.fillStyle = isReady ? "#50fa7b" : "#8be9fd";
      ctx.font = "bold 13px sans-serif";
      const name = crop.getType() === CropType.BASIC_TURNIP ? "カブ (基本:20G)" : "カボチャ (高級:100G)";
      ctx.fillText(name, x + 16, y + 36);

      ctx.fillStyle = "#f8f8f2";
      ctx.font = "12px sans-serif";
      ctx.fillText(isReady ? "✨ [H]で収穫・出荷！" : "🌿 成長中...", x + 20, y + 62);

      ctx.fillStyle = isReady ? "#50fa7b" : "#ffb86c";
      ctx.fillRect(x + 16, y + 74, 176, 8);
    }
  });

  // 右側インフラ・探索エリア描画
  ctx.fillStyle = "#282a36";
  ctx.fillRect(520, 76, 260, 290);

  ctx.fillStyle = "#cdd6f4";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText("🗺️ 村のインフラ・探索", 536, 100);

  // 壊れた橋の表示
  ctx.fillStyle = hud.isBridgeOpened ? "#50fa7b" : "#ff5555";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(hud.isBridgeOpened ? "🌉 橋: 修復完了 (通行可能!)" : `🌉 壊れた橋: 修復中 (${hud.taxAccumulated}/${hud.taxTarget}G)`, 536, 135);

  // 住民NPCの表示
  ctx.fillStyle = "#bd93f9";
  ctx.fillText(`👤 NPC: 変わり者の発明家ポロン`, 536, 175);
  ctx.font = "12px sans-serif";
  ctx.fillStyle = hud.currentArea === "OPPOSITE_BANK" ? "#f1fa8c" : "#6272a4";
  ctx.fillText(hud.currentArea === "OPPOSITE_BANK" ? "➔ 対岸に到着！[E]で話しかける" : "（橋を修復して対岸へ渡ると遭遇）", 536, 195);

  // 野生採集スポット
  ctx.fillStyle = "#f1fa8c";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(`🌿 野生採集スポット: ${wildSpot.canHarvest() ? "野草・種あり [S]で採集" : "採集済"}`, 536, 235);

  // MVP クリアバッジ
  if (hud.mvpCleared) {
    ctx.fillStyle = "#a6e3a1";
    ctx.fillRect(536, 275, 230, 75);
    ctx.fillStyle = "#11111b";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("🎉 MVP プロトタイプクリア！", 546, 305);
    ctx.font = "12px sans-serif";
    ctx.fillText("橋の修復と住民対話を達成しました", 546, 330);
  }

  // 会話ダイアログ表示（会話イベント中）
  if (hud.activeDialogue) {
    ctx.fillStyle = "rgba(17, 17, 27, 0.95)";
    ctx.fillRect(40, 140, 720, 180);
    ctx.strokeStyle = "#89b4fa";
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 140, 720, 180);

    ctx.fillStyle = "#a6e3a1";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(`🗣️ ${hud.activeDialogue.name}`, 60, 175);

    ctx.fillStyle = "#cdd6f4";
    ctx.font = "14px sans-serif";
    ctx.fillText(hud.activeDialogue.message, 60, 210);

    ctx.fillStyle = "#f9e2af";
    ctx.fillText(`📜 頼み事: 「${hud.activeDialogue.quest}」`, 60, 245);

    ctx.fillStyle = "#a6adc8";
    ctx.font = "12px sans-serif";
    ctx.fillText("（[E]キー または [Space]キー で会話を閉じる）", 60, 285);
  }

  // 全滅アラート
  if (hud.isExpired) {
    ctx.fillStyle = "#f38ba8";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText("⚠️ 害虫襲来！安心タイマーが切れ、作物が全滅しました！", 120, 230);
    ctx.font = "14px sans-serif";
    ctx.fillText("（[W]キーでゼンマイを巻き、[S]キーで野生の種を採集して再起してください）", 120, 260);
  }

  // 操作ガイド
  ctx.fillStyle = "#bac2de";
  ctx.font = "13px sans-serif";
  ctx.fillText("【キー操作】[W]:ゼンマイ巻き | [1]:カブ植付 | [2]:カボチャ植付 | [H]:収穫・出荷 | [U]:防衛強化(50G)", 20, 395);
  ctx.fillText("[T]:村へ納税(50G) | [B]:橋を渡る(修復後) | [E]:NPC会話 | [S]:野生採集 | [Space]:ポーズ", 20, 420);
}

// キー入力イベント
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();

  const hud = controller.getHUDViewModel();
  if (hud.activeDialogue) {
    if (key === "e" || key === " " || key === "escape") {
      controller.onFinishDialogue();
    }
    return;
  }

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
      controller.onHarvest(plotId);
    });
    controller.onShipAll();
  } else if (key === "u") {
    controller.onUpgradeDefense(50);
  } else if (key === "t") {
    controller.onPayTax(50);
  } else if (key === "b") {
    controller.onCrossBridge();
  } else if (key === "e") {
    controller.onTalkToNpc();
  } else if (key === "s") {
    if (wildSpot.canHarvest()) {
      controller.onScavenge(wildSpot);
    }
  } else if (key === " ") {
    controller.onTogglePause();
  }
});

requestAnimationFrame(update);
