-- Afterlife Night Watch: camera-free room sensors that learn each room's normal night.
--
-- Access model: every nw_ table has RLS on and NO policies, so the publishable key
-- can't read or write them. Sensor devices and the local dashboard aren't signed-in
-- users, so all access goes through server code using createAdminClient() (the secret
-- key bypasses RLS). The helper functions below are callable by service_role only.

-- Devices: one row per sensor (old laptop or phone).
create table public.nw_devices (
  id text primary key,
  name text not null,
  room text not null,
  role text not null check (role in ('entrance', 'interior')),
  -- What the device can do: { sonar, toneHz, sampleRate, reason, ... }.
  capabilities jsonb not null default '{}'::jsonb,
  -- Self-reported health: { framesSent, droppedBatches, startedAt, wakeLock }.
  health jsonb not null default '{}'::jsonb,
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

-- Readings: one row per device per second, aggregated from 100 ms frames.
-- Only numbers derived on the device; never audio.
create table public.nw_readings (
  device_id text not null references public.nw_devices (id) on delete cascade,
  ts timestamptz not null,
  rms_mean real not null,
  rms_peak real not null,
  band_low real not null,
  band_mid real not null,
  band_high real not null,
  flux real not null,
  motion real not null default 0,
  mode text not null check (mode in ('sonar', 'passive')),
  simulated boolean not null default false,
  -- Scores computed at ingest time against the baseline in effect then.
  z_passive real,
  z_motion real,
  primary key (device_id, ts)
);

create index nw_readings_ts_idx on public.nw_readings (ts);

-- Baselines: robust per-slot statistics (median and MAD) per device, feature and
-- hour of week (0 = Sunday 00:00 local time, 167 = Saturday 23:00).
create table public.nw_baselines (
  device_id text not null references public.nw_devices (id) on delete cascade,
  feature text not null check (feature in ('rms_peak', 'band_mid', 'flux', 'motion')),
  hour_of_week smallint not null check (hour_of_week between 0 and 167),
  median double precision not null,
  mad double precision not null,
  n integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (device_id, feature, hour_of_week)
);

-- Events: anomalies, each with the reason it fired.
create table public.nw_events (
  id uuid primary key default gen_random_uuid(),
  device_id text not null references public.nw_devices (id) on delete cascade,
  ts timestamptz not null,
  -- Last second merged into this event (activity continues -> one event, not many).
  last_ts timestamptz not null,
  tier text not null check (tier in ('log', 'notify', 'escalate')),
  -- Tier before context (arrival / entrance-first) was applied.
  raw_tier text not null check (raw_tier in ('log', 'notify', 'escalate')),
  z_passive real,
  z_motion real,
  rule text,
  sensors_agreed text[] not null default '{}',
  context text,
  reason text not null default '',
  -- Notify events that escalate after a while without an answer.
  escalates boolean not null default false,
  status text not null default 'pending' check (
    status in ('pending', 'confirmed_me', 'denied', 'escalated', 'auto_logged')
  ),
  simulated boolean not null default false,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index nw_events_ts_idx on public.nw_events (ts);
create index nw_events_device_ts_idx on public.nw_events (device_id, ts);

-- Hard rules: always apply; learning can never suppress them.
create table public.nw_rules (
  id uuid primary key default gen_random_uuid(),
  room text not null,
  -- Days of week, 0 = Sunday.
  days smallint[] not null default '{0,1,2,3,4,5,6}',
  -- Minutes after local midnight. start > end means the window crosses midnight.
  start_minute smallint not null check (start_minute between 0 and 1439),
  end_minute smallint not null check (end_minute between 0 and 1440),
  action text not null check (action in ('notify', 'escalate')),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

-- Context windows: resident arriving, or coming home late.
create table public.nw_context (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('arrival', 'late')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  simulated boolean not null default false,
  created_at timestamptz not null default now()
);

-- Labels: the ground-truth entry log used for evaluation.
create table public.nw_labels (
  id uuid primary key default gen_random_uuid(),
  room text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text,
  simulated boolean not null default false,
  created_at timestamptz not null default now()
);

-- Walk tests: detection trials at a measured distance from a device.
create table public.nw_walk_tests (
  id uuid primary key default gen_random_uuid(),
  device_id text not null references public.nw_devices (id) on delete cascade,
  sensor text not null check (sensor in ('passive', 'sonar', 'fused')),
  distance_m real not null check (distance_m >= 0),
  detected boolean not null,
  ts timestamptz not null default now()
);

alter table public.nw_devices enable row level security;
alter table public.nw_readings enable row level security;
alter table public.nw_baselines enable row level security;
alter table public.nw_events enable row level security;
alter table public.nw_rules enable row level security;
alter table public.nw_context enable row level security;
alter table public.nw_labels enable row level security;
alter table public.nw_walk_tests enable row level security;

-- No policies on purpose: anon and authenticated users get nothing. Server code uses
-- the secret key (createAdminClient), which bypasses RLS.

-- Aggregates run in the database because PostgREST caps responses at 1000 rows and a
-- device writes 86,400 readings a day. Each returns one jsonb value.

-- Median and MAD per hour-of-week slot and feature for one device. With
-- p_exclude_events, seconds within 5 minutes of an event that isn't confirmed_me or
-- auto_logged are left out, so unanswered or denied activity never becomes "normal".
create function public.nw_slot_stats(
  p_device_id text,
  p_tz text,
  p_from timestamptz,
  p_to timestamptz,
  p_exclude_events boolean
) returns jsonb
language sql
stable
set search_path = ''
as $$
  with base as (
    select
      (extract(dow from r.ts at time zone p_tz)::int * 24
        + extract(hour from r.ts at time zone p_tz)::int) as how,
      r.rms_peak, r.band_mid, r.flux, r.motion
    from public.nw_readings r
    where r.device_id = p_device_id
      and r.ts >= p_from and r.ts < p_to
      and (not p_exclude_events or not exists (
        select 1 from public.nw_events e
        where e.device_id = r.device_id
          and e.status not in ('confirmed_me', 'auto_logged')
          and r.ts between e.ts - interval '5 minutes' and e.last_ts + interval '5 minutes'
      ))
  ),
  long as (
    select how, 'rms_peak'::text as feature, rms_peak::double precision as x from base
    union all select how, 'band_mid', band_mid from base
    union all select how, 'flux', flux from base
    union all select how, 'motion', motion from base
  ),
  med as (
    select how, feature,
      percentile_cont(0.5) within group (order by x) as median,
      count(*) as n
    from long group by how, feature
  ),
  mad as (
    select l.how, l.feature,
      percentile_cont(0.5) within group (order by abs(l.x - m.median)) as mad
    from long l join med m using (how, feature)
    group by l.how, l.feature
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'hour_of_week', m.how, 'feature', m.feature,
    'median', m.median, 'mad', d.mad, 'n', m.n
  )), '[]'::jsonb)
  from med m join mad d using (how, feature);
$$;

-- Device-wide median and MAD per feature (used during cold start).
create function public.nw_device_stats(
  p_device_id text,
  p_from timestamptz,
  p_to timestamptz
) returns jsonb
language sql
stable
set search_path = ''
as $$
  with base as (
    select r.rms_peak, r.band_mid, r.flux, r.motion
    from public.nw_readings r
    where r.device_id = p_device_id and r.ts >= p_from and r.ts < p_to
  ),
  long as (
    select 'rms_peak'::text as feature, rms_peak::double precision as x from base
    union all select 'band_mid', band_mid from base
    union all select 'flux', flux from base
    union all select 'motion', motion from base
  ),
  med as (
    select feature, percentile_cont(0.5) within group (order by x) as median,
      count(*) as n
    from long group by feature
  ),
  mad as (
    select l.feature,
      percentile_cont(0.5) within group (order by abs(l.x - m.median)) as mad
    from long l join med m using (feature)
    group by l.feature
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'feature', m.feature, 'median', m.median, 'mad', d.mad, 'n', m.n
  )), '[]'::jsonb)
  from med m join mad d using (feature);
