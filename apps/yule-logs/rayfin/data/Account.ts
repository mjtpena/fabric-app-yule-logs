import { date, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.createdBy),
  exclude: ['createdBy'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.createdBy) })
export class Account {
  @uuid() id!: string;
  @text({ min: 3, max: 100 }) name!: string;
  @set('smb', 'mid', 'enterprise') segment!: 'smb' | 'mid' | 'enterprise';
  @text({ min: 1, max: 40 }) plan!: string;
  @int() seats!: number;
  @decimal() arr!: number;
  @date() renewsOn!: Date;
  @text({ min: 1, max: 100 }) managerName!: string;
  @text({ min: 1, max: 255 }) createdBy!: string;
}
