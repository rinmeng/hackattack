-- A name for the device set from the dashboard (Health tab). Sensors never send it, so
-- it survives the name and room each sensor reports with every batch. Null = use room.
-- nw_devices keeps RLS on with no policies (server-only access via the admin client).
alter table public.nw_devices
  add column display_name text check (char_length(display_name) between 1 and 60);
