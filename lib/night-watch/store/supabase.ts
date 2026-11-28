import 'server-only';

import type { NwBaselineRow, NwHit } from '@/lib/types';
import { createAdminClient } from '@/utils/supabase/admin';

import { INSERT_BATCH_SIZE, PAGE_SIZE } from '../constants';
import {
  deviceNightsSchema,
  deviceStatsSchema,
  minuteScoresSchema,
  slotStatsSchema,
} from '../schema';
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

    async updateDevice(id, patch) {
      const { error } = await db().from('nw_devices').update(patch).eq('id', id);
      fail('update device', error);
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
          .or(`z_passive.gte.${z},z_motion.gte.${z}`)
          .order('ts', { ascending: true })
          .order('device_id', { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1);
        fail('read hits', error);
        out.push(...(data ?? []));
        if (!data || data.length < PAGE_SIZE) break;
      }
      return out;
    },

    async slotStats(deviceId, tz, from, to, excludeEvents) {
      const { data, error } = await db().rpc('nw_slot_stats', {
        p_device_id: deviceId,
        p_tz: tz,
        p_from: from,
        p_to: to,
        p_exclude_events: excludeEvents,
      });
      fail('slot stats', error);
      return slotStatsSchema.parse(data ?? []);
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

    async deviceNights(tz, minSeconds) {
      const { data, error } = await db().rpc('nw_device_nights', {
        p_tz: tz,
        p_min_seconds: minSeconds,
      });
      fail('device nights', error);
      return deviceNightsSchema.parse(data ?? []);
    },

    async minuteScores(from, to) {
      const { data, error } = await db().rpc('nw_minute_scores', {
        p_from: from,
        p_to: to,
      });
      fail('minute scores', error);
      return minuteScoresSchema.parse(data ?? []);
    },

    async getBaselines(deviceId) {
      const client = db();
      const out: NwBaselineRow[] = [];
      for (let offset = 0; ; offset += PAGE_SIZE) {
        let q = client.from('nw_baselines').select('*');
        if (deviceId) q = q.eq('device_id', deviceId);
        const { data, error } = await q
          .order('device_id')
          .order('feature')
          .order('hour_of_week')
          .range(offset, offset + PAGE_SIZE - 1);
        fail('read baselines', error);
        out.push(...(data ?? []));
        if (!data || data.length < PAGE_SIZE) break;
      }
      return out;
    },

    async upsertBaselines(rows) {
      const client = db();
      for (const batch of chunks(rows, INSERT_BATCH_SIZE)) {
        const { error } = await client
          .from('nw_baselines')
          .upsert(batch, { onConflict: 'device_id,feature,hour_of_week' });
        fail('upsert baselines', error);
      }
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

    async getEvent(id) {
      const { data, error } = await db()
        .from('nw_events')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      fail('get event', error);
      return data;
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

    async escalateStale(before) {
      const { data, error } = await db()
        .from('nw_events')
        .update({ tier: 'escalate', status: 'escalated' })
        .eq('status', 'pending')
        .eq('tier', 'notify')
        .eq('escalates', true)
        .eq('simulated', false)
        .lt('created_at', before)
        .select();
      fail('escalate events', error);
      return data ?? [];
    },

    async listRules() {
      const { data, error } = await db()
        .from('nw_rules')
        .select('*')
        .order('created_at', { ascending: true });
      fail('list rules', error);
      return data ?? [];
    },

    async insertRule(rule) {
      const { error } = await db().from('nw_rules').insert(rule);
      fail('insert rule', error);
    },

    async updateRule(id, patch) {
      const { error } = await db().from('nw_rules').update(patch).eq('id', id);
      fail('update rule', error);
    },

    async deleteRule(id) {
      const { error } = await db().from('nw_rules').delete().eq('id', id);
      fail('delete rule', error);
    },

    async listContext(from, to) {
      const { data, error } = await db()
        .from('nw_context')
        .select('*')
        .lte('starts_at', to)
        .gte('ends_at', from)
        .order('starts_at', { ascending: true })
        .limit(PAGE_SIZE);
      fail('list context', error);
      return data ?? [];
    },

    async insertContext(row) {
      const { error } = await db().from('nw_context').insert(row);
      fail('insert context', error);
    },

    async listLabels(from, to) {
      const { data, error } = await db()
        .from('nw_labels')
        .select('*')
        .lte('starts_at', to)
        .gte('ends_at', from)
        .order('starts_at', { ascending: true })
        .limit(PAGE_SIZE);
      fail('list labels', error);
      return data ?? [];
    },

    async insertLabels(rows) {
      const client = db();
      for (const batch of chunks(rows, INSERT_BATCH_SIZE)) {
        const { error } = await client.from('nw_labels').insert(batch);
        fail('insert labels', error);
      }
    },

    async listWalkTests() {
      const { data, error } = await db()
        .from('nw_walk_tests')
        .select('*')
        .order('ts', { ascending: false })
        .limit(PAGE_SIZE);
      fail('list walk tests', error);
      return data ?? [];
    },

    async insertWalkTest(row) {
      const { error } = await db().from('nw_walk_tests').insert(row);
      fail('insert walk test', error);
    },
  };
}
