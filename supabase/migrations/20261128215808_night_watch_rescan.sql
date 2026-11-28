-- Rescan from the dashboard: when set, a device's background-noise scan starts here
-- (on the sensor's clock) instead of when the sensor was started. RLS is unchanged:
-- nw_devices keeps RLS on with no policies (server-only access via the admin client).
alter table public.nw_devices
  add column baseline_from timestamptz;
