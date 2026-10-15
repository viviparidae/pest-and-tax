import { describe, it, expect } from "vitest";
import { SafetyTimer } from "../../../src/domain/entities/SafetyTimer";

describe("SafetyTimer (Domain Entity)", () => {
  describe("初期化", () => {
    it("maxSecondsを指定して正しく初期化できる", () => {
      const timer = new SafetyTimer({ maxSeconds: 120 });
      expect(timer.getMaxSeconds()).toBe(120);
      expect(timer.getRemainingSeconds()).toBe(120);
      expect(timer.isExpired()).toBe(false);
      expect(timer.isPaused()).toBe(false);
    });

    it("currentSecondsを指定して初期化できる", () => {
      const timer = new SafetyTimer({ maxSeconds: 120, currentSeconds: 50 });
      expect(timer.getRemainingSeconds()).toBe(50);
    });

    it("maxSecondsが0以下の場合はエラーをスローする", () => {
      expect(() => new SafetyTimer({ maxSeconds: 0 })).toThrowError("Max seconds must be positive");
      expect(() => new SafetyTimer({ maxSeconds: -10 })).toThrowError("Max seconds must be positive");
    });
  });

  describe("tick進行と境界値", () => {
    it("指定秒数分だけ残り時間が減少する", () => {
      const timer = new SafetyTimer({ maxSeconds: 90 });
      timer.tick(25);
      expect(timer.getRemainingSeconds()).toBe(65);
    });

    it("残り時間は0未満にならず0でクランプされる", () => {
      const timer = new SafetyTimer({ maxSeconds: 90 });
      timer.tick(100);
      expect(timer.getRemainingSeconds()).toBe(0);
      expect(timer.isExpired()).toBe(true);
    });

    it("0以下のdeltaSecondsでのtickは何もしない", () => {
      const timer = new SafetyTimer({ maxSeconds: 90 });
      timer.tick(0);
      timer.tick(-10);
      expect(timer.getRemainingSeconds()).toBe(90);
    });
  });

  describe("一時停止 (pause / resume)", () => {
    it("一時停止中はtickしても残り時間が減少しない", () => {
      const timer = new SafetyTimer({ maxSeconds: 90 });
      timer.pause();
      expect(timer.isPaused()).toBe(true);

      timer.tick(30);
      expect(timer.getRemainingSeconds()).toBe(90);

      timer.resume();
      expect(timer.isPaused()).toBe(false);

      timer.tick(30);
      expect(timer.getRemainingSeconds()).toBe(60);
    });
  });

  describe("ゼンマイ巻き (wind)", () => {
    it("減少した残り時間を現在のmaxSecondsまで即座に回復する", () => {
      const timer = new SafetyTimer({ maxSeconds: 120 });
      timer.tick(80);
      expect(timer.getRemainingSeconds()).toBe(40);

      timer.wind();
      expect(timer.getRemainingSeconds()).toBe(120);
    });
  });

  describe("最大上限拡張 (upgradeMax)", () => {
    it("新しい上限値に更新され、差分が残り時間にも加算される", () => {
      const timer = new SafetyTimer({ maxSeconds: 90, currentSeconds: 60 });
      timer.upgradeMax(180);
      expect(timer.getMaxSeconds()).toBe(180);
      expect(timer.getRemainingSeconds()).toBe(150);
    });

    it("現在の上限以下の値を指定した場合はエラーをスローする", () => {
      const timer = new SafetyTimer({ maxSeconds: 90 });
      expect(() => timer.upgradeMax(90)).toThrowError("New max seconds must be greater than current max");
      expect(() => timer.upgradeMax(60)).toThrowError("New max seconds must be greater than current max");
    });
  });

  describe("UI表示フォーマット (getRemainingDisplay)", () => {
    it("分:秒の2桁ゼロ埋めフォーマットで文字列を返す", () => {
      const timer = new SafetyTimer({ maxSeconds: 90 });
      expect(timer.getRemainingDisplay()).toBe("01:30");

      timer.tick(35); // 55秒
      expect(timer.getRemainingDisplay()).toBe("00:55");

      timer.tick(55); // 0秒
      expect(timer.getRemainingDisplay()).toBe("00:00");
    });
  });
});

