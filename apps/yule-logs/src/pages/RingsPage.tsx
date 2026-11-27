import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Card,
  DataState,
  Field,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { BAND_LABELS, FEATURE_LABELS } from '../domain/config';
import { deserializeScorecardModel, scoreAccount } from '../domain/scorecard';
import { loadWoodshed } from '../domain/store';
import type { Schema } from '../model';

export function RingsPage() {
  const { store } = useApp<Schema>();
  const [params] = useSearchParams();
  const load = useCallback(() => loadWoodshed(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);

  const [accountId, setAccountId] = useState(params.get('account') ?? '');
  const [whatIfUtil, setWhatIfUtil] = useState<number | null>(null);
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const computed = useMemo(() => {
    if (!data || !data.latestScorecard || data.accounts.length === 0) return null;
    const model = deserializeScorecardModel(data.latestScorecard);
    const acc = data.accounts.find((a) => a.id === accountId) ?? data.accounts[0];
    const current = scoreAccount(acc, data.usageMonths, data.outcomes, model, todayIso);
    const simUtil = whatIfUtil ?? current.features.utilisation;
    const simulated = scoreAccount(acc, data.usageMonths, data.outcomes, model, todayIso, {
      utilisation: simUtil,
    });
    return { acc, current, simulated, simUtil };
  }, [data, accountId, whatIfUtil, todayIso]);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-6">
        <PageHeader title="Rings" />

        <DataState state={{ data: computed ?? undefined, loading: loading && !data, error, reload }}>
          {({ acc, current, simulated, simUtil }) => (
            <div className="space-y-8">
              <Card className="space-y-4">
                <Field label="Account" htmlFor="ring-account">
                  <Select
                    id="ring-account"
                    value={acc.id}
                    onChange={(e) => {
                      setAccountId(e.target.value);
                      setWhatIfUtil(null);
                    }}
                  >
                    {(data?.accounts ?? []).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (${Math.round(a.arr / 1000)}k ARR)
                      </option>
                    ))}
                  </Select>
                </Field>

                <div>
                  <div className="flex items-center justify-between text-sm">
                    <label htmlFor="what-if-util" className="font-medium text-fg">
                      What-if seat utilisation
                    </label>
                    <span className="font-mono font-semibold">{Math.round(simUtil * 100)}%</span>
                  </div>
                  <input
                    id="what-if-util"
                    type="range"
                    min={0.05}
                    max={0.98}
                    step={0.01}
                    value={simUtil}
                    onChange={(e) => setWhatIfUtil(Number(e.target.value))}
                    className="mt-2 h-2 w-full cursor-pointer accent-accent-9"
                  />
                </div>
              </Card>

              <StatStrip>
                <Stat label="Current score" value={String(Math.round(current.totalScore))} />
                <Stat label="What-if score" value={String(Math.round(simulated.totalScore))} />
                <Stat
                  label="Delta"
                  value={`${simulated.totalScore - current.totalScore >= 0 ? '+' : ''}${Math.round(simulated.totalScore - current.totalScore)} pts`}
                />
                <Stat label="What-if band" value={BAND_LABELS[simulated.band]} />
              </StatStrip>

              <Section title="Points breakdown (exact sum)">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Feature</Th>
                        <Th>Bin</Th>
                        <Th numeric>WoE</Th>
                        <Th numeric>Points</Th>
                        <Th numeric>Shortfall vs avg</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {simulated.lines.map((l) => (
                        <Tr key={l.key}>
                          <Td className="font-medium">{FEATURE_LABELS[l.key]}</Td>
                          <Td className="font-mono">{l.binLabel}</Td>
                          <Td numeric>{l.woe.toFixed(3)}</Td>
                          <Td numeric className="font-semibold">
                            {l.points.toFixed(1)}
                          </Td>
                          <Td numeric>
                            {l.shortfall > 0 ? (
                              <Badge tone="bad">-{l.shortfall.toFixed(1)}</Badge>
                            ) : (
                              <Badge tone="ok">+{Math.abs(l.shortfall).toFixed(1)}</Badge>
                            )}
                          </Td>
                        </Tr>
                      ))}
                      <Tr>
                        <Td className="font-semibold">Total</Td>
                        <Td />
                        <Td />
                        <Td numeric className="font-mono font-bold">
                          {simulated.totalScore.toFixed(1)}
                        </Td>
                        <Td />
                      </Tr>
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
