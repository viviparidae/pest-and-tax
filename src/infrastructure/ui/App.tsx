import { useCallback, useEffect, useRef, useState } from "react";
import {
  GAME_TIME_SCALES,
  type GameController,
  type GameTimeScale
} from "../../adapters/controllers/GameController";
import type { HUDViewModel } from "../../adapters/presenters/HUDPresenter";
import { InputAdapter } from "../input/InputAdapter";
import { ThreeSceneRenderer } from "../three/ThreeSceneRenderer";
import { VirtualStick } from "./VirtualStick";

interface AppProps {
  controller: GameController;
}

export function App({ controller }: AppProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<InputAdapter | null>(null);
  const [hud, setHud] = useState<HUDViewModel>(() => controller.getHUDViewModel());
  const [menuOpen, setMenuOpen] = useState(false);
  const [gameTimeScale, setGameTimeScale] = useState<GameTimeScale>(
    () => controller.getGameTimeScale()
  );
  const [mvpClearBannerVisible, setMvpClearBannerVisible] = useState(false);

  const toggleMenuOrCloseDialogue = useCallback(() => {
    const current = controller.getHUDViewModel();
    if (current.activeDialogue) {
      controller.onFinishDialogue();
      const nextHud = controller.getHUDViewModel();
      if (!current.mvpCleared && nextHud.mvpCleared) {
        setMvpClearBannerVisible(true);
      }
      setHud(nextHud);
      return;
    }

    controller.onTogglePause();
    const nextHud = controller.getHUDViewModel();
    setHud(nextHud);
    setMenuOpen(nextHud.isPaused);
  }, [controller]);

  const handleMainAction = useCallback(() => {
    const current = controller.getHUDViewModel();
    controller.onMainAction();
    const nextHud = controller.getHUDViewModel();
    if (!current.mvpCleared && nextHud.mvpCleared) {
      setMvpClearBannerVisible(true);
    }
    setHud(nextHud);
  }, [controller]);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const renderer = new ThreeSceneRenderer(container);
    const input = new InputAdapter({
      onInteract: handleMainAction,
      onToggleMenu: toggleMenuOrCloseDialogue
    });
    inputRef.current = input;
    input.attach();

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccumulator = 0;

    const loop = (now: number) => {
      const dtSeconds = Math.min((now - lastTime) / 1000, 0.25);
      lastTime = now;

      controller.onTick(dtSeconds);
      const preHud = controller.getHUDViewModel();
      const isStopped = preHud.isPaused || Boolean(preHud.activeDialogue);

      const move = input.getMoveVector();
      if (!isStopped) {
        controller.onMove(move, dtSeconds);
      }
      const latestHud =
        !isStopped && (move.x !== 0 || move.y !== 0)
          ? controller.getHUDViewModel()
          : preHud;
      renderer.update(
        dtSeconds,
        move,
        isStopped,
        controller.getPlayerPosition(),
        latestHud.plots ?? [],
        latestHud.isExpired,
        controller.getPestSnapshots(),
        Boolean(latestHud.isBridgeOpened)
      );

      hudAccumulator += dtSeconds;
      if (hudAccumulator >= 0.1) {
        hudAccumulator = 0;
        setHud(latestHud);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      input.detach();
      inputRef.current = null;
      renderer.dispose();
    };
  }, [controller, handleMainAction, toggleMenuOrCloseDialogue]);

  const gaugeTone =
    hud.gaugePercent > 30 ? "ok" : hud.gaugePercent > 10 ? "warn" : "danger";
  const areaLabel = hud.currentArea === "OPPOSITE_BANK" ? "対岸" : "農園・村";
  const mainActionLabel = hud.mainAction?.label ?? (hud.activeDialogue ? "とじる" : "たいき");
  const mainActionDisabled = hud.mainAction?.disabled ?? !hud.activeDialogue;
  const statusMessage = hud.feedbackMessage ?? hud.shippingMessage;

  return (
    <div className="game-shell">
      <section className="viewport-area" aria-label="3Dゲーム画面">
        <div ref={viewportRef} className="three-canvas-mount" />

        <header className="hud-overlay">
          <div className={`hud-timer-card${hud.isExpired ? " expired" : ""}`}>
            <div className="hud-timer-row">
              <span className="hud-timer-label">安心タイマー</span>
              <span className="hud-timer-value">{hud.timerDisplay}</span>
              {hud.isExpired && <span className="hud-expired-badge">切れ</span>}
              {hud.isPaused && <span className="hud-pause-badge">停止中</span>}
            </div>
            <div className="hud-gauge-track">
              <div
                className={`hud-gauge-fill ${gaugeTone}`}
                style={{ width: `${hud.gaugePercent}%` }}
              />
            </div>
          </div>

          <div className="hud-stats-row">
            <span className="hud-pill">{hud.gold}G</span>
            <span className="hud-pill">防衛Lv.{hud.defenseLevel}</span>
            <span className="hud-pill">
              納税 {hud.taxAccumulated}/{hud.taxTarget}G
            </span>
            <span className="hud-pill">{areaLabel}</span>
          </div>
        </header>

        {hud.isExpired && !menuOpen && (
          <div className="status-banner danger" role="alert">
            {hud.pestRaid?.phase === "EATING"
              ? `害虫が畑に入った！ぜんまいを巻いて（あと${Math.ceil(hud.pestRaid.remainingGraceSeconds)}秒）`
              : hud.pestRaid?.phase === "INVADING"
                ? "防衛範囲を突破！ぜんまいを巻いて"
                : hud.pestRaid?.phase === "DEVASTATED"
                  ? hud.pestRaid.hadCropsOnDevastation
                    ? "タイマー切れ：作物が全滅しました"
                    : "タイマー切れ：害虫が去りました"
                  : "タイマー切れ！害虫が畑に向かっています"}
          </div>
        )}

        {!hud.isExpired &&
          !menuOpen &&
          !hud.activeDialogue &&
          !hud.mvpCleared &&
          statusMessage && (
            <div className="status-banner info" role="status" aria-live="polite">
              {statusMessage}
            </div>
          )}

        {mvpClearBannerVisible && !hud.activeDialogue && (
          <div className="status-banner success" role="status">
            <span>MVPクリア！</span>
            <button type="button" onClick={() => setMvpClearBannerVisible(false)}>
              とじる
            </button>
          </div>
        )}

        {hud.activeDialogue && (
          <div className="overlay-dialog" role="dialog" aria-label="会話">
            <div className="dialog-card">
              <h2>{hud.activeDialogue.name}</h2>
              <p>{hud.activeDialogue.message}</p>
              {hud.activeDialogue.quest && (
                <p className="dialog-quest">頼み事: {hud.activeDialogue.quest}</p>
              )}
              <button
                type="button"
                className="dialog-close-btn"
                onClick={toggleMenuOrCloseDialogue}
              >
                とじる
              </button>
            </div>
          </div>
        )}

        {menuOpen && (
          <div className="overlay-dialog" role="dialog" aria-label="メニュー">
            <div className="dialog-card">
              <h2>メニュー（一時停止中）</h2>
              <p className="menu-note">
                Phase 0: 3D シーン・縦持ち 2 分割レイアウト・移動の確認ビルドです。
                PC では WASD / 矢印・E・Space で操作できます。
              </p>
              <div className="debug-time-controls" role="group" aria-label="デバッグ用ゲーム時間の早回し">
                <span>デバッグ早回し ×{gameTimeScale}</span>
                <div>
                  {GAME_TIME_SCALES.map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      aria-pressed={gameTimeScale === scale}
                      onClick={() => {
                        controller.setGameTimeScale(scale);
                        setGameTimeScale(scale);
                      }}
                    >
                      ×{scale}
                    </button>
                  ))}
                </div>
              </div>
              <div className="menu-links">
                <a href="./quality-dashboard/">品質ダッシュボード</a>
                <a href="./requirements/user-stories.ja.md">要求仕様書</a>
              </div>
              <button
                type="button"
                className="dialog-close-btn"
                onClick={toggleMenuOrCloseDialogue}
              >
                ゲームに戻る
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="controller-area" aria-label="仮想コントローラー">
        <div className="controller-left">
          <VirtualStick
            onChange={(vector) => inputRef.current?.setStickVector(vector)}
          />
          <span className="controller-caption">移動</span>
        </div>

        <div className="controller-right">
          <button
            type="button"
            className="sub-action-btn"
            onPointerDown={toggleMenuOrCloseDialogue}
            onClick={(event) => {
              if (event.detail === 0) toggleMenuOrCloseDialogue();
            }}
          >
            {menuOpen ? "もどる" : "メニュー"}
          </button>
          <button
            type="button"
            className="main-action-btn"
            disabled={mainActionDisabled}
            onPointerDown={handleMainAction}
            onClick={(event) => {
              if (event.detail === 0) handleMainAction();
            }}
          >
            {mainActionLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
