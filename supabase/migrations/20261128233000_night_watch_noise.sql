-- Night Watch: how many on-device sonar checks were dropped as broadband noise (claps,
-- talk, keys) in each second, so the dashboard can show "noise, ignored".
alter table public.nw_readings add column noise smallint not null default 0;
