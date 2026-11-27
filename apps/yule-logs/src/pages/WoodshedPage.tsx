import { useCallback, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Button,
  Callout,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { SEGMENT_LABELS } from '../domain/config';
import { createAccount, importUsageCsv, loadWoodshed } from '../domain/store';
import { SEGMENTS, type Schema, type Segment } from '../model';

export function WoodshedPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadWoodshed(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);

  const [name, setName] = useState('');
  const [segment, setSegment] = useState<Segment>('mid');
  const [plan, setPlan] = useState('Growth');
  const [seats, setSeats] = useState('80');
  const [arr, setArr] = useState('64000');
  const [renewsOn, setRenewsOn] = useState('2027-01-15');
  const [managerName, setManagerName] = useState(me.displayName);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [csvText, setCsvText] = useState('');
  const [csvResult, setCsvResult] = useState<{ imported: number; errors: string[] } | null>(null);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setSavedMsg(null);
    try {
      await createAccount(store, me, {
        name,
        segment,
        plan,
        seats: Number.parseInt(seats, 10),
        arr: Number.parseFloat(arr),
        renewsOn,
        managerName,
      });
      setName('');
      setSavedMsg('Account added to the woodshed.');
      await reload();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCsvImport = async () => {
    if (!data) return;
    setFormErr(null);
    setCsvResult(null);
    try {
      const res = await importUsageCsv(store, me, data.accounts, csvText);
      setCsvResult(res);
      if (res.imported > 0) {
        setCsvText('');
        await reload();
      }
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-6">
        <PageHeader title="Woodshed" />

        <DataState state={{ data, loading: loading && !data, error, reload }}>
          {(d) => (
            <div className="space-y-8">
              <div className="grid gap-6 lg:grid-cols-2">
                <Section title="Add account">
                  <Card>
                    <form onSubmit={handleAddAccount} className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Account name" htmlFor="acc-name">
                          <Input
                            id="acc-name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Spruce Timber Co"
                            required
                          />
                        </Field>
                        <Field label="Segment" htmlFor="acc-seg">
                          <Select
                            id="acc-seg"
                            value={segment}
                            onChange={(e) => setSegment(e.target.value as Segment)}
                          >
                            {SEGMENTS.map((s) => (
                              <option key={s} value={s}>
                                {SEGMENT_LABELS[s]}
                              </option>
                            ))}
                          </Select>
                        </Field>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Field label="Plan" htmlFor="acc-plan">
                          <Input id="acc-plan" value={plan} onChange={(e) => setPlan(e.target.value)} required />
                        </Field>
                        <Field label="Seats" htmlFor="acc-seats">
                          <Input
                            id="acc-seats"
                            type="number"
                            min={1}
                            value={seats}
                            onChange={(e) => setSeats(e.target.value)}
                            required
                          />
                        </Field>
                        <Field label="ARR ($)" htmlFor="acc-arr">
                          <Input
                            id="acc-arr"
                            type="number"
                            min={1}
                            value={arr}
                            onChange={(e) => setArr(e.target.value)}
                            required
                          />
                        </Field>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Renews on" htmlFor="acc-renews">
                          <Input
                            id="acc-renews"
                            type="date"
                            value={renewsOn}
                            onChange={(e) => setRenewsOn(e.target.value)}
                            required
                          />
                        </Field>
                        <Field label="Account manager" htmlFor="acc-mgr">
                          <Input
                            id="acc-mgr"
                            value={managerName}
                            onChange={(e) => setManagerName(e.target.value)}
                            required
                          />
                        </Field>
                      </div>
                      {formErr && <InlineError error={formErr} />}
                      {savedMsg && <Callout tone="ok">{savedMsg}</Callout>}
                      <Button type="submit">Add account</Button>
                    </form>
                  </Card>
                </Section>

                <Section title="Import usage months (CSV)">
                  <Card className="space-y-4">
                    <Field
                      label="CSV (account, month, activeSeats, keyActions, tickets, overdueInvoices)"
                      htmlFor="usage-csv"
                    >
                      <TextArea
                        id="usage-csv"
                        rows={6}
                        value={csvText}
                        onChange={(e) => setCsvText(e.target.value)}
                        placeholder={`account,month,activeSeats,keyActions,tickets,overdueInvoices\n${d.accounts[0]?.name ?? 'Alder Logistics'},2026-11-01,120,4200,2,0`}
                      />
                    </Field>
                    {csvResult && (
                      <Callout tone={csvResult.errors.length > 0 ? 'warn' : 'ok'}>
                        Imported {csvResult.imported} usage months.
                        {csvResult.errors.length > 0 && ` ${csvResult.errors.join(' · ')}`}
                      </Callout>
                    )}
                    <Button variant="secondary" onClick={handleCsvImport} disabled={!csvText.trim()}>
                      Import usage CSV
                    </Button>
                  </Card>
                </Section>
              </div>

              <Section title={`Accounts (${d.accounts.length})`}>
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Account</Th>
                        <Th>Segment</Th>
                        <Th>Plan</Th>
                        <Th numeric>Seats</Th>
                        <Th numeric>ARR</Th>
                        <Th>Renews on</Th>
                        <Th>Manager</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {d.accounts.slice(0, 25).map((acc) => (
                        <Tr key={acc.id}>
                          <Td className="font-medium text-fg">{acc.name}</Td>
                          <Td>{SEGMENT_LABELS[acc.segment]}</Td>
                          <Td>{acc.plan}</Td>
                          <Td numeric>{acc.seats}</Td>
                          <Td numeric>${Math.round(acc.arr).toLocaleString()}</Td>
                          <Td className="font-mono">{acc.renewsOn.slice(0, 10)}</Td>
                          <Td className="text-muted">{acc.managerName}</Td>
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
