/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Hannah Brooks', email: 'hannah@example.com', isAdmin: true, role: 'Head of success' },
  { sub: 'demo-am', name: 'Devon Patel', email: 'devon@example.com', isAdmin: false, role: 'Account manager' },
];

export const config: AppConfig<Schema> = {
  appId: 'yule-logs',
  title: 'Yule Log',
  tagline: 'Subscription Renewal Scorecard',
  accent: 'bronze',
  logoPaths: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
    'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z',
    'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    'M12 12l6.2 4.2',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Log pile', end: true },
    { to: '/woodshed', label: 'Woodshed' },
    { to: '/maul', label: 'Splitting maul' },
    { to: '/rings', label: 'Rings' },
    { to: '/kindling', label: 'Kindling list' },
    { to: '/almanac', label: 'Almanac' },
    { to: '/about', label: 'About' },
  ],
};
