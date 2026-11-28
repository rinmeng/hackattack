# Night Watch runbook

How to run, demo and tune the barebones Night Watch on `feature/night-watch-instant-mode`. Plan: [plan.md](plan.md). Original brief: [prompt.md](prompt.md).

## How it works

1. A sensor (old laptop or phone) opens `/night-watch/sensor` and starts. For the first 30 s (`CALIBRATION_MS`) it scans the room's background noise, so keep the room quiet.
2. The sensor also measures the sonar's still baseline on the device. Pressing Start first counts down 3 s (on the page and in a toast) so you can step back; nothing records, and the server's 30 s scan doesn't begin, until it ends. After the sweep it records the still baseline for 3 s. It then checks each frame 50 times a second, like `feature/afterlife-sonar`:
   - **Noise check:** energy in the 16–16.8 kHz guard band below the tone. Claps, talk and keys raise it, and those frames (plus 250 ms after) are dropped and shown as **noise, ignored**.
   - **Echo energy:** the echo on one side of the tone must be well above the still level (z ≥ 3) and sit at least 2 bins out, so it's a Doppler shift rather than the tone's own lobe.
   - **Sustained:** that for 6 checks in a row (about 120 ms), in any direction, so a wave counts as well as walking toward or away.

   The still baseline uses medians, so a little movement while it's measured doesn't spoil it. The sensor page shows the live **echo z** and **noise z**, so you can see how close a movement comes to the thresholds.

   Velocity comes from the echo's energy centroid, so even a weak echo far below the tone shows on the m/s trace. After 3 s with nothing moving, the baseline slowly follows the room (a fan, a moved chair).

3. Each 100 ms frame sends how many checks passed (`motion`, 0–5) and how many were noise (`noise`). After the server's 30 s quiet scan, 2 or more passing checks in a frame (≈160 ms of real movement) creates a **"Was this you?"** event. Sound is scored and shown but never triggers, and a passive-only sensor never alerts. Activity within 2 minutes extends the same event.
4. The dashboard shows a toast with **Yes, me / Not me** (the Yes button counts down from 3 s and answers by itself at zero; the toast then shows a check and closes), a browser notification and the alert sound you pick next to the alerts button (Beep, Ding, Chime, Alarm or Siren; picking one plays it). Answers are kept as an audit log on the **Anomalies** tab.
5. Sensors also send their 100 ms frames to a live relay (never stored), so the **Live** tab's velocity trace updates as it happens.
6. To scan again (after moving a sensor or switching on a fan), press **Rescan** on the device's card on the dashboard, or **Rescan all**. The next 30 s that sensor sends become its new background, and the sensor page shows the countdown. The phone re-measures its sonar baseline at the same time. Events from before a rescan are never extended by activity after it. Restarting the sensor also rescans.

There's no learning, no arrival or home logic and no escalation. The old learned-mode tables still exist in the database, unused.

## 1. Database (optional)

Without Supabase the app runs on an in-memory store (data is lost on restart, and a banner says so).

```bash
pnpm db:start                          # local Supabase
pnpm exec supabase migration up        # applies the night_watch migrations
```

Then write the Supabase keys into `.env.local` (see the root README).

## 2. Ingest token

Add a long random token to `.env.local`. It's server-only and never `NEXT_PUBLIC_`:

```bash
echo "NIGHT_WATCH_INGEST_TOKEN=$(openssl rand -hex 24)" >> .env.local
```

Sensors and the simulator send it in the `x-night-watch-token` header.

## 3. HTTPS dev server (phones need HTTPS for the microphone)

Phones need a certificate that names the address they open. Make one that covers the laptop's `.local` name (it works on any network) and the current IP, using the mkcert that Next downloads on its first HTTPS run:

