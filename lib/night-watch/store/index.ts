import 'server-only';

import { isSupabaseConfigured } from '@/utils/supabase/env';

import { createMemoryStore } from './memory';
import { createSupabaseStore } from './supabase';
import type { NightWatchStore } from './types';

export type { NightWatchStore } from './types';

/**
 * Supabase when it's configured (both public env vars and SUPABASE_SECRET_KEY),
 * otherwise an in-memory store with the same interface so the app still builds and
 * demos without a database.
 */
export function getStore(): NightWatchStore {
  if (isSupabaseConfigured && process.env.SUPABASE_SECRET_KEY)
    return createSupabaseStore();
  return createMemoryStore();
}
