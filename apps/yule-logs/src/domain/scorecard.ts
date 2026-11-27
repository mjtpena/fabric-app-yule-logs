import type { Account, RenewalOutcome, Scorecard, UsageMonth } from '../model';
import { FEATURE_KEYS, SCORECARD_CONFIG, type FeatureKey, type ScoreBand } from './config';

export interface FeatureVector {
  utilisation: number;
  usageTrend: number;
  ticketsPer100: number;
  overdueInvoices: number;
  tenure: number;
}

export interface ScorecardBin {
  label: string;
  min: number | null;
  max: number | null;
  woe: number;
  points: number;
  goodCount: number;
  badCount: number;
}

export interface FeatureScorecard {
  key: FeatureKey;
  iv: number;
  kept: boolean;
  leakageWarning: boolean;
  beta: number;
  avgPoints: number;
  bins: ScorecardBin[];
}

export interface ScorecardModel {
  factor: number;
  offset: number;
  intercept: number;
  features: FeatureScorecard[];
  trainDecileEdges: number[];
  trainDecileShares: number[];
  gini: number;
  ks: number;
  sampleSize: number;
}

export interface AccountScoreLine {
  key: FeatureKey;
  value: number;
  binLabel: string;
  woe: number;
  points: number;
  shortfall: number;
}

export interface ScoredAccount {
  account: Account;
  features: FeatureVector;
  lines: AccountScoreLine[];
  totalScore: number;
  band: ScoreBand;
  reasons: AccountScoreLine[];
  daysToRenewal: number;
  renewingSoon: boolean;
  usageHistory: UsageMonth[];
}

const MS_PER_DAY = 86_400_000;

export function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(fromIso);
  const b = new Date(toIso);
  const aUtc = Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate());
  const bUtc = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  return Math.round((bUtc - aUtc) / MS_PER_DAY);
}

/** Pure IV & WoE helper (supports smoothing = 0 for exact tests). */
export function computeWoeIv(
  goodCounts: number[],
  badCounts: number[],
  smoothing: number = SCORECARD_CONFIG.woeSmoothing,
): { woes: number[]; iv: number } {
  const k = goodCounts.length;
  const gAdj = goodCounts.map((c) => c + smoothing);
  const bAdj = badCounts.map((c) => c + smoothing);
  const totalG = gAdj.reduce((s, v) => s + v, 0) || 1;
  const totalB = bAdj.reduce((s, v) => s + v, 0) || 1;
  const woes: number[] = [];
  let iv = 0;
  for (let i = 0; i < k; i++) {
    const dg = gAdj[i] / totalG;
    const db = bAdj[i] / totalB;
    const woe = dg > 0 && db > 0 ? Math.log(dg / db) : 0;
    woes.push(woe);
    iv += (dg - db) * woe;
  }
  return { woes, iv };
}

/** Extract the 5 features over the 3 usage months prior to asOfIso. */
export function extractFeatures(
  account: Account,
  usageMonths: UsageMonth[],
  outcomes: RenewalOutcome[],
  asOfIso: string,
): FeatureVector {
  const prior = usageMonths
    .filter((u) => u.accountId === account.id && u.month.slice(0, 10) <= asOfIso.slice(0, 10))
    .sort((a, b) => a.month.localeCompare(b.month));
  const last3 = prior.slice(-3);

  const seats = Math.max(1, account.seats);
  const utilisation =
    last3.length > 0
      ? last3.reduce((s, u) => s + u.activeSeats / seats, 0) / last3.length
      : 0.5;

  let usageTrend = 0;
  if (last3.length >= 2) {
    const meanActions = last3.reduce((s, u) => s + u.keyActions, 0) / last3.length;
    if (meanActions > 0) {
      const slope = (last3[last3.length - 1].keyActions - last3[0].keyActions) / (last3.length - 1);
      usageTrend = slope / meanActions;
    }
  }

  const ticketsPer100 =
    last3.length > 0
      ? last3.reduce((s, u) => s + (u.tickets / seats) * 100, 0) / last3.length
      : 0;

  const overdueInvoices = last3.reduce((s, u) => s + u.overdueInvoices, 0);

  const tenure = outcomes.filter(
    (o) =>
      o.accountId === account.id &&
      o.result === 'renewed' &&
      o.renewedOn.slice(0, 10) < asOfIso.slice(0, 10),
  ).length;

  return { utilisation, usageTrend, ticketsPer100, overdueInvoices, tenure };
}

function buildNumericEdges(values: number[], maxBins: number): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) return [];
  const edges: number[] = [];
  for (let i = 1; i < maxBins; i++) {
    const idx = Math.floor((i * sorted.length) / maxBins);
    const v = sorted[Math.min(sorted.length - 1, idx)];
    if (edges.length === 0 || v > edges[edges.length - 1]) {
      edges.push(v);
    }
  }
  return edges;
}