```bash
MKCERT=~/Library/Caches/mkcert/mkcert-v1.4.4-darwin-amd64
mkdir -p certificates/lan
$MKCERT -cert-file certificates/lan/cert.pem -key-file certificates/lan/key.pem \
  localhost 127.0.0.1 ::1 "$(scutil --get LocalHostName).local" "$(ipconfig getifaddr en0)"

pnpm dev -H :: --experimental-https \
  --experimental-https-key certificates/lan/key.pem \
  --experimental-https-cert certificates/lan/cert.pem
```

- `-H ::` listens on IPv6 as well as IPv4. Phone hotspots are often IPv6-only, and `-H 0.0.0.0` is IPv4-only.
- `next.config.ts` allows `*.local` dev origins. Without that, phones get the page but none of its JavaScript, so nothing is clickable.
- Dashboard: `https://localhost:3000/night-watch`
- Sensors: `https://<mac-name>.local:3000/night-watch/sensor`

## 4. Trusting the certificate on a phone

1. Copy the root CA somewhere visible: `cp "$(~/Library/Caches/mkcert/mkcert-v1.4.4-darwin-amd64 -CAROOT)/rootCA.pem" ~/Desktop/mkcert-rootCA.pem`
2. AirDrop it to the iPhone, then Settings → General → VPN & Device Management → install the profile.
3. Settings → General → About → Certificate Trust Settings → turn on full trust for the mkcert root.
4. Open the sensor URL, enter a device name, room, role and the token, and tap **Start sensor**.

Android: Settings → Security → Encryption & credentials → Install a certificate → CA certificate.

Campus and office Wi-Fi often stop devices from reaching each other. If the phone just spins, put both devices on the phone's hotspot or a home network.

## 5. Sensor tips

- Sonar is checked at runtime by sweeping 18–20.5 kHz. Chrome on a MacBook usually passes. Some iPhones do too, and others run passive only, with the reason on screen.
- Keep the device plugged in, the lid open and the tab in the foreground. On iPhone set Auto-Lock to Never.
- Use **Passive only (pets)** if animals can hear the tone.

## 6. Simulator

```bash
node scripts/night-watch/simulate.mjs --days 1 --base-url https://localhost:3000 --insecure \
  --token "$(grep NIGHT_WATCH_INGEST_TOKEN .env.local | cut -d= -f2)"
```

The simulator adds four devices: daytime activity, quiet nights, HVAC cycles, late arrivals and a 03:10 storage walk-in. Each device's first 30 s are its background scan, so later daytime activity also creates events. `--speed X` paces playback at X simulated seconds per real second (default: as fast as possible).

## Tuning guide

All knobs live in `lib/night-watch/constants.ts`.

| Symptom                               | Knob                                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Too many events in a quiet room       | Raise `PROXIMITY_Z` or `SUSTAIN_FRAMES` in `lib/night-watch/sensor/detector.ts`, or `MAD_FLOOR.motion` |
| Misses slow or distant movement       | Lower `PROXIMITY_Z` (3) or `MIN_SHIFT_BINS` (2) in the detector                                        |
| Claps or talk still trigger           | Lower `GUARD_NOISE_Z` (4) or raise `NOISE_HOLD_MS` (250 ms) in the detector                            |
| Fan or curtain movement triggers      | Rescan with it running so the scan includes it                                                         |
| One long activity creates many events | Raise `EVENT_MERGE_MS` (2 min)                                                                         |
| Scan too short or noisy               | Raise `CALIBRATION_MS` (30 s)                                                                          |
| Velocity trace too flat or clipped    | `TRACE_RANGE_MPS` (±1.5 m/s)                                                                           |
| Sonar never qualifies                 | Lower `SONAR_MIN_SNR_DB` carefully, raise `SONAR_TONE_GAIN`, aim the speaker into the room             |

## Notes

- The dashboard and the event answers have no sign-in, like the rest of this local demo. Anyone on your network who can reach the server can view it and answer events. Ingest and the live relay require the token.
- Audio never leaves a sensor. It sends only the numbers shown under "Exactly what this device sends", plus the live frames (level, motion score, velocity).
