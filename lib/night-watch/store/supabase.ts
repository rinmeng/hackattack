import 'server-only';

import type { NwHit } from '@/lib/types';
import { createAdminClient } from '@/utils/supabase/admin';

import { INSERT_BATCH_SIZE, PAGE_SIZE } from '../constants';
import { deviceStatsSchema, minuteScoresSchema } from '../schema';
import type { NightWatchStore } from './types';

/**
 * Every call below uses the admin client (secret key, bypasses RLS) on purpose: the
 * nw_ tables have RLS on with no policies, and the callers are sensor devices and a
 * local dashboard, not signed-in users. This file is server-only.
 */
function db() {
  // Admin client: sensors and the local demo aren't signed-in users (see above).
  return createAdminClient();
}

function fail(what: string, error: { message: string } | null): void {
  if (error) throw new Error(`Night Watch: ${what} failed: ${error.message}`);
}

function chunks<T>(rows: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

export function createSupabaseStore(): NightWatchStore {
  return {
    mode: 'supabase',

    async setBaselineFrom(deviceId, from) {
      const { error } = await db()
        .from('nw_devices')
        .update({ baseline_from: from })
        .eq('id', deviceId);
      fail('set baseline start', error);
    },

    async setDisplayName(deviceId, name) {
      const { data, error } = await db()
        .from('nw_devices')
        .update({ display_name: name })
        .eq('id', deviceId)
        .select()
        .maybeSingle();
      fail('rename device', error);
      return data;
    },

    async upsertDevice(device) {
      const { error } = await db()
        .from('nw_devices')
        .upsert(device, { onConflict: 'id' });
      fail('upsert device', error);
    },

    async listDevices() {
      const { data, error } = await db()
        .from('nw_devices')
        .select('*')
        .order('created_at', { ascending: true });
      fail('list devices', error);
      return data ?? [];
    },

    async insertReadings(rows) {
      const client = db();
      for (const batch of chunks(rows, INSERT_BATCH_SIZE)) {
        const { error } = await client
          .from('nw_readings')
          .upsert(batch, { onConflict: 'device_id,ts' });
        fail('insert readings', error);
      }
    },

    async latestReading(deviceId) {
      const { data, error } = await db()
        .from('nw_readings')
        .select('*')
        .eq('device_id', deviceId)
        .order('ts', { ascending: false })
        .limit(1)
        .maybeSingle();
      fail('latest reading', error);
      return data;
    },

    async recentReadings(deviceId, from, limit) {
      const { data, error } = await db()
        .from('nw_readings')
        .select('*')
        .eq('device_id', deviceId)
        .gte('ts', from)
        .order('ts', { ascending: false })
        .limit(limit);
      fail('recent readings', error);
      return (data ?? []).reverse();
    },

    async readingsPage(from, to, offset, limit) {
      const { data, error } = await db()
        .from('nw_readings')
        .select('*')
        .gte('ts', from)
        .lt('ts', to)
        .order('ts', { ascending: true })
        .order('device_id', { ascending: true })
        .range(offset, offset + limit - 1);
      fail('read readings', error);
      return data ?? [];
    },

    async hitsBetween(from, to, z) {
      const client = db();
      const out: NwHit[] = [];
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data, error } = await client
          .from('nw_readings')
          .select('device_id, ts')
          .gte('ts', from)
          .lte('ts', to)
          .gte('z_motion', z)
          .order('ts', { ascending: true })
          .order('device_id', { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1);
        fail('read hits', error);
        out.push(...(data ?? []));
        if (!data || data.length < PAGE_SIZE) break;
      }
      return out;
    },

    async deviceStats(deviceId, from, to) {
      const { data, error } = await db().rpc('nw_device_stats', {
        p_device_id: deviceId,
        p_from: from,
        p_to: to,
      });
      fail('device stats', error);
      return deviceStatsSchema.parse(data ?? []);
    },

    async minuteScores(from, to) {
      const { data, error } = await db().rpc('nw_minute_scores', {
        p_from: from,
        p_to: to,
      });
      fail('minute scores', error);
      return minuteScoresSchema.parse(data ?? []);
    },

    async listEvents(query) {
      let q = db().from('nw_events').select('*');
      if (query.deviceId) q = q.eq('device_id', query.deviceId);
      if (query.from) q = q.gte('ts', query.from);
      if (query.to) q = q.lt('ts', query.to);
      const { data, error } = await q
        .order('ts', { ascending: false })
        .limit(Math.min(query.limit ?? PAGE_SIZE, PAGE_SIZE));
      fail('list events', error);
      return data ?? [];
    },

    async insertEvent(event) {
      const { data, error } = await db()
        .from('nw_events')
        .insert(event)
        .select()
        .single();
      fail('insert event', error);
      if (!data) throw new Error('Night Watch: insert event returned nothing');
      return data;
    },

    async updateEvent(id, patch) {
      const { data, error } = await db()
        .from('nw_events')
        .update(patch)
        .eq('id', id)
        .select()
        .maybeSingle();
      fail('update event', error);
      return data;
    },
  };
}
