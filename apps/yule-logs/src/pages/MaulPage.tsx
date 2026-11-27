import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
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

import { FEATURE_LABELS } from '../domain/config';
import { buildScorecardModel } from '../domain/scorecard';
import { loadWoodshed, publishScorecard } from '../domain/store';
import type { Schema } from '../model';

export function MaulPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadWoodshed(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);

  const [notes, setNotes] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [publishedMsg, setPublishedMsg] = useState<string | null>(null);

  const candidate = useMemo(() => {
    if (!data || data.outcomes.length === 0) return null;
    return buildScorecardModel(data.accounts, data.usageMonths, data.outcomes);
  }, [data]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setErrMsg(null);
    setPublishedMsg(null);
    setPublishing(true);
    try {
      await publishScorecard(store, me, data, notes || 'Rebuilt scorecard');
      setNotes('');
      setPublishedMsg('New immutable scorecard published.');
      await reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        <PageHeader title="Splitting maul" />

        <DataState state={{ data: data && candidate ? { data, candidate } : undefined, loading: loading && !data, error, reload }}>
          {({ data: d, candidate: cand }) => (
            <div className="space-y-8">
              <StatStrip>
                <Stat label="Candidate Gini" value={cand.gini.toFixed(3)} />
                <Stat label="Candidate KS" value={cand.ks.toFixed(3)} />
                <Stat label="Training + val rows" value={String(cand.sampleSize)} />
                <Stat label="Published scorecards" value={String(d.scorecards.length)} />
              </StatStrip>

              <Section title="Publish new immutable scorecard">
                <Card>
                  <form onSubmit={handlePublish} className="space-y-4">
                    <Field label="Release notes" htmlFor="sc-notes">
                      <Input
                        id="sc-notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Q4 refit after November renewals"
                        maxLength={300}
                      />
                    </Field>
                    {errMsg && <InlineError error={errMsg} />}
                    {publishedMsg && <Callout tone="ok">{publishedMsg}</Callout>}
                    <Button type="submit" disabled={publishing || !me.isAdmin}>
                      {publishing ? 'Publishing…' : 'Publish new scorecard'}
                    </Button>
                    {!me.isAdmin && (
                      <p className="text-xs text-muted">Only the Head of Success can publish scorecards.</p>
                    )}
                  </form>
                </Card>
              </Section>

              <Section title="Candidate feature weights (IRLS)">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Feature</Th>
                        <Th numeric>IV</Th>
                        <Th numeric>β (WoE)</Th>
                        <Th numeric>Avg pts</Th>
                        <Th>Status</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {cand.features.map((f) => (
                        <Tr key={f.key}>
                          <Td className="font-medium">{FEATURE_LABELS[f.key]}</Td>
                          <Td numeric>{f.iv.toFixed(3)}</Td>
                          <Td numeric>{f.kept ? f.beta.toFixed(3) : '—'}</Td>
                          <Td numeric>{f.kept ? f.avgPoints.toFixed(1) : '—'}</Td>
                          <Td>
                            {!f.kept ? (
                              <Badge tone="neutral">Dropped (IV &lt; 0.02)</Badge>
                            ) : f.leakageWarning ? (
                              <Badge tone="warn">Check leakage (IV &gt; 0.5)</Badge>
                            ) : (
                              <Badge tone="ok">Kept</Badge>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>

              <Section title="Published scorecard history (immutable)">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Built at</Th>
                        <Th numeric>Gini</Th>
                        <Th numeric>KS</Th>
                        <Th numeric>Sample</Th>
                        <Th>Notes</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {d.scorecards.map((sc) => (
                        <Tr key={sc.id} data-testid="scorecard-row">
                          <Td className="font-mono">{sc.builtAt.slice(0, 10)}</Td>
                          <Td numeric>{sc.gini.toFixed(3)}</Td>
                          <Td numeric>{sc.ks.toFixed(3)}</Td>
                          <Td numeric>{sc.sampleSize}</Td>
                          <Td className="text-muted">{sc.notes ?? '—'}</Td>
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
