# Afterlife Night Watch

**Status:** In progress. The full MVP is on `feature/afterlife-night-watch`. `feature/night-watch-instant-mode` is a barebones version (background scan, "Was this you?" log, live trace, health); see [runbook.md](runbook.md).
**Issue:** None (no ticket for now, per owner)
**Owner:** rin
**Last updated:** 2026-11-28

## Goal

Turn old laptops and phones into camera-free sensors, using passive audio features plus inaudible-tone sonar. They learn each room's normal night-time pattern and flag activity in rooms that are normally empty. No audio leaves the device, and everything runs on the local network. Full brief: [prompt.md](prompt.md).

## Scope

- In: sensor page, `nw_*` tables plus an in-memory fallback, ingest/stream/events/arrival/rebuild/export routes, detection library, dashboard tabs, evaluation tools, simulator.
- Out: audio recording or storage, third-party services, analytics, user-agent-only capability checks, new dependencies, edits to existing files beyond the allowed list.

## Areas affected

- [x] Database: one migration `night_watch` with 8 `nw_` tables, RLS enabled, no anon policies
- [x] Server: `app/api/night-watch/*` route handlers, `lib/night-watch/` store and detection
- [x] UI: `/night-watch` dashboard, `/night-watch/sensor`, `components/night-watch/*`
- [x] Auth: none (sensors use a shared ingest token, and all DB access goes through `createAdminClient()`)
- [x] Config / env vars: `NIGHT_WATCH_INGEST_TOKEN` (server only) in `.env.example`

Only these existing files may change: one `navLinks` entry in `components/Navbar.tsx`, `export * from './night-watch';` in `lib/types/index.ts`, `.env.example`, and a regenerated `lib/types/database.ts`.

## Approach

The sensor runs `setInterval` at 100 ms and computes RMS, 3 band energies, flux and a sonar Doppler motion score locally. It batches frames and POSTs them every 500 ms. Ingest aggregates them into 1 s rows and scores them against median/MAD baselines per device and hour of week. It then fuses passive and motion signals with hard rules and context into log/notify/escalate events. The dashboard reads through server code and gets live updates over SSE. A store interface hides whether data lives in Supabase or in memory.

## Data model

Migration: `supabase/migrations/<timestamp>_night_watch.sql` (not yet created). The 8 tables are `nw_devices`, `nw_readings` (PK `device_id, ts`, index on `ts`), `nw_baselines`, `nw_events`, `nw_rules`, `nw_context`, `nw_labels` and `nw_walk_tests`, with columns as listed in [prompt.md](prompt.md). RLS is enabled on every table with no policies, and access is server-only through the admin client.

## Plan

Each phase is one or more small commits on `feature/afterlife-night-watch`.

1. [x] **Sensor page:** `app/night-watch/sensor/page.tsx`, `components/night-watch/sensor/SensorClient.tsx`, `lib/night-watch/sensor/{engine,features,sonar}.ts`, `lib/night-watch/constants.ts`
2. [x] **Data and ingest:** `supabase/migrations/20261128200603_night_watch.sql`, regenerated `lib/types/database.ts`, `lib/types/night-watch.ts`, `lib/night-watch/store/{index,types,supabase,memory}.ts`, `lib/night-watch/{schema,auth,aggregate}.ts`, `app/api/night-watch/{ingest,stream,events/[id],arrival,labels,baselines/rebuild,export}/route.ts`, `.env.example`
3. [x] **Detection:** `lib/night-watch/{stats,time,baseline,fusion,engine,live}.ts`
4. [x] **Dashboard:** `app/night-watch/{page,actions}.ts(x)`, `components/night-watch/{AlertCenter,LiveTab,AnomaliesTab,PatternsTab,DriftPanel,RebuildButton,DevicesTab,HealthTab,StatTile,StorageBanner}.tsx`, `contexts/NightWatchStreamContext.tsx`, `hooks/use-night-watch-stream.ts`, `lib/night-watch/{dashboard,format,client-api}.ts`, Navbar link
5. [x] **Evaluation:** `components/night-watch/EvaluationTab.tsx`, `lib/night-watch/evaluation.ts`
6. [x] **Simulator:** `scripts/night-watch/simulate.mjs`
7. [x] **Runbook:** [runbook.md](runbook.md) (run steps, phone certificate, tuning guide)

## Decisions

