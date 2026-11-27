import { date, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class UsageMonth {
  @uuid() id!: string;
  @uuid() accountId!: string;
  @date() month!: Date;
  @int() activeSeats!: number;
  @int() keyActions!: number;
  @int() tickets!: number;
  @int() overdueInvoices!: number;
  @text({ min: 1, max: 255 }) createdBy!: string;
}