function assignBinIndex(value: number, edges: number[]): number {
  for (let i = 0; i < edges.length; i++) {
    if (value <= edges[i]) return i;
  }
  return edges.length;
}

function formatNum(v: number): string {
  if (Math.abs(v) < 10 && !Number.isInteger(v)) return v.toFixed(2);
  return String(Math.round(v * 10) / 10);
}

/** Solve linear system A * x = b via Gaussian elimination with partial pivoting. */
function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row][col]) > Math.abs(M[pivot][col])) pivot = row;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const diag = M[col][col] || 1e-12;
    for (let j = col; j <= n; j++) M[col][j] /= diag;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = M[row][col];
      for (let j = col; j <= n; j++) M[row][j] -= factor * M[col][j];
    }
  }
  return M.map((row) => row[n]);
}

/** Rule 3: Logistic regression by IRLS (<= 25 iterations, ridge 1e-4). */
export function fitLogisticIRLS(
  X: number[][],
  y: number[],
  maxIter: number = SCORECARD_CONFIG.irlsMaxIter,
  ridge: number = SCORECARD_CONFIG.irlsRidge,
): number[] {
  const n = X.length;
  const p = X[0]?.length ?? 1;
  let beta = new Array(p).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    const H: number[][] = Array.from({ length: p }, () => new Array(p).fill(0));
    const g = new Array(p).fill(0);

    for (let i = 0; i < n; i++) {
      let eta = 0;
      for (let j = 0; j < p; j++) eta += X[i][j] * beta[j];
      const prob = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, eta))));
      const w = Math.max(1e-6, prob * (1 - prob));
      const err = y[i] - prob;
      for (let j = 0; j < p; j++) {
        g[j] += X[i][j] * err;
        for (let k = j; k < p; k++) {
          H[j][k] += w * X[i][j] * X[i][k];
        }
      }
    }
    for (let j = 0; j < p; j++) {
      for (let k = 0; k < j; k++) H[j][k] = H[k][j];
      H[j][j] += ridge;
      g[j] -= ridge * beta[j];
    }

    const step = solveLinear(H, g);
    let maxStep = 0;
    for (let j = 0; j < p; j++) {
      beta[j] += step[j];
      if (Math.abs(step[j]) > maxStep) maxStep = Math.abs(step[j]);
    }
    if (maxStep < 1e-6) break;
  }
  return beta;
}

/** Compute ROC AUC, Gini = 2*AUC - 1, and KS statistic from (score, isBad) pairs. */
export function computeGiniKs(pairs: Array<{ score: number; bad: boolean }>): {
  auc: number;
  gini: number;
  ks: number;
} {
  const goods = pairs.filter((p) => !p.bad);
  const bads = pairs.filter((p) => p.bad);
  if (goods.length === 0 || bads.length === 0) return { auc: 0.5, gini: 0, ks: 0 };

  // Higher score = higher probability of good (renewal)
  let concordant = 0;
  let ties = 0;
  for (const g of goods) {
    for (const b of bads) {
      if (g.score > b.score) concordant++;
      else if (g.score === b.score) ties++;
    }
  }
  const auc = (concordant + 0.5 * ties) / (goods.length * bads.length);
  const gini = 2 * auc - 1;

  const sorted = [...pairs].sort((a, b) => a.score - b.score);
  let cumG = 0;
  let cumB = 0;
  let ks = 0;
  for (const p of sorted) {
    if (p.bad) cumB++;
    else cumG++;
    const diff = Math.abs(cumB / bads.length - cumG / goods.length);
    if (diff > ks) ks = diff;
  }
  return { auc, gini, ks };
}

/** Rule 4: Population Stability Index (PSI) across training score deciles. */
export function computePsi(
  trainDecileEdges: number[],
  trainDecileShares: number[],
  currentScores: number[],
): number {
  const k = trainDecileShares.length;
  if (k === 0 || currentScores.length === 0) return 0;
  const counts = new Array(k).fill(0);
  for (const s of currentScores) {
    const idx = Math.min(k - 1, assignBinIndex(s, trainDecileEdges));
    counts[idx]++;
  }
  const eps = 1e-4;
  let psi = 0;
  for (let i = 0; i < k; i++) {
    const expected = Math.max(eps, trainDecileShares[i]);
    const actual = Math.max(eps, counts[i] / currentScores.length);
    psi += (actual - expected) * Math.log(actual / expected);
  }
  return psi;
}

export function scoreBand(score: number): ScoreBand {
  if (score >= SCORECARD_CONFIG.healthyMin) return 'healthy';
  if (score >= SCORECARD_CONFIG.monitorMin) return 'monitor';
  return 'intervene';
}

