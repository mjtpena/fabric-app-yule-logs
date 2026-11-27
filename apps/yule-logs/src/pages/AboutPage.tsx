import { AppShell } from '@x10/shared/runtime';
import { Callout, Card, PageHeader, Section } from '@x10/shared/ui';

import { SCORECARD_CONFIG } from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <PageHeader title="About Yule Log" />

        <Callout tone="info">
          Yule Log scores subscription accounts (organisations and contracts), never individuals. It supports
          customer success prioritisation and is not financial or legal advice.
        </Callout>

        <Section title="The transparent scorecard model">
          <Card className="space-y-3 text-sm leading-relaxed text-fg">
            <p>
              <strong>1. Features (3-month window):</strong> Seat utilisation (<code>activeSeats / seats</code>),
              usage trend (slope of <code>keyActions</code> ÷ mean), tickets per 100 seats, overdue invoices
              (0, 1, 2+), and completed renewals (tenure). Churned and downgraded outcomes count as bad.
            </p>
            <p>
              <strong>2. Binning, WoE &amp; IV:</strong> Up to {SCORECARD_CONFIG.maxBins} quantile bins per numeric
              feature with Laplace smoothing ({SCORECARD_CONFIG.woeSmoothing}). Features with{' '}
              <code>IV &lt; {SCORECARD_CONFIG.minIvToKeep}</code> are dropped;{' '}
              <code>IV &gt; {SCORECARD_CONFIG.leakageIvThreshold}</code> is flagged for leakage review.
            </p>
            <p>
              <strong>3. Logistic regression &amp; PDO scaling:</strong> Fitted by IRLS (≤ {SCORECARD_CONFIG.irlsMaxIter}{' '}
              iterations, ridge {SCORECARD_CONFIG.irlsRidge}). Scaled with <code>PDO = {SCORECARD_CONFIG.pdo}</code>,{' '}
              <code>BASE_SCORE = {SCORECARD_CONFIG.baseScore}</code>, <code>BASE_ODDS = {SCORECARD_CONFIG.baseOdds}</code>:
              every +20 points doubles implied renewal odds, and an account's total equals the exact sum of its bin points.
            </p>
            <p>
              <strong>4. Validation &amp; stability:</strong> Time-split (oldest 75% train, newest 25% validate)
              reports Gini (<code>2·AUC − 1</code>), KS, and PSI against current accounts.{' '}
              <code>PSI ≥ {SCORECARD_CONFIG.psiRebuildThreshold}</code> marks the scorecard for rebuild.
            </p>
          </Card>
        </Section>

        <Section title="Known limits">
          <Card className="space-y-2 text-sm text-muted">
            <p>• Published scorecards are immutable at the database policy layer (no update or delete).</p>
            <p>• Head of Success publish privileges are enforced in domain functions.</p>
            <p>• Unique (accountId, month) constraint on UsageMonth is enforced via upsert in domain functions.</p>
          </Card>
        </Section>
      </div>
    </AppShell>
  );
}
