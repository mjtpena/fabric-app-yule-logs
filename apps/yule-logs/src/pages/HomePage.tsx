import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
  FloatingPanel,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  type LensOption,
  type StageView,
  type TodayItem,
} from '@x10/shared/ui';

import { BAND_LABELS, FEATURE_LABELS, SCORECARD_CONFIG, SEGMENT_LABELS } from '../domain/config';
import {
  computePsi,
  daysBetween,
  deserializeScorecardModel,
  scoreAccount,
} from '../domain/scorecard';
import { loadWoodshed } from '../domain/store';
import type { Schema } from '../model';
import { LogPileStage, type LogLens } from '../stage/LogPileStage';

const LENSES: LensOption<LogLens>[] = [
  { value: 'score', label: 'Score', swatch: '#cfa165' },
  { value: 'arrRisk', label: 'ARR at risk', swatch: '#a8593e' },
  { value: 'renewal', label: 'Days to renewal', swatch: '#b57b42' },
  { value: 'utilisation', label: 'Utilisation', swatch: '#8f5d2d' },
  { value: 'segment', label: 'Segment', swatch: '#63482e' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<StageView>('stage');
  const [lens, setLens] = useState<LogLens>('score');
  const [viewAs, setViewAs] = useState<'head' | 'am'>(me.isAdmin ? 'head' : 'am');
  const [focusedId, setFocusedId] = useState<string | null>(null);

  const load = useCallback(() => loadWoodshed(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);
  usePolling(reload, 5000);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const computed = useMemo(() => {
    if (!data || !data.latestScorecard) return null;
    const model = deserializeScorecardModel(data.latestScorecard);
    const scored = data.accounts.map((acc) =>
      scoreAccount(acc, data.usageMonths, data.outcomes, model, todayIso),
    );
    const psi = computePsi(
      model.trainDecileEdges,
      model.trainDecileShares,
      scored.map((s) => s.totalScore),
    );
    const intervene = scored.filter((s) => s.band === 'intervene');
    const interveneArr = intervene.reduce((sum, s) => sum + s.account.arr, 0);
    const scorecardAgeDays = Math.max(0, daysBetween(data.latestScorecard.builtAt, todayIso));
    return { model, scored, psi, intervene, interveneArr, scorecardAgeDays };
  }, [data, todayIso]);

  const focused = useMemo(
    () => computed?.scored.find((s) => s.account.id === focusedId) ?? null,
    [computed, focusedId],
  );

  const todayItems = useMemo<TodayItem[]>(() => {
    if (!computed) return [];
    const items: TodayItem[] = [];
    const urgent = computed.intervene
      .filter((s) => s.daysToRenewal <= SCORECARD_CONFIG.todayRenewalWindowDays)
      .sort((a, b) => a.daysToRenewal - b.daysToRenewal)
      .slice(0, 3);

    for (const s of urgent) {
      items.push({
        id: s.account.id,
        title: `${s.account.name} (${s.daysToRenewal}d to renewal)`,
        meta: s.reasons.map((r) => FEATURE_LABELS[r.key]).join(' · ') || 'Intervene band',
        severity: 'bad',
        value: String(Math.round(s.totalScore)),
      });
    }

    items.push({
      id: '__arr__',
      title: `ARR in intervene band (${computed.intervene.length} accounts)`,
      meta: 'Focus ARR at risk lens',
      severity: computed.intervene.length > 0 ? 'warn' : 'ok',
      value: `$${Math.round(computed.interveneArr / 1000)}k`,
    });

    items.push({
      id: '__psi__',
      title: `Scorecard PSI ${computed.psi.toFixed(2)} (${computed.scorecardAgeDays}d old)`,
      meta: computed.psi >= SCORECARD_CONFIG.psiRebuildThreshold ? 'Rebuild recommended' : 'Stable vs training',
      severity: computed.psi >= SCORECARD_CONFIG.psiRebuildThreshold ? 'bad' : 'info',
      value: computed.psi >= SCORECARD_CONFIG.psiRebuildThreshold ? 'Rebuild' : 'OK',
    });

    return items.slice(0, 5);
  }, [computed]);

  const handleTodaySelect = (item: TodayItem) => {
    if (item.id === '__arr__') {
      setLens('arrRisk');
      return;
    }
    if (item.id === '__psi__') {
      setLens('score');
      return;
    }
    setFocusedId(item.id);
  };

  const legendItems = [
    { label: 'Healthy (≥ 600)', color: '#e0b77e' },
    { label: 'Monitor (560–599)', color: '#cc9254' },
    { label: 'Intervene (< 560)', color: '#a8593e' },
    { label: 'Chalk = ≤ 30d renewal', color: '#f8fafc', shape: 'line' as const },
  ];

  const managerFilter = viewAs === 'am' ? 'Devon Patel' : null;

  return (
    <AppShell immersive>
      <DataState state={{ data: computed ?? undefined, loading: loading && !data, error, reload }}>
        {(c) => (
          <StagePage
            label="Subscription renewal log pile"
            view={view}
            title="The Log Pile"
            meta={`${c.scored.length} accounts · ${c.intervene.length} intervene · Gini ${c.model.gini.toFixed(2)}`}
            breadcrumb={
              focused
                ? [
                    { label: 'Woodshed', onClick: () => setFocusedId(null) },
                    { label: SEGMENT_LABELS[focused.account.segment] },
                    { label: focused.account.name },
                  ]
                : [{ label: 'Woodshed' }]
            }
            topRight={
              <ViewToggle value={view} onChange={setView} stageLabel="Pile" glass={view === 'stage'} />
            }
            lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
            legend={<Legend title="Timber key" items={legendItems} collapsible />}
            bottomRight={
              <ViewAsSwitch
                options={[
                  { value: 'head', label: 'Head of success' },
                  { value: 'am', label: 'Account manager' },
                ]}
                value={viewAs}
                onChange={setViewAs}
              />
            }
            side={
              <TodayPanel
                bare
                items={todayItems}
                activeId={focusedId ?? undefined}
                onSelect={handleTodaySelect}
              />
            }
            sideCount={todayItems.length}
            stage={
              <div className="relative h-full w-full">
                <LogPileStage
                  scored={c.scored}
                  lens={lens}
                  focusedId={focusedId}
                  onSelect={(id) => setFocusedId((prev) => (prev === id ? null : id))}
                  managerFilter={managerFilter}
                />
                {focused && (
                  <div className="absolute bottom-16 left-4 z-20 w-80 max-w-[calc(100vw-2rem)]">
                    <FloatingPanel data-testid="log-detail">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-xs text-muted">
                            {SEGMENT_LABELS[focused.account.segment]} · ${(focused.account.arr / 1000).toFixed(0)}k ARR
                          </div>
                          <div className="text-sm font-semibold text-fg">{focused.account.name}</div>
                        </div>
                        <Badge
                          tone={focused.band === 'healthy' ? 'ok' : focused.band === 'monitor' ? 'warn' : 'bad'}
                        >
                          {Math.round(focused.totalScore)} · {BAND_LABELS[focused.band]}
                        </Badge>
                      </div>
                      <div className="mt-2 space-y-1 border-t border-border pt-2 text-xs">
                        {focused.lines.map((l) => (
                          <div key={l.key} className="flex justify-between">
                            <span className="text-muted">
                              {FEATURE_LABELS[l.key]} ({l.binLabel})
                            </span>
                            <span className="font-mono font-medium">{l.points.toFixed(1)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <Link
                          to={`/rings?account=${focused.account.id}`}
                          className="text-xs font-medium text-accent-11 underline-offset-2 hover:underline"
                        >
                          Inspect rings &amp; what-if →
                        </Link>
                        <Button size="sm" variant="ghost" onClick={() => setFocusedId(null)}>
                          Close
                        </Button>
                      </div>
                    </FloatingPanel>
                  </div>
                )}
              </div>
            }
            list={
              <div className="mx-auto max-w-6xl px-4 py-6">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Account</Th>
                        <Th>Segment</Th>
                        <Th numeric>ARR</Th>
                        <Th numeric>Renews</Th>
                        <Th numeric>Score</Th>
                        <Th>Band</Th>
                        <Th>Reason codes</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {[...c.scored]
                        .sort((a, b) => a.totalScore - b.totalScore)
                        .map((s) => (
                          <Tr key={s.account.id}>
                            <Td className="font-medium text-fg">{s.account.name}</Td>
                            <Td>{SEGMENT_LABELS[s.account.segment]}</Td>
                            <Td numeric>${Math.round(s.account.arr).toLocaleString()}</Td>
                            <Td numeric>{s.daysToRenewal}d</Td>
                            <Td numeric className="font-mono font-semibold">
                              {Math.round(s.totalScore)}
                            </Td>
                            <Td>
                              <Badge tone={s.band === 'healthy' ? 'ok' : s.band === 'monitor' ? 'warn' : 'bad'}>
                                {BAND_LABELS[s.band]}
                              </Badge>
                            </Td>
                            <Td className="text-xs text-muted">
                              {s.reasons.map((r) => FEATURE_LABELS[r.key]).join(', ') || '—'}
                            </Td>
                          </Tr>
                        ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </div>
            }
          />
        )}
      </DataState>
    </AppShell>
  );
}
