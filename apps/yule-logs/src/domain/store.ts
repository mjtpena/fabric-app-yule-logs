import type { DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import {
  limits,
  SEGMENTS,
  type Account,
  type RenewalOutcome,
  type Schema,
  type Scorecard,
  type Segment,
  type UsageMonth,
} from '../model';
import { buildScorecardModel, serializeScorecardModel } from './scorecard';

export class RuleError extends Error {
  readonly category = 'validation';
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

export class PermissionError extends Error {
  readonly category = 'permission';
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

export interface WoodshedData {
  accounts: Account[];
  usageMonths: UsageMonth[];
  outcomes: RenewalOutcome[];
  scorecards: Scorecard[];
  latestScorecard: Scorecard | null;
}

export async function loadWoodshed(store: DataStore<Schema>): Promise<WoodshedData> {
  const [accounts, usageMonths, outcomes, scorecards] = await Promise.all([
    store.repo('Account').list(),
    store.repo('UsageMonth').list(),
    store.repo('RenewalOutcome').list(),
    store.repo('Scorecard').list(),
  ]);
  const sortedAccounts = [...accounts].sort((a, b) => b.arr - a.arr);
  const sortedScorecards = [...scorecards].sort((a, b) => b.builtAt.localeCompare(a.builtAt));
  return {
    accounts: sortedAccounts,
    usageMonths,
    outcomes,
    scorecards: sortedScorecards,
    latestScorecard: sortedScorecards[0] ?? null,
  };
}

export async function createAccount(
  store: DataStore<Schema>,
  user: Person,
  input: {
    name: string;
    segment: Segment;
    plan: string;
    seats: number;
    arr: number;
    renewsOn: string;
    managerName: string;
  },
): Promise<Account> {
  const name = input.name.trim();
  const plan = input.plan.trim();
  const managerName = input.managerName.trim();
  if (name.length < limits.accountName.min || name.length > limits.accountName.max) {
    throw new RuleError(`Account name must be ${limits.accountName.min}–${limits.accountName.max} characters.`);
  }
  if (!SEGMENTS.includes(input.segment)) throw new RuleError('Invalid segment.');
  if (!plan || plan.length > limits.plan.max) throw new RuleError('Plan is required.');
  if (!Number.isInteger(input.seats) || input.seats < 1) throw new RuleError('Seats must be at least 1.');
  if (!Number.isFinite(input.arr) || input.arr <= 0) throw new RuleError('ARR must be positive.');
  if (!input.renewsOn) throw new RuleError('Renewal date is required.');
  if (!managerName) throw new RuleError('Manager name is required.');

  return store.repo('Account').create({
    name,
    segment: input.segment,
    plan,
    seats: input.seats,
    arr: input.arr,
    renewsOn: input.renewsOn,
    managerName,
    createdBy: user.sub,
  });
}

export async function upsertUsageMonth(
  store: DataStore<Schema>,
  user: Person,
  input: {
    accountId: string;
    month: string;
    activeSeats: number;
    keyActions: number;
    tickets: number;
    overdueInvoices: number;
  },
): Promise<UsageMonth> {
  const monthKey = input.month.slice(0, 7);
  const existing = (await store.repo('UsageMonth').list()).find(
    (u) => u.accountId === input.accountId && u.month.slice(0, 7) === monthKey,
  );
  if (existing) {
    return store.repo('UsageMonth').update(existing.id, {
      activeSeats: input.activeSeats,
      keyActions: input.keyActions,
      tickets: input.tickets,
      overdueInvoices: input.overdueInvoices,
    });
  }
  return store.repo('UsageMonth').create({
    accountId: input.accountId,
    month: `${monthKey}-01`,
    activeSeats: input.activeSeats,
    keyActions: input.keyActions,
    tickets: input.tickets,
    overdueInvoices: input.overdueInvoices,
    createdBy: user.sub,
  });
}

export async function importUsageCsv(
  store: DataStore<Schema>,
  user: Person,
  accounts: Account[],
  csvText: string,
): Promise<{ imported: number; errors: string[] }> {
  const byName = new Map(accounts.map((a) => [a.name.toLowerCase(), a]));
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new RuleError('CSV is empty.');
  const startIdx = lines[0].toLowerCase().startsWith('account,') ? 1 : 0;
  let imported = 0;
  const errors: string[] = [];

  for (let i = startIdx; i < lines.length; i++) {
    const parts = lines[i].split(',').map((p) => p.trim());
    if (parts.length < 6) {
      errors.push(`Line ${i + 1}: expected account,month,activeSeats,keyActions,tickets,overdueInvoices`);
      continue;
    }
    const [accName, month, activeRaw, actionsRaw, ticketsRaw, overdueRaw] = parts;
    const acc = byName.get(accName.toLowerCase());
    if (!acc) {
      errors.push(`Line ${i + 1}: unknown account "${accName}"`);
      continue;
    }
    await upsertUsageMonth(store, user, {
      accountId: acc.id,
      month,
      activeSeats: Number.parseInt(activeRaw, 10) || 0,
      keyActions: Number.parseInt(actionsRaw, 10) || 0,
      tickets: Number.parseInt(ticketsRaw, 10) || 0,
      overdueInvoices: Number.parseInt(overdueRaw, 10) || 0,
    });
    imported++;
  }
  return { imported, errors };
}

/** Publish a new immutable scorecard row (admin-only). Never updates an existing scorecard. */
export async function publishScorecard(
  store: DataStore<Schema>,
  user: Person,
  data: WoodshedData,
  notes: string,
): Promise<Scorecard> {
  if (!user.isAdmin) {
    throw new PermissionError('Only the Head of Success can publish a scorecard.');
  }
  const trimmedNotes = notes.trim();
  if (trimmedNotes.length > limits.scorecardNotes.max) {
    throw new RuleError(`Notes must be at most ${limits.scorecardNotes.max} characters.`);
  }
  const model = buildScorecardModel(data.accounts, data.usageMonths, data.outcomes);
  const binsJson = serializeScorecardModel(model);
  if (binsJson.length > limits.scorecardBins.max) {
    throw new RuleError('Serialized scorecard exceeds 3000 characters.');
  }
  return store.repo('Scorecard').create({
    builtAt: new Date().toISOString(),
    builtBy: user.sub,
    bins: binsJson,
    factor: model.factor,
    offset: model.offset,
    gini: model.gini,
    ks: model.ks,
    sampleSize: model.sampleSize,
    notes: trimmedNotes || null,
  });
}
