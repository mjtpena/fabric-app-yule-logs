import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { buildScorecardModel, serializeScorecardModel } from './domain/scorecard';
import type { Account, RenewalOutcome, RenewalResult, Schema, Segment, UsageMonth } from './model';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addMonthsIso(base: Date, deltaMonths: number): string {
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + deltaMonths, 1));
  return d.toISOString().slice(0, 10);
}

function addDaysIso(base: Date, deltaDays: number): string {
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + deltaDays));
  return d.toISOString().slice(0, 10);
}

const PREFIXES = [
  'Alder', 'Birch', 'Cedar', 'Elm', 'Fir', 'Hazel', 'Larch', 'Maple', 'Oak', 'Pine',
  'Rowan', 'Spruce', 'Willow', 'Ash', 'Beech', 'Cypress', 'Hemlock', 'Juniper', 'Linden', 'Poplar',
];
const SUFFIXES = ['Logistics', 'Analytics', 'Systems', 'Bio', 'Freight', 'Grid', 'Works', 'Health', 'Labs', 'Supply'];
const MANAGERS = ['Devon Patel', 'Hannah Brooks', 'Nadia Okafor', 'Liam Gallagher'];

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const rng = mulberry32(9062026);
  const accRepo = store.repo('Account');
  const usageRepo = store.repo('UsageMonth');
  const outcomeRepo = store.repo('RenewalOutcome');
  const scorecardRepo = store.repo('Scorecard');

  const accounts: Account[] = [];
  const usageMonths: UsageMonth[] = [];
  const outcomes: RenewalOutcome[] = [];

  for (let i = 0; i < 60; i++) {
    const seg: Segment = i < 12 ? 'enterprise' : i < 34 ? 'mid' : 'smb';
    const seats =
      seg === 'enterprise'
        ? 180 + Math.floor(rng() * 240)
        : seg === 'mid'
          ? 50 + Math.floor(rng() * 110)
          : 12 + Math.floor(rng() * 35);
    const arr =
      seg === 'enterprise'
        ? Math.round((120 + rng() * 220) * 1000)
        : seg === 'mid'
          ? Math.round((38 + rng() * 72) * 1000)
          : Math.round((10 + rng() * 24) * 1000);
    const plan = seg === 'enterprise' ? 'Enterprise' : seg === 'mid' ? 'Growth' : 'Starter';
    const renewsInDays = i < 10 ? 8 + Math.floor(rng() * 22) : 31 + Math.floor(rng() * 240);
    const managerName = MANAGERS[i % MANAGERS.length];
    const ownerSub = i % 2 === 0 ? 'demo-am' : 'demo-admin';

    const name = `${PREFIXES[i % PREFIXES.length]} ${SUFFIXES[Math.floor(i / 6) % SUFFIXES.length]}${i >= 20 ? ` ${Math.floor(i / 20) + 1}` : ''}`;

    const acc = await accRepo.create({
      name,
      segment: seg,
      plan,
      seats,
      arr,
      renewsOn: addDaysIso(ctx.now, renewsInDays),
      managerName,
      createdBy: ownerSub,
    });
    accounts.push(acc);

    // Planted health profile: 18 at-risk accounts with low utilisation & occasional overdue invoices
    const isAtRisk = i % 3 === 0;
    const baseUtil = isAtRisk ? 0.22 + rng() * 0.25 : 0.68 + rng() * 0.26;
    const trendSlope = isAtRisk ? -0.015 : 0.008;

    for (let m = -23; m <= 0; m++) {
      const monthIso = addMonthsIso(ctx.now, m);
      const progress = (m + 23) / 23;
      const util = Math.max(0.08, Math.min(0.98, baseUtil + trendSlope * (m + 12) + (rng() - 0.5) * 0.08));
      const activeSeats = Math.max(1, Math.round(seats * util));
      const actionsPerSeat = Math.max(4, Math.round((isAtRisk ? 14 : 38) * (0.7 + 0.5 * util) + (rng() - 0.5) * 6));
      const keyActions = Math.max(10, activeSeats * actionsPerSeat);
      const tickets = Math.max(0, Math.round((isAtRisk ? 0.05 : 0.015) * seats + rng() * 2));
      const overdueInvoices =
        isAtRisk && progress > 0.6 && rng() < 0.45 ? (rng() < 0.4 ? 2 : 1) : rng() < 0.04 ? 1 : 0;

      const u = await usageRepo.create({
        accountId: acc.id,
        month: monthIso,
        activeSeats,
        keyActions,
        tickets,
        overdueInvoices,
        createdBy: ownerSub,
      });
      usageMonths.push(u);
    }
  }

  // Generate 90 past RenewalOutcomes (1–2 per account over the last 20 months)
  // Strong planted relationship: low utilisation + overdue invoices raise churn/downgrade probability
  for (let k = 0; k < 90; k++) {
    const acc = accounts[k % 60];
    const monthsAgo = k < 60 ? 14 - Math.floor((k / 60) * 10) : 4 - Math.floor(((k - 60) / 30) * 3);
    const renewedOn = addMonthsIso(ctx.now, -Math.max(1, monthsAgo));

    const recent = usageMonths
      .filter((u) => u.accountId === acc.id && u.month <= renewedOn)
      .slice(-3);
    const avgUtil =
      recent.length > 0
        ? recent.reduce((s, u) => s + u.activeSeats / Math.max(1, acc.seats), 0) / recent.length
        : 0.5;
    const overdue = recent.reduce((s, u) => s + u.overdueInvoices, 0);

    // Logit for bad outcome: strongly driven by low utilisation, then overdue invoices
    const logitBad = -2.6 + (0.55 - avgUtil) * 8.5 + overdue * 0.9;
    const pBad = 1 / (1 + Math.exp(-logitBad));
    const draw = rng();
    const result: RenewalResult =
      draw < pBad ? (rng() < 0.65 ? 'churned' : 'downgraded') : 'renewed';

    const o = await outcomeRepo.create({
      accountId: acc.id,
      renewedOn,
      result,
      createdBy: acc.createdBy,
    });
    outcomes.push(o);
  }

  // Build and publish the initial scorecard
  const model = buildScorecardModel(accounts, usageMonths, outcomes);
  await scorecardRepo.create({
    builtAt: addDaysIso(ctx.now, -7),
    builtBy: 'demo-admin',
    bins: serializeScorecardModel(model),
    factor: model.factor,
    offset: model.offset,
    gini: model.gini,
    ks: model.ks,
    sampleSize: model.sampleSize,
    notes: 'Initial FY26 renewal scorecard (75/25 time split)',
  });
}
