import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type Segment = 'smb' | 'mid' | 'enterprise';
export type RenewalResult = 'renewed' | 'churned' | 'downgraded';

export const SEGMENTS: readonly Segment[] = ['smb', 'mid', 'enterprise'] as const;
export const RENEWAL_RESULTS: readonly RenewalResult[] = ['renewed', 'churned', 'downgraded'] as const;

export const limits = {
  accountName: { min: 3, max: 100 },
  plan: { min: 1, max: 40 },
  managerName: { min: 1, max: 100 },
  scorecardBins: { min: 2, max: 3000 },
  scorecardNotes: { max: 300 },
} as const;

export interface Account {
  id: string;
  name: string;
  segment: Segment;
  plan: string;
  seats: number;
  arr: number;
  renewsOn: string;
  managerName: string;
  createdBy: string;
}

export interface UsageMonth {
  id: string;
  accountId: string;
  month: string;
  activeSeats: number;
  keyActions: number;
  tickets: number;
  overdueInvoices: number;
  createdBy: string;
}

export interface RenewalOutcome {
  id: string;
  accountId: string;
  renewedOn: string;
  result: RenewalResult;
  createdBy: string;
}

export interface Scorecard {
  id: string;
  builtAt: string;
  builtBy: string;
  bins: string;
  factor: number;
  offset: number;
  gini: number;
  ks: number;
  sampleSize: number;
  notes: string | null;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Account: Account;
  UsageMonth: UsageMonth;
  RenewalOutcome: RenewalOutcome;
  Scorecard: Scorecard;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Account: {
    name: 'Account',
    fields: {
      id: 'uuid',
      name: 'text',
      segment: 'text',
      plan: 'text',
      seats: 'int',
      arr: 'decimal',
      renewsOn: 'date',
      managerName: 'text',
      createdBy: 'text',
    },
  },
  UsageMonth: {
    name: 'UsageMonth',
    fields: {
      id: 'uuid',
      accountId: 'uuid',
      month: 'date',
      activeSeats: 'int',
      keyActions: 'int',
      tickets: 'int',
      overdueInvoices: 'int',
      createdBy: 'text',
    },
  },
  RenewalOutcome: {
    name: 'RenewalOutcome',
    fields: {
      id: 'uuid',
      accountId: 'uuid',
      renewedOn: 'date',
      result: 'text',
      createdBy: 'text',
    },
  },
  Scorecard: {
    name: 'Scorecard',
    fields: {
      id: 'uuid',
      builtAt: 'date',
      builtBy: 'text',
      bins: 'text',
      factor: 'decimal',
      offset: 'decimal',
      gini: 'decimal',
      ks: 'decimal',
      sampleSize: 'int',
      notes: 'text',
    },
  },
};
