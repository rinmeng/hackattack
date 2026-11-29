# Main brain view

**Status:** In progress
**Issue:** None yet
**Owner:** rin
**Last updated:** 2026-11-28

## Goal

Any computer running the sensor page can be switched to the "main brain": one screen
showing every sensor's live view (sonar ridgeline and velocity trace), the same graphs
each sensor shows for itself.

## Scope

- In: a Sensor / Main brain switch on the sensor page, relaying each sonar frame's
  spectrum with the live frames, and a main brain view built from the sensor's own
  live view component.
- Out: a server-side "one main brain" setting, storing spectra, the detector's echo
  z-scores on the main brain (they stay on the sensor).

## Areas affected

- [ ] Database: none
- [x] Server: `/api/night-watch/live` accepts an optional `scope` per frame
      (`lib/night-watch/schema.ts`); the relay forwards it unchanged
- [x] UI: `SensorClient` tabs, `SensorScope` (now draws from frame history),
      new `MainBrainView`
- [ ] Auth: none (the live stream is already open to any page, as for the dashboard)
- [ ] Config / env vars: none

## Approach

- The sensor engine already sends 100 ms frames to `/api/night-watch/live` five times
  a second. Sonar frames now also carry `scope` (61 dB values plus the tone's
  spread, about 0.5 KB per frame). Nothing is stored.
- `SensorScope` draws the ridgeline from the spectra in its `history` frames instead
  of a private buffer, so the same component renders a local sensor or relayed frames.
- `MainBrainView` wraps `NightWatchStreamProvider` (the dashboard's stream) and renders
  one `SensorScope` per device, titled with its room.
- The choice of view is saved per browser (`night-watch:view` in localStorage). The
  Sensor tab stays mounted, so a main brain can keep sensing while it watches.

### Remote start and stop

- **Arm** on the sensor page (or any Start by hand) creates the page's AudioContext from
  that tap and keeps it open between runs. Browsers only let a page play sound after a
  tap, and the sensor plays the sonar tone, so this is what makes a later start
  without anyone at the device possible. Arm also asks for the microphone.
- While armed, the page checks in at `POST /api/night-watch/standby` (ingest token)
  every second. The main brain queues `start` or `stop` at
  `POST /api/night-watch/command` (no sign-in, like rescans), and the page picks it
  up on its next check-in. Both live in memory in `lib/night-watch/relay.ts`.
- `NwDeviceLive.armed` tells the main brain which devices it can control. An armed,
  idle page holds a screen wake lock so it keeps hearing commands.
- Reloading the sensor page disarms it (one tap needed again).

## Data model

No changes. `NwLiveFrame` gains an optional `scope?: NwSonarScope`.

## Plan

1. [ ] Relay spectra, `SensorScope` from history, Sensor / Main brain tabs (this PR)

## Decisions

- 2026-11-28: Main brain is a per-browser switch, not a server setting: no migration,
  and any computer can take over.
- 2026-11-28: Built directly, without the orchestrator (the user's choice).
- 2026-11-28: The sensor tab no longer draws a live view, to save work on phones. It
  shows a "Sensor active" card (mode, frames sent, wake lock), the alerts and tips;
  the graphs live on the main brain and the dashboard. The sonar sweep and "exactly
  what this device sends" cards were removed too.

## Open questions

- Does iPhone Safari keep the armed AudioContext usable for a remote start? Needs a
  test on a real phone.

- Should only one main brain be allowed at a time? (Would need a server setting.)

## Done when

- [ ] A computer switched to Main brain shows every online sensor's ridgeline and
      trace, updating live, and remembers the choice after a reload.
- [ ] The sensor tab shows only status, alerts and tips while running.
- [ ] An armed phone starts and stops from the main brain without a tap (to test on
      Chrome for Android and iPhone Safari).
