import { describe, expect, it } from 'vitest';

import { createMemoryStore } from '@x10/shared/data';
import { defs, type Schema } from '../model';
import { seed } from '../seed';
import { SCORECARD_CONFIG } from './config';
import {
  buildScorecardModel,
  computePsi,
  computeWoeIv,
  deserializeScorecardModel,
  scoreAccount,
} from './scorecard';
import { loadWoodshed, publishScorecard } from './store';

describe('Yule Log scorecard rules', () => {
  it('AC1: IV for good [60, 40] and bad [10, 40] with no smoothing is 0.717', () => {
    const { iv } = computeWoeIv([60, 40], [10, 40], 0);
    expect(iv).toBeCloseTo(0.717, 3);
  });

  it('AC2 & AC3: seeded scorecard has Gini > 0.5, utilisation highest IV, exact bin sum, and +20 pts doubles odds', async () => {
    const store = createMemoryStore<Schema>(defs);
    const now = new Date('2026-11-26T00:00:00Z');
    await seed(store, { now, personas: [], people: [] });
    const data = await loadWoodshed(store);

    expect(data.accounts.length).toBe(60);
    expect(data.outcomes.length).toBe(90);
    expect(data.latestScorecard).not.toBeNull();

    const model = buildScorecardModel(data.accounts, data.usageMonths, data.outcomes);
    expect(model.gini).toBeGreaterThan(0.5);

    const sortedByIv = [...model.features].sort((a, b) => b.iv - a.iv);
    expect(sortedByIv[0].key).toBe('utilisation');

    // Every account's total equals the sum of its bin points exactly
    const todayIso = now.toISOString().slice(0, 10);
    const persistedModel = deserializeScorecardModel(data.latestScorecard!);
    for (const acc of data.accounts) {
      const scored = scoreAccount(acc, data.usageMonths, data.outcomes, persistedModel, todayIso);
      const sum = scored.lines.reduce((s, l) => s + l.points, 0);
      expect(scored.totalScore).toBeCloseTo(sum, 10);
    }

    // +20 points doubles implied renewal odds: exp((S+20 - offset)/factor) / exp((S - offset)/factor) === 2
    const odds600 = Math.exp((600 - model.offset) / model.factor);
    const odds620 = Math.exp((620 - model.offset) / model.factor);
    expect(odds620 / odds600).toBeCloseTo(2, 6);
  });

  it('AC4: PSI >= 0.25 against current accounts triggers rebuild status', () => {
    const edges = [520, 550, 580, 610, 640];
    const trainShares = [0.15, 0.15, 0.2, 0.2, 0.15, 0.15];
    const shiftedScores = new Array(50).fill(500); // all shifted to lowest bucket
    const psi = computePsi(edges, trainShares, shiftedScores);
    expect(psi).toBeGreaterThanOrEqual(SCORECARD_CONFIG.psiRebuildThreshold);
  });

  it('AC5: publishing a new scorecard creates a new row without editing the previous one', async () => {
    const store = createMemoryStore<Schema>(defs);
    const now = new Date('2026-11-26T00:00:00Z');
    await seed(store, { now, personas: [], people: [] });
    const data = await loadWoodshed(store);
    const firstId = data.latestScorecard!.id;
    const firstCount = data.scorecards.length;

    const admin = { id: 'p-1', sub: 'demo-admin', displayName: 'Hannah Brooks', email: 'hannah@example.com', isAdmin: true, createdAt: now.toISOString() };
    const created = await publishScorecard(store, admin, data, 'Q4 rebuild');
    expect(created.id).not.toBe(firstId);

    const after = await loadWoodshed(store);
    expect(after.scorecards.length).toBe(firstCount + 1);
    expect(after.scorecards.some((s) => s.id === firstId)).toBe(true);
  });
});
