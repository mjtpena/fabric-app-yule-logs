import { date, decimal, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

/** Immutable once published. Admin create enforced in domain; no update or delete. */
@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.builtBy) })
export class Scorecard {
  @uuid() id!: string;
  @date() builtAt!: Date;
  @text({ min: 1, max: 255 }) builtBy!: string;
  @text({ min: 2, max: 3000 }) bins!: string;
  @decimal() factor!: number;
  @decimal() offset!: number;
  @decimal() gini!: number;
  @decimal() ks!: number;
  @int() sampleSize!: number;
  @text({ max: 300, optional: true }) notes?: string;
}