$$;

-- Nights of data per device: local dates with at least p_min_seconds readings
-- between 00:00 and 05:59.
create function public.nw_device_nights(p_tz text, p_min_seconds integer)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with per_night as (
    select r.device_id, (r.ts at time zone p_tz)::date as night, count(*) as n
    from public.nw_readings r
    where extract(hour from r.ts at time zone p_tz) < 6
    group by r.device_id, (r.ts at time zone p_tz)::date
  )
  select coalesce(jsonb_agg(jsonb_build_object('device_id', device_id, 'nights', nights)),
    '[]'::jsonb)
  from (
    select device_id, count(*) filter (where n >= p_min_seconds) as nights
    from per_night group by device_id
  ) t;
$$;

-- Per-device, per-minute maxima of scores and features (evaluation and charts).
create function public.nw_minute_scores(p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'device_id', device_id,
    'minute', (extract(epoch from minute) * 1000)::bigint,
    'z_passive', z_passive, 'z_motion', z_motion,
    'rms_peak', rms_peak, 'motion', motion
  ) order by minute), '[]'::jsonb)
  from (
    select r.device_id, date_trunc('minute', r.ts) as minute,
      max(coalesce(r.z_passive, 0)) as z_passive,
      max(coalesce(r.z_motion, 0)) as z_motion,
      max(r.rms_peak) as rms_peak,
      max(r.motion) as motion
    from public.nw_readings r
    where r.ts >= p_from and r.ts < p_to
    group by r.device_id, date_trunc('minute', r.ts)
  ) t;
$$;

revoke all on function public.nw_slot_stats(text, text, timestamptz, timestamptz, boolean)
  from public, anon, authenticated;
revoke all on function public.nw_device_stats(text, timestamptz, timestamptz)
  from public, anon, authenticated;
revoke all on function public.nw_device_nights(text, integer)
  from public, anon, authenticated;
revoke all on function public.nw_minute_scores(timestamptz, timestamptz)
  from public, anon, authenticated;

grant execute on function public.nw_slot_stats(text, text, timestamptz, timestamptz, boolean)
  to service_role;
grant execute on function public.nw_device_stats(text, timestamptz, timestamptz)
  to service_role;
grant execute on function public.nw_device_nights(text, integer) to service_role;
grant execute on function public.nw_minute_scores(timestamptz, timestamptz)
  to service_role;
