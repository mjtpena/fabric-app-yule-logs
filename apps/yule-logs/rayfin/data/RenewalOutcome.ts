import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class RenewalOutcome {
  @uuid() id!: string;
  @uuid() accountId!: string;
  @date() renewedOn!: Date;
  @set('renewed', 'churned', 'downgraded') result!: 'renewed' | 'churned' | 'downgraded';
  @text({ min: 1, max: 255 }) createdBy!: string;
}
