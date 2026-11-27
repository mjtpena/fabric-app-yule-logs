import type { Segment } from '../model';

export const SCORECARD_CONFIG = {
  pdo: 20,
  baseScore: 600,
  baseOdds: 50,
  maxBins: 5,
  woeSmoothing: 0.5,
  minIvToKeep: 0.02,
  leakageIvThreshold: 0.5,
  irlsMaxIter: 25,
  irlsRidge: 1e-4,
  trainSplitRatio: 0.75,
  psiRebuildThreshold: 0.25,
  healthyMin: 600,
  monitorMin: 560,
  renewalWindowDays: 30,
  todayRenewalWindowDays: 60,
} as const;

export type FeatureKey = 'utilisation' | 'usageTrend' | 'ticketsPer100' | 'overdueInvoices' | 'tenure';

export const FEATURE_KEYS: readonly FeatureKey[] = [
  'utilisation',
  'usageTrend',
  'ticketsPer100',
  'overdueInvoices',
  'tenure',
] as const;

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  utilisation: 'Seat utilisation',
  usageTrend: 'Usage trend',
  ticketsPer100: 'Tickets / 100 seats',
  overdueInvoices: 'Overdue invoices',
  tenure: 'Completed renewals',
};

export const SEGMENT_LABELS: Record<Segment, string> = {
  smb: 'SMB',
  mid: 'Mid-market',
  enterprise: 'Enterprise',
};

export type ScoreBand = 'healthy' | 'monitor' | 'intervene';

export const BAND_LABELS: Record<ScoreBand, string> = {
  healthy: 'Healthy',
  monitor: 'Monitor',
  intervene: 'Intervene',
};
