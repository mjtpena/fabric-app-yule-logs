# Yule Log

A credit-style scorecard for subscription accounts, built from your own renewal history: each input is binned, each bin earns points from its weight of evidence, and every +20 points doubles the implied odds of renewal. Every account's total is the exact sum of lines you can read. It scores accounts (organisations and contracts), never individuals.

![Screenshot](apps/yule-logs/docs/screenshot.png)


## This repository

```text
apps/yule-logs/   the app: React + Vite frontend, Rayfin data model (rayfin/), tests, demo walkthrough
shared/         shared package (@x10/shared): data store, sign-in runtime, UI kit, charts
tools/          deploy, seed, SQL and secrets-check scripts
```

Quick start (no Fabric tenant needed, runs in demo mode with sample data):

```bash
npm install
npm run dev
```

## The problem & standard

Customer success teams often rely on hand-tuned "health scores" whose weights nobody can defend and that are never re-fitted to actual renewals. Yule Log applies transparent credit-scorecard methodology: 3-month feature extraction, quantile binning with Weight of Evidence (WoE) and Information Value (IV), IRLS logistic regression with ridge regularisation (`1e-4`), Points-to-Double-the-Odds scaling (`PDO = 20`, `BASE_SCORE = 600`, `BASE_ODDS = 50`), time-split Gini & KS validation, and Population Stability Index (PSI) drift monitoring (`PSI ≥ 0.25` triggers rebuild).

## What it looks like

- **Centrepiece:** A hex-packed stack of cut log ends in a winter woodshed rendered in SVG. Each account is a log whose diameter scales with ARR; concentric rings show 24 months of usage; radial heart-rot cracks show the top two reason codes; a white chalk mark flags accounts renewing within 30 days.
- **Lenses (1–5):** Score, ARR at risk, Days to renewal, Utilisation, Segment.
- **Tools:** **Woodshed** (accounts & CSV usage import), **Splitting maul** (build & publish immutable scorecards), **Rings** (line-by-line points & utilisation what-if), **Kindling list** (intervene accounts with reason codes & CSV export), **Almanac** (Gini, KS, IV table, PSI).
- **Fallbacks:** Pure SVG with reduced-motion support, `?nowebgl` compatibility, and an accessible List view toggle.

## Prerequisites

- Microsoft Fabric workspace on a capacity with the Fabric Apps workload enabled
- Edit permission on the workspace
- Node.js 20+

## Run locally

```bash
npm install
npm run dev -w @x10/yule-logs
```

`npm run dev` runs in demo mode with deterministic seeded data (60 accounts, 24 months of usage, 90 renewals, 1 published scorecard) and a persona switcher. Use `npm run dev:fabric -w @x10/yule-logs` for Fabric mode.

## Deploy

```bash
npx rayfin up --workspace-id <workspace-id>
```

## Seed

```bash
npm run seed:fabric -w @x10/yule-logs -- --admin-email you@org.com
```

The first persona (Head of success) is the admin role.

## How it works

| Entity | Key fields | Row security |
| --- | --- | --- |
| `Account` | `name`, `segment`, `plan`, `seats`, `arr`, `renewsOn`, `managerName`, `createdBy` | Authenticated read; owner create/update/delete (`claims.sub.eq(item.createdBy)`) |
| `UsageMonth` | `accountId`, `month`, `activeSeats`, `keyActions`, `tickets`, `overdueInvoices`, `createdBy` | Authenticated read; owner create/update/delete; `(accountId, month)` uniqueness in domain |
| `RenewalOutcome` | `accountId`, `renewedOn`, `result`, `createdBy` | Authenticated read; owner create/update/delete |
| `Scorecard` | `builtAt`, `builtBy`, `bins`, `factor`, `offset`, `gini`, `ks`, `sampleSize`, `notes?` | Immutable: authenticated read & owner create; no update or delete; admin-only in domain |

## Known limits

- Head of Success publish privilege and `(accountId, month)` uniqueness are enforced in domain functions.
- Yule Log supports customer success prioritisation and is not financial or legal advice.

## Later

- Scheduled monthly PSI drift alerts via Fabric Data Activator.
- Multi-scorecard A/B champion/challenger comparison.

## Gallery

**Title:** 12 Days of Fabric Apps: Day 9.6 – Yule Log

**Blurb:** Replace guesswork customer health scores with a transparent, credit-style renewal scorecard fitted to your own history. Yule Log stacks every subscription account as a cut log end in a winter woodshed: diameter reflects ARR, rings trace 24 months of usage, heart-rot cracks reveal the top two reason codes, and chalk marks flag 30-day renewals. Inspect exact additive points in Rings, publish immutable models on the Splitting maul, and monitor Gini, IV, and PSI in the Almanac. Built on Microsoft Fabric Apps for AI at Work.

**Tags:** `Partner | 12 Days of Fabric Apps`

## License

MIT. See [LICENSE](LICENSE).
