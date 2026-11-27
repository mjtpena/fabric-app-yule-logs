import { Account } from './Account.js';
import { AppMarker } from './AppMarker.js';
import { Person } from './Person.js';
import { RenewalOutcome } from './RenewalOutcome.js';
import { Scorecard } from './Scorecard.js';
import { UsageMonth } from './UsageMonth.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Account: Account;
  UsageMonth: UsageMonth;
  RenewalOutcome: RenewalOutcome;
  Scorecard: Scorecard;
};

export const schema = [Person, AppMarker, Account, UsageMonth, RenewalOutcome, Scorecard];
