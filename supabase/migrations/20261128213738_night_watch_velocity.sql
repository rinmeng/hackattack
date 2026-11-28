-- Signed Doppler velocity per second (m/s, positive = moving toward the sensor), for
-- the velocity trace. 0 for passive-only devices. RLS is unchanged: nw_readings keeps
-- RLS on with no policies (server-only access through the admin client).
alter table public.nw_readings
  add column velocity real not null default 0;
