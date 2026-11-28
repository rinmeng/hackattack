# Night Watch runbook

How to run, demo and tune Afterlife Night Watch. Plan: [plan.md](plan.md). Brief: [prompt.md](prompt.md).

## Detection modes

`DETECTION_MODE` in `lib/night-watch/constants.ts`:

- **`instant` (default on `feature/night-watch-instant-mode`):** no learning. When a sensor starts it scans the background noise for 30 s (`CALIBRATION_MS`); keep the room quiet. After that, any sound or motion clearly above the scan (z ≥ `Z_THRESHOLD`) creates a "Was this you?" event. Events don't escalate and ignore arrival context. The dashboard shows a toast with **Yes, me / Not me** buttons and a browser notification, and the answers form the audit log on the Anomalies tab. To scan again (after moving the sensor or switching on a fan), stop and start the sensor.
- **`learned`:** the per-hour-of-week baselines, dead slots, fusion tiers and arrival context described below.

## 1. Database (optional)

Without Supabase the app runs on an in-memory store (data is lost on restart, and a banner says so).

```bash
pnpm db:start                          # local Supabase
pnpm exec supabase migration up        # applies the night_watch migration
```

Then write the Supabase keys into `.env.local` (see the root README).

## 2. Ingest token

Add a long random token to `.env.local`. It's server-only and never `NEXT_PUBLIC_`:

```bash
echo "NIGHT_WATCH_INGEST_TOKEN=$(openssl rand -hex 24)" >> .env.local
```

Sensors, the simulator and the arrival shortcut send it in the `x-night-watch-token` header.

## 3. HTTPS dev server (phones need HTTPS for the microphone)

```bash
pnpm dev --experimental-https -H 0.0.0.0
```

- Dashboard: `https://localhost:3000/night-watch`
- Sensors: `https://<laptop-ip>:3000/night-watch/sensor` (find the IP with `ipconfig getifaddr en0`)

## 4. Trusting the certificate on a phone

`--experimental-https` creates a local CA with mkcert. To trust it on an iPhone:

1. Find the CA file: `ls "$(mkcert -CAROOT)"` (the file is `rootCA.pem`). If `mkcert` isn't on your PATH, Next prints the CA location when it first starts.
2. AirDrop or email `rootCA.pem` to the phone and open it. Then Settings → General → VPN & Device Management → install the profile.
3. Settings → General → About → Certificate Trust Settings → turn on full trust for the mkcert root.
4. Open `https://<laptop-ip>:3000/night-watch/sensor`, enter a device name, room, role and the token, then tap **Start sensor**.

Android: Settings → Security → Encryption & credentials → Install a certificate → CA certificate.

## 5. Sensor tips

- Chrome on a MacBook: sonar + passive. Safari and all iOS browsers filter out the 18–20.5 kHz tone, so the page detects this at runtime and runs passive only, with the reason shown on screen.
- Keep the device plugged in, the lid open and the tab in the foreground. On iPhone set Auto-Lock to Never.
- Use **Passive only (pets)** if animals can hear the tone.

## 6. Simulator

```bash
node scripts/night-watch/simulate.mjs --days 3 --token "$NIGHT_WATCH_INGEST_TOKEN"
# against the HTTPS dev server:
node scripts/night-watch/simulate.mjs --base-url https://localhost:3000 --insecure --token ...
# baseline poisoning: 3 nights of 3 am storage activity, then a 4th test night
node scripts/night-watch/simulate.mjs --days 4 --inject-poisoning --token ...
```

`--speed X` paces playback at X simulated seconds per real second (default: as fast as possible). A 3-day run posts about 1M device-seconds and takes about 2 minutes against local Supabase, or about 20 seconds in memory.

## 7. iOS Shortcuts arrival

Dashboard → Devices & rules shows the exact URL and steps: a "When I arrive home" automation that sends `POST /api/night-watch/arrival` with the token header and an empty JSON body. It opens a 15-minute arrival window.

## Tuning guide

All knobs live in `lib/night-watch/constants.ts`.

| Symptom                               | Knob                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------ |
| Too many alerts in quiet rooms        | Raise `Z_THRESHOLD` (default 4) or the `MAD_FLOOR` of the noisy feature                    |
| Missing real night activity           | Lower `Z_THRESHOLD`; check the ROC curve on the Evaluation tab first                       |
| Fridge or HVAC triggers alerts        | Raise `MAD_FLOOR.rms_peak` / `band_mid`; HVAC is mostly low band, which isn't scored       |
| Too few or too many "dead" hours      | `DEAD_SLOT_QUANTILE` (0.25) and `DEAD_SLOT_MARGIN_DB` (1 dB)                               |
| One long activity creates many events | Raise `EVENT_MERGE_MS` (2 min)                                                             |
| Arrivals still alert                  | Lengthen `ARRIVAL_WINDOW_MS`, or check that the entrance device hears the door             |
| Baseline adapts too fast or too slow  | `INCREMENTAL_ALPHA` (≈3 weeks of memory per slot) and `INCREMENTAL_DELTA`                  |
| "Routine changed" prompts too often   | Raise `DRIFT_MARGIN_MADS`                                                                  |
| Sonar never qualifies                 | Lower `SONAR_MIN_SNR_DB` carefully, raise `SONAR_TONE_GAIN`, aim the speaker into the room |

## Design notes

- Learning is safe by construction. Baselines are rebuilt only from seconds that aren't within 5 minutes of an unconfirmed event. Incremental updates are clipped and only use quiet seconds. Hard rules always apply. Drifted slots change only when you click Accept.
- Context is decided at the start of an event and kept for the merged seconds that follow. Inside an arrival window, entrance activity at any point since the window opened (up to 15 min back) counts as "entrance first"; outside one, only the previous 60 s counts.
- The upgrade for interior activity without entrance activity first applies only in dead slots or under a hard rule, so normal daytime moves between rooms aren't upgraded.
- The dashboard and its actions have no sign-in, like the rest of this local demo. Anyone on your network who can reach the server can view it and answer events. Ingest, arrival and labels require the token.
