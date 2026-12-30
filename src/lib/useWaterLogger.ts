"use client";

import { useCallback } from "react";
import { useKiff } from "./store";
import { todayISO } from "./date";
import { waterGoalStreak } from "./trend";
import { playGoal, playSplash } from "./sounds";
import type { WaterLog } from "./types";

export function waterTotalFor(waters: WaterLog[], date: string): number {
  return waters.filter((w) => !w.deleted && w.date === date).reduce((a, w) => a + w.amountMl, 0);
}

/**
 * Logs water and handles the delightful bits: splash sound, goal celebration,
 * unlocking Water Hoops on the first goal, and Little Fishy after 7 days.
 */
export function useWaterLogger() {
  return useCallback((amountMl: number, label?: string) => {
    const before = useKiff.getState();
    const date = todayISO();
    const goal = before.data.settings.targets.waterMl;
    const was = waterTotalFor(before.data.waters, date);
    const { waterHoops: hadHoops, littleFishy: hadFishy } = before.data.settings.unlock;

    before.addWater(amountMl, label, date);
    playSplash(before.data.settings.soundOn);

    const mid = useKiff.getState();
    const now = waterTotalFor(mid.data.waters, date);
    const justHitGoal = goal > 0 && was < goal && now >= goal;
    const streak = waterGoalStreak(mid.data.waters, goal, date);

    let unlockHoops = false;
    let unlockFishy = false;

    if (justHitGoal && !hadHoops) {
      mid.markUnlocked("waterHoops");
      unlockHoops = true;
    }
    if (streak >= 7 && !hadFishy) {
      useKiff.getState().markUnlocked("littleFishy");
      unlockFishy = true;
    }

    if (unlockHoops) {
      playGoal(before.data.settings.soundOn);
      mid.celebrate("Goal hit! You unlocked Water Hoops");
    } else if (unlockFishy) {
      playGoal(before.data.settings.soundOn);
      mid.celebrate("7-day streak! Little Fishy hatched");
    } else if (justHitGoal) {
      playGoal(before.data.settings.soundOn);
      mid.celebrate(streak >= 2 ? `Goal hit — ${streak} days in a row!` : "Goal hit! Hydration champion");
    }
  }, []);
}
