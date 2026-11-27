import { useCallback, useMemo } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
  PageHeader,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { FEATURE_LABELS, SEGMENT_LABELS } from '../domain/config';
import { deserializeScorecardModel, scoreAccount } from '../domain/scorecard';
import { loadWoodshed } from '../domain/store';
import type { Schema } from '../model';

export function KindlingPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadWoodshed(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const intervene = useMemo(() => {
    if (!data || !data.latestScorecard) return null;
    const model = deserializeScorecardModel(data.latestScorecard);
    return data.accounts
      .map((a) => scoreAccount(a, data.usageMonths, data.outcomes, model, todayIso))
      .filter((s) => s.band === 'intervene')
      .sort((a, b) => a.totalScore - b.totalScore);
  }, [data, todayIso]);

  const handleExport = () => {
    if (!intervene) return;
    const header = 'Account,Segment,ARR,DaysToRenewal,Score,Reason1,Reason2';
    const rows = intervene.map((s) =>
      [
        `"${s.account.name}"`,
        s.account.segment,
        Math.round(s.account.arr),
        s.daysToRenewal,
        Math.round(s.totalScore),
        s.reasons[0] ? FEATURE_LABELS[s.reasons[0].key] : '',
        s.reasons[1] ? FEATURE_LABELS[s.reasons[1].key] : '',
      ].join(','),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yule-log-kindling-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <PageHeader
          title="Kindling list"
          actions={
            <Button variant="secondary" onClick={handleExport} disabled={!intervene?.length}>
              Export CSV
            </Button>
          }
        />

        <DataState state={{ data: intervene ?? undefined, loading: loading && !data, error, reload }}>
          {(list) => {
            const totalArr = list.reduce((s, x) => s + x.account.arr, 0);
            return (
              <div className="space-y-6">
                <StatStrip>
                  <Stat label="Intervene accounts" value={String(list.length)} />
                  <Stat label="ARR at risk" value={`$${Math.round(totalArr / 1000).toLocaleString()}k`} />
                  <Stat
                    label="Renewing within 60d"
                    value={String(list.filter((x) => x.daysToRenewal <= 60).length)}
                  />
                </StatStrip>

                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Account</Th>
                        <Th>Segment</Th>
                        <Th numeric>ARR</Th>
                        <Th numeric>Renews in</Th>
                        <Th numeric>Score</Th>
                        <Th>Reason codes</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {list.map((s) => (
                        <Tr key={s.account.id}>
                          <Td className="font-medium">{s.account.name}</Td>
                          <Td>{SEGMENT_LABELS[s.account.segment]}</Td>
                          <Td numeric>${Math.round(s.account.arr).toLocaleString()}</Td>
                          <Td numeric>{s.daysToRenewal}d</Td>
                          <Td numeric>
                            <Badge tone="bad">{Math.round(s.totalScore)}</Badge>
                          </Td>
                          <Td className="text-muted">
                            {s.reasons.map((r) => FEATURE_LABELS[r.key]).join(' · ') || '—'}
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </div>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}