- 2026-11-28: Admin client for all `nw_*` access, because sensors and the local demo aren't signed-in users.
- 2026-11-28: In-memory store behind the same interface when Supabase isn't configured.
- 2026-11-28: Heavy aggregates (slot median/MAD, nights, per-minute scores) run as SQL functions that return jsonb, because PostgREST caps responses at 1,000 rows and each device writes 86,400 rows a day.
- 2026-11-28: Extra columns beyond the brief: `nw_readings.z_passive/z_motion`, `nw_events.last_ts/raw_tier/context/reason/escalates/simulated/created_at`, `nw_devices.health`, `simulated` on context and labels.
- 2026-11-28: The sensor posts only whole seconds, so each 1 s row is aggregated from one batch and retries are idempotent (upsert on `device_id, ts`).
- 2026-11-28: The "2+ sensors agree" and "interior first" escalations apply only in dead slots (or under a hard rule), so busy daytime activity isn't escalated.
- 2026-11-28: Context is decided at an event's first second and kept for merged seconds. Inside an arrival window, "entrance first" means any entrance hit since the window opened (at most 15 minutes back).
- 2026-11-28: Slots with too little data fall back to the same hour on other days, then to device-wide stats.
- 2026-11-28: Evaluation scores device-minutes in dead slots only, matching where alerts can fire.
- 2026-11-28: Extra route `labels` (token) so the simulator can write the entry log.
- 2026-11-28: Added instant detection on `feature/night-watch-instant-mode`. Each sensor session scans 30 s of background noise, and any hit above it is a non-escalating "Was this you?" event, with no learning and no arrival context.
- 2026-11-28: Live trace in the style of `feature/afterlife-sonar` (single tone, toward/away; not the stereo left/right port). Sensors push 100 ms frames to `/api/night-watch/live`, an in-process relay that is never stored, so the dashboard updates as it happens. A second migration adds `nw_readings.velocity`.
- 2026-11-28: Stripped `feature/night-watch-instant-mode` to the barebones version: removed learning (baselines, nights, drift, rebuild), hard rules, arrival and late windows, labels, walk tests, escalation, and the Patterns, Evaluation and Devices & rules tabs, plus their routes and server actions. The learned-mode tables and SQL functions stay in the database, unused; dropping them needs its own migration. The full MVP remains on `feature/afterlife-night-watch`.
- 2026-11-28: Events on `feature/night-watch-instant-mode` now come from ultrasonic sonar motion only. Real data from an iPhone 15 showed sound alone triggered most alerts (footsteps, typing, voices). The motion MAD floor dropped from 1 to 0.5, so z 4 is about 3 Doppler bins (≈0.33 m/s), and frames where the tone's echo hits the scan limit (a clap or touch swamping it) count as no motion. Sound is still scored and stored.
- 2026-11-28: Sonar motion is now gated on the device, following `feature/afterlife-sonar`: a guard-band noise check, echo energy above a still baseline, a signed energy-centroid shift and 8 consecutive checks. Velocity uses the echo energy rather than SoundWave's 10% edge, because on a phone the direct tone is about 74 dB above the noise and a person's echo never reaches the edge. Frames carry the count of passing checks (`motion`) and noise checks (`noise`, a new column). A dashboard Rescan also re-measures the phone's sonar baseline.
- 2026-11-28: On the iPhone a hand wave read 0 throughout. The detector now uses a median/MAD still baseline (robust to movement while it's measured) and accepts motion in any direction for 6 checks, like the sonar branch's stereo mode, instead of requiring a held signed shift. The sensor page shows echo and noise z for tuning.

- 2026-11-28: Night Watch is now the whole site, so the allowed-files limit above no longer applies. The starter demo (`/features`, `/tech-stack`, logos, favicon and icons in `public/`) is gone. `/` is a Night Watch landing page, the navbar links to Dashboard and Sensor, the logo and `app/icon.svg` are a moon, and site metadata uses the title template `%s · Night Watch`. `/admin` and `/login` stay as they are until auth is decided.

- 2026-11-29: Public name is now **Ultrasense** (it isn't only for nights: it also covers trips away). Only user-facing text, the logo, icons and metadata changed. Routes (`/night-watch`), code folders, `nw_*` tables and `NIGHT_WATCH_INGEST_TOKEN` keep their names so existing sensors and databases keep working.

## Open questions

- On-device validation: Chrome on a MacBook (sonar) and Safari/iOS (passive fallback) haven't been tested on real hardware yet.
- The dashboard has no sign-in; anyone on the LAN can view it and answer events. Is that acceptable beyond the demo?

## Done when

- [x] `pnpm format`, `pnpm check`, `pnpm build` pass; `pnpm db:types:check` passes
- [x] With Supabase, `node scripts/night-watch/simulate.mjs --days 3` fills tables and every tab shows real charts
- [x] Without Supabase, the app builds and runs on the in-memory store with a banner
- [ ] Sensor works in Chrome on MacBook (sonar + passive) and degrades to passive in Safari with a reason shown
- [x] Entrance-first arrival in an arrival window is downgraded; interior-first activity is upgraded
- [x] Poisoning test: naive baseline misses night 4, safe baseline flags it
- [x] `git diff --stat main...HEAD` shows only new files plus the allowed edits
