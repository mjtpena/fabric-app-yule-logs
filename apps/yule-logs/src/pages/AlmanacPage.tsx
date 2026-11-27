import { useCallback, useMemo } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  DataState,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { FEATURE_LABELS, SCORECARD_CONFIG } from '../domain/config';
import { computePsi, deserializeScorecardModel, scoreAccount } from '../domain/scorecard';
import { loadWoodshed } from '../domain/store';
import type { Schema } from '../model';

export function AlmanacPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadWoodshed(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const stats = useMemo(() => {
    if (!data || !data.latestScorecard) return null;
    const model = deserializeScorecardModel(data.latestScorecard);
    const currentScores = data.accounts.map(
      (a) => scoreAccount(a, data.usageMonths, data.outcomes, model, todayIso).totalScore,
    );
    const psi = computePsi(model.trainDecileEdges, model.trainDecileShares, currentScores);
    return { model, psi, rebuild: psi >= SCORECARD_CONFIG.psiRebuildThreshold };
  }, [data, todayIso]);

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        <PageHeader title="Almanac" />

        <DataState state={{ data: stats ?? undefined, loading: loading && !data, error, reload }}>
          {({ model, psi, rebuild }) => (
            <div className="space-y-8">
              <StatStrip>
                <Stat label="Validation Gini" value={model.gini.toFixed(3)} />
                <Stat label="KS statistic" value={model.ks.toFixed(3)} />
                <Stat label="Population PSI" value={psi.toFixed(3)} />
                <Stat label="Stability status" value={rebuild ? 'Rebuild' : 'Stable'} />
              </StatStrip>

              <Section title="Information Value (IV) table">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Feature</Th>
                        <Th numeric>IV</Th>
                        <Th numeric>Bins</Th>
                        <Th>Diagnostic</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {[...model.features]
                        .sort((a, b) => b.iv - a.iv)
                        .map((f) => (
                          <Tr key={f.key}>
                            <Td className="font-medium">{FEATURE_LABELS[f.key]}</Td>
                            <Td numeric className="font-mono font-semibold">
                              {f.iv.toFixed(3)}
                            </Td>
                            <Td numeric>{f.bins.length}</Td>
                            <Td>
                              {!f.kept ? (
                                <Badge tone="neutral">Dropped (IV &lt; 0.02)</Badge>
                              ) : f.leakageWarning ? (
                                <Badge tone="warn">Suspiciously strong — check for leakage</Badge>
                              ) : (
                                <Badge tone="ok">Predictive</Badge>
                              )}
                            </Td>
                          </Tr>
                        ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
