import { expect, it } from "vitest";
import { campaign } from "../src/levels";
import {
  achievementProgress,
  grantCampaignReward,
  medalDetails,
  milestones,
  newSave,
  parseSave,
  settleDailyAttempt,
  trackDailyAttempt,
} from "../src/save";

it("preserves a 25/26 collection and verifies the 300th star separately from all 100 clears", () => {
  const save = newSave();
  for (const level of campaign) save.stars[level.n] = level.n === 100 ? 2 : 3;
  save.medals = medalDetails
    .map(([name]) => name)
    .filter((name) => name !== "Flawless Campaign");
  const restored = parseSave(JSON.stringify(save));
  expect(restored.medals).toHaveLength(25);
  expect(new Set(restored.medals).size).toBe(25);
  expect(achievementProgress(restored, "Legendary Explorer")).toBe(
    "100 / 100 Story missions",
  );
  expect(achievementProgress(restored, "Flawless Campaign")).toBe(
    "299 / 300 story stars",
  );
  expect(milestones(restored, campaign[99], 2)).not.toContain(
    "Flawless Campaign",
  );
  restored.stars[100] = 3;
  expect(milestones(restored, campaign[99], 3)).toContain("Flawless Campaign");
  expect(achievementProgress(restored, "Flawless Campaign")).toBe(
    "300 / 300 story stars",
  );

  const newCampaign = newSave();
  newCampaign.stars = { ...restored.stars };
  grantCampaignReward(newCampaign);
  expect(newCampaign.medals).toContain("Legendary Explorer");
  const shards = newCampaign.coins;
  grantCampaignReward(newCampaign);
  expect(newCampaign.coins).toBe(shards);
});

it("distinguishes Daily zero, prior settlement, duplicate and failure without lowering the legacy best", () => {
  const day = 20261204;
  const save = parseSave(
    JSON.stringify({ ...newSave(), coins: 4886, daily: { [day]: 666 } }),
  );
  trackDailyAttempt(save, day, "replay", 9);
  expect(settleDailyAttempt(save, day, "replay", true, 661, 18)).toBe(
    "claimed",
  );
  expect(settleDailyAttempt(save, day, "replay", true, 661, 18)).toBe(
    "duplicate",
  );
  expect(save.daily[day]).toBe(666);
  expect(save.coins).toBe(4886);
  expect(save.dailyStats[day]).toMatchObject({
    attempts: 1,
    completed: 1,
    seconds: 9,
  });
  expect(settleDailyAttempt(save, day + 1, "failed", false, 200, 0)).toBe(
    "failed",
  );
  expect(settleDailyAttempt(save, day + 1, "zero", true, 280, 0)).toBe("zero");
  expect(settleDailyAttempt(save, day + 2, "first", true, 320, 12)).toBe(
    "first",
  );
  expect(save.coins).toBe(4898);
  expect(save.daily[day + 1]).toBe(280);
});