/** Build a complete scorecard from historical RenewalOutcomes using a 75/25 time split. */
export function buildScorecardModel(
  accounts: Account[],
  usageMonths: UsageMonth[],
  outcomes: RenewalOutcome[],
): ScorecardModel {
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const sortedOutcomes = [...outcomes]
    .filter((o) => accountMap.has(o.accountId))
    .sort((a, b) => a.renewedOn.localeCompare(b.renewedOn));

  const samples = sortedOutcomes.map((o) => {
    const acc = accountMap.get(o.accountId)!;
    const features = extractFeatures(acc, usageMonths, outcomes, o.renewedOn);
    const bad = o.result === 'churned' || o.result === 'downgraded';
    return { features, bad };
  });

  const splitIdx = Math.max(1, Math.floor(samples.length * SCORECARD_CONFIG.trainSplitRatio));
  const train = samples.slice(0, splitIdx);
  const val = samples.slice(splitIdx);

  const featureCards: FeatureScorecard[] = [];

  for (const key of FEATURE_KEYS) {
    let edges: number[];
    let labels: string[];
    if (key === 'overdueInvoices') {
      edges = [0, 1];
      labels = ['0', '1', '2+'];
    } else {
      edges = buildNumericEdges(
        train.map((s) => s.features[key]),
        SCORECARD_CONFIG.maxBins,
      );
      labels = [];
      for (let i = 0; i <= edges.length; i++) {
        if (edges.length === 0) labels.push('All');
        else if (i === 0) labels.push(`≤ ${formatNum(edges[0])}`);
        else if (i === edges.length) labels.push(`> ${formatNum(edges[i - 1])}`);
        else labels.push(`${formatNum(edges[i - 1])}–${formatNum(edges[i])}`);
      }
    }

    const binCount = edges.length + 1;
    const goodCounts = new Array(binCount).fill(0);
    const badCounts = new Array(binCount).fill(0);
    for (const s of train) {
      const idx = assignBinIndex(s.features[key], edges);
      if (s.bad) badCounts[idx]++;
      else goodCounts[idx]++;
    }

    const { woes, iv } = computeWoeIv(goodCounts, badCounts, SCORECARD_CONFIG.woeSmoothing);
    const bins: ScorecardBin[] = [];
    for (let i = 0; i < binCount; i++) {
      bins.push({
        label: labels[i],
        min: i === 0 ? null : edges[i - 1],
        max: i === edges.length ? null : edges[i],
        woe: woes[i],
        points: 0,
        goodCount: goodCounts[i],
        badCount: badCounts[i],
      });
    }

    featureCards.push({
      key,
      iv,
      kept: iv >= SCORECARD_CONFIG.minIvToKeep,
      leakageWarning: iv > SCORECARD_CONFIG.leakageIvThreshold,
      beta: 0,
      avgPoints: 0,
      bins,
    });
  }

  let activeFeatures = featureCards.filter((f) => f.kept);
  if (activeFeatures.length === 0) {
    featureCards[0].kept = true;
    activeFeatures = [featureCards[0]];
  }

  const lookupBin = (fc: FeatureScorecard, valNum: number): ScorecardBin => {
    for (const b of fc.bins) {
      const okMin = b.min === null || valNum > b.min;
      const okMax = b.max === null || valNum <= b.max;
      if (okMin && okMax) return b;
    }
    return fc.bins[fc.bins.length - 1];
  };

  // Fit logistic regression of bad on WoE-coded active features
  const X = train.map((s) => [1, ...activeFeatures.map((fc) => lookupBin(fc, s.features[fc.key]).woe)]);
  const y = train.map((s) => (s.bad ? 1 : 0));
  const beta = fitLogisticIRLS(X, y);
  const intercept = beta[0];

  const factor = SCORECARD_CONFIG.pdo / Math.LN2;
  const offset = SCORECARD_CONFIG.baseScore - factor * Math.log(SCORECARD_CONFIG.baseOdds);
  const nFeat = activeFeatures.length;

  activeFeatures.forEach((fc, idx) => {
    fc.beta = beta[idx + 1];
    let sumPts = 0;
    let sumN = 0;
    for (const b of fc.bins) {
      b.points = -(fc.beta * b.woe + intercept / nFeat) * factor + offset / nFeat;
      const nBin = b.goodCount + b.badCount;
      sumPts += b.points * nBin;
      sumN += nBin;
    }
    fc.avgPoints = sumN > 0 ? sumPts / sumN : 0;
  });

  const scoreVector = (fv: FeatureVector): number =>
    activeFeatures.reduce((s, fc) => s + lookupBin(fc, fv[fc.key]).points, 0);

  const trainScores = train.map((s) => scoreVector(s.features));
  const trainDecileEdges = buildNumericEdges(trainScores, 10);
  const decileCount = trainDecileEdges.length + 1;
  const decileCounts = new Array(decileCount).fill(0);
  for (const sc of trainScores) {
    decileCounts[assignBinIndex(sc, trainDecileEdges)]++;
  }
  const trainDecileShares = decileCounts.map((c) => c / Math.max(1, trainScores.length));

  const valSet = val.length >= 4 ? val : train;
  const { gini, ks } = computeGiniKs(
    valSet.map((s) => ({ score: scoreVector(s.features), bad: s.bad })),
  );

  return {
    factor,
    offset,
    intercept,
    features: featureCards,
    trainDecileEdges,
    trainDecileShares,
    gini,
    ks,
    sampleSize: samples.length,
  };
}

