import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Yule Log — Subscription Renewal Scorecard',
  scenes: [
    {
      path: '/',
      say: 'A seasoned woodshed shows which logs are dry and which have heart-rot — Yule Log brings that same honesty to subscription renewals.',
    },
    {
      path: '/',
      say: 'Each cut log end is a subscription account sized by ARR, with growth rings for 24 months of usage.',
    },
    {
      path: '/',
      say: 'Radial cracks mark the top two reason codes pulling a score down, and a white chalk slash marks accounts renewing within 30 days.',
    },
    {
      path: '/',
      act: async (page) => {
        await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /ARR at risk/ }).click();
      },
      say: 'Switching to ARR at risk highlights the intervene band in deep umber.',
    },
    {
      path: '/',
      act: async (page) => {
        await page.getByRole('button', { name: /to renewal/ }).first().click();
      },
      say: 'Clicking an urgent account in Today opens its exact additive scorecard breakdown.',
    },
    {
      path: '/',
      act: async (page) => {
        await page.getByRole('button', { name: /Account manager/ }).click();
      },
      say: 'View As Account manager filters the pile to one manager’s book of business.',
    },
    {
      path: '/rings',
      say: 'In Rings, every account’s total equals the exact sum of its bin points, and a slider tests what-if seat utilisation.',
    },
    {
      path: '/maul',
      say: 'On the Splitting maul, the Head of Success fits a WoE logistic regression by IRLS and publishes a new immutable scorecard.',
    },
    {
      path: '/maul',
      act: async (page) => {
        await page.getByLabel('Release notes').fill('Q4 renewal refit');
        await page.getByRole('button', { name: 'Publish new scorecard' }).click();
      },
      say: 'Published scorecards are never overwritten; each rebuild appends a new row.',
    },
    {
      path: '/kindling',
      say: 'The Kindling list exports every intervene account with its two reason codes.',
    },
    {
      path: '/almanac',
      say: 'The Almanac tracks validation Gini, KS, Information Value per feature, and Population Stability Index.',
    },
    {
      path: '/woodshed',
      say: 'Woodshed lets account managers add accounts or import monthly usage via CSV.',
    },
    {
      path: '/about',
      say: 'Yule Log scores organisations and contracts, never individuals, with every +20 points doubling implied renewal odds.',
    },
    {
      path: '/',
      say: 'Replace arbitrary health scores with a scorecard your team can read line by line.',
    },
  ],
};