/** Compact JSON serialization that fits inside Scorecard.bins (max 3000 chars). */
export function serializeScorecardModel(model: ScorecardModel): string {
  const compact = {
    i: Number(model.intercept.toFixed(4)),
    e: model.trainDecileEdges.map((v) => Math.round(v * 10) / 10),
    s: model.trainDecileShares.map((v) => Math.round(v * 1000) / 1000),
    f: model.features.map((fc) => ({
      k: fc.key,
      iv: Math.round(fc.iv * 1000) / 1000,
      kp: fc.kept ? 1 : 0,
      lw: fc.leakageWarning ? 1 : 0,
      b: Math.round(fc.beta * 1000) / 1000,
      ap: Math.round(fc.avgPoints * 100) / 100,
      bn: fc.bins.map((bin) => ({
        l: bin.label,
        mn: bin.min === null ? null : Math.round(bin.min * 1000) / 1000,
        mx: bin.max === null ? null : Math.round(bin.max * 1000) / 1000,
        w: Math.round(bin.woe * 1000) / 1000,
        p: Math.round(bin.points * 100) / 100,
        g: bin.goodCount,
        d: bin.badCount,
      })),
    })),
  };
  return JSON.stringify(compact);
}

export function deserializeScorecardModel(sc: Scorecard): ScorecardModel {
  const raw = JSON.parse(sc.bins) as {
    i: number;
    e: number[];
    s: number[];
    f: Array<{
      k: FeatureKey;
      iv: number;
      kp: number;
      lw: number;
      b: number;
      ap: number;
      bn: Array<{ l: string; mn: number | null; mx: number | null; w: number; p: number; g: number; d: number }>;
    }>;
  };
  return {
    factor: sc.factor,
    offset: sc.offset,
    intercept: raw.i,
    trainDecileEdges: raw.e,
    trainDecileShares: raw.s,
    gini: sc.gini,
    ks: sc.ks,
    sampleSize: sc.sampleSize,
    features: raw.f.map((fc) => ({
      key: fc.k,
      iv: fc.iv,
      kept: fc.kp === 1,
      leakageWarning: fc.lw === 1,
      beta: fc.b,
      avgPoints: fc.ap,
      bins: fc.bn.map((b) => ({
        label: b.l,
        min: b.mn,
        max: b.mx,
        woe: b.w,
        points: b.p,
        goodCount: b.g,
        badCount: b.d,
      })),
    })),
  };
}

/** Score one account against a ScorecardModel. Total equals sum of bin points exactly. */
export function scoreAccount(
  account: Account,
  usageMonths: UsageMonth[],
  outcomes: RenewalOutcome[],
  model: ScorecardModel,
  asOfIso: string,
  overrideFeatures?: Partial<FeatureVector>,
): ScoredAccount {
  const baseFeatures = extractFeatures(account, usageMonths, outcomes, asOfIso);
  const features: FeatureVector = { ...baseFeatures, ...overrideFeatures };
  const active = model.features.filter((f) => f.kept);

  const lines: AccountScoreLine[] = active.map((fc) => {
    const val = features[fc.key];
    let matched = fc.bins[fc.bins.length - 1];
    for (const b of fc.bins) {
      const okMin = b.min === null || val > b.min;
      const okMax = b.max === null || val <= b.max;
      if (okMin && okMax) {
        matched = b;
        break;
      }
    }
    return {
      key: fc.key,
      value: val,
      binLabel: matched.label,
      woe: matched.woe,
      points: matched.points,
      shortfall: fc.avgPoints - matched.points,
    };
  });

  const totalScore = lines.reduce((s, l) => s + l.points, 0);
  const reasons = [...lines]
    .filter((l) => l.shortfall > 0)
    .sort((a, b) => b.shortfall - a.shortfall)
    .slice(0, 2);

  const daysToRenewal = daysBetween(asOfIso, account.renewsOn);
  const usageHistory = usageMonths
    .filter((u) => u.accountId === account.id)
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-24);

  return {
    account,
    features,
    lines,
    totalScore,
    band: scoreBand(totalScore),
    reasons,
    daysToRenewal,
    renewingSoon: daysToRenewal >= 0 && daysToRenewal <= SCORECARD_CONFIG.renewalWindowDays,
    usageHistory,
  };
}
