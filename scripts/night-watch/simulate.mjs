#!/usr/bin/env node
// Afterlife Night Watch simulator. Node ESM, built-in modules only.
//
// Posts realistic synthetic sensor data to the ingest route for four devices
// (entrance, living room, kitchen, storage) over N days ending now: daytime activity,
// quiet nights, HVAC cycles, the odd late arrival through the entrance and a storage
// walk-in on the last night. Each device's first 30 s are its background-noise scan.
// Everything is marked simulated: true.
//
//   node scripts/night-watch/simulate.mjs --days 3 --token <NIGHT_WATCH_INGEST_TOKEN>
//
// Flags:
//   --days N             days of history (default 3)
//   --base-url URL       app URL (default http://localhost:3000)
//   --token T            ingest token (default $NIGHT_WATCH_INGEST_TOKEN)
//   --speed X            pace playback at X simulated seconds per real second
//                        (default 0 = as fast as possible)
//   --seed N             random seed (default 42)
//   --insecure           accept the self-signed certificate of `next dev --experimental-https`

import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    days: { type: 'string', default: '3' },
    'base-url': { type: 'string', default: 'http://localhost:3000' },
    token: { type: 'string', default: process.env.NIGHT_WATCH_INGEST_TOKEN ?? '' },
    speed: { type: 'string', default: '0' },
    seed: { type: 'string', default: '42' },
    insecure: { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
});

if (values.help) {
  console.log(
    'Usage: node scripts/night-watch/simulate.mjs [--days 3] [--base-url URL] ' +
      '[--token T] [--speed X] [--seed N] [--insecure]'
  );
  process.exit(0);
}

const days = Math.max(1, Math.floor(Number(values.days) || 3));
const baseUrl = values['base-url'].replace(/\/$/, '');
const token = values.token;
const speed = Math.max(0, Number(values.speed) || 0);
if (!token) {
  console.error('Missing --token (or NIGHT_WATCH_INGEST_TOKEN in the environment).');
  process.exit(1);
}
if (values.insecure) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// ---------------------------------------------------------------------------
// Deterministic randomness
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(Number(values.seed) || 42);
const gauss = () => {
  const u = Math.max(rand(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
};

// ---------------------------------------------------------------------------
// Devices
// ---------------------------------------------------------------------------

const DEVICES = [
  {
    id: 'sim-entrance',
    name: 'Old MacBook Air',
    room: 'Entrance',
    role: 'entrance',
    sonar: true,
    floor: -68,
    hvacPhase: 0,
  },
  {
    id: 'sim-living',
    name: 'Old MacBook Pro',
    room: 'Living room',
    role: 'interior',
    sonar: true,
    floor: -66,
    hvacPhase: 7,
  },
  {
    id: 'sim-kitchen',
    name: 'Old iPhone',
    room: 'Kitchen',
    role: 'interior',
    sonar: false,
    floor: -62,
    hvacPhase: 15,
  },
  {
    id: 'sim-storage',
    name: 'Old ThinkPad',
    room: 'Storage',
    role: 'interior',
    sonar: true,
    floor: -70,
    hvacPhase: 22,
  },
];

// ---------------------------------------------------------------------------
// Schedule: activity blocks per room
// ---------------------------------------------------------------------------

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const end = Math.floor(Date.now() / SECOND) * SECOND;
const startDay = new Date(end - days * DAY);
const start = Math.floor(startDay.getTime() / HOUR) * HOUR;

/** @type {{room: string, from: number, to: number, intensity: number, busy: number}[]} */
const blocks = [];

const at = (dayStart, h, m = 0) => dayStart + h * HOUR + m * MINUTE;
const jitter = (minutes) => Math.round((rand() - 0.5) * 2 * minutes) * MINUTE;
const block = (room, from, to, intensity = 0.6, busy = 0.55) =>
  blocks.push({ room, from, to, intensity, busy });

// Local midnights covering the range.
const midnights = [];
for (let d = new Date(start); d.getTime() < end + DAY; d.setDate(d.getDate() + 1)) {
  const m = new Date(d);
  m.setHours(0, 0, 0, 0);
  if (!midnights.includes(m.getTime())) midnights.push(m.getTime());
}

midnights.forEach((day, i) => {
  const weekend = [0, 6].includes(new Date(day).getDay());
  if (weekend) {
    block('Kitchen', at(day, 8, 30) + jitter(20), at(day, 9, 30) + jitter(10), 0.6);
    block('Living room', at(day, 10) + jitter(30), at(day, 13), 0.5);
    block('Kitchen', at(day, 12, 30) + jitter(10), at(day, 13, 15), 0.7);
    block('Entrance', at(day, 14) + jitter(20), at(day, 14, 8), 0.7, 0.8);
    block('Storage', at(day, 15) + jitter(60), at(day, 15, 10) + jitter(3), 0.5, 0.6);
    block('Entrance', at(day, 17) + jitter(20), at(day, 17, 6), 0.7, 0.8);
    block('Living room', at(day, 17, 30), at(day, 22, 45) + jitter(20), 0.55);
    block('Kitchen', at(day, 18, 30) + jitter(15), at(day, 19, 30), 0.7);
  } else {
    block('Kitchen', at(day, 7) + jitter(10), at(day, 7, 45) + jitter(5), 0.7);
    block('Living room', at(day, 7, 30) + jitter(5), at(day, 8, 30), 0.5);
    block('Entrance', at(day, 8, 35) + jitter(5), at(day, 8, 45), 0.8, 0.8);
    block('Entrance', at(day, 17, 30) + jitter(15), at(day, 17, 38), 0.8, 0.8);
    block('Kitchen', at(day, 18) + jitter(10), at(day, 19) + jitter(10), 0.7);
    block('Living room', at(day, 19), at(day, 22, 30) + jitter(20), 0.55);
    if (i % 3 === 1)
      block('Storage', at(day, 18, 40) + jitter(10), at(day, 18, 46), 0.5, 0.6);
  }
});

/** Late arrival through the entrance, then the living room and kitchen. */
function lateArrival(nightStart, h, m) {
  const t = at(nightStart, h, m);
  block('Entrance', t, t + 75 * SECOND, 0.8, 0.9);
  block('Living room', t + 20 * SECOND, t + 10 * MINUTE, 0.6, 0.7);
  block('Kitchen', t + 4 * MINUTE, t + 9 * MINUTE, 0.6, 0.7);
}

// Nights fully inside the range, oldest first (a night = the 00:00–06:00 after a midnight).
const nights = midnights.filter((m) => m >= start && m + 6 * HOUR <= end);
const lastNight = nights[nights.length - 1];

if (nights.length > 1) lateArrival(nights[0], 0, 50);
if (lastNight !== undefined) {
  lateArrival(lastNight, 1, 30);
  const t = at(lastNight, 3, 10);
  block('Storage', t, t + 3 * MINUTE, 0.7, 0.8);
}

// ---------------------------------------------------------------------------
// Feature generation
// ---------------------------------------------------------------------------

const HVAC_PERIOD = 45 * MINUTE;
const HVAC_ON = 12 * MINUTE;

function activityAt(room, t) {
  for (const b of blocks) {
    if (b.room === room && t >= b.from && t < b.to) return b;
  }
  return null;
}

/** One 1-second frame (the ingest route aggregates whatever frames it gets per second). */
function frame(device, t) {
  const hvac = (t + device.hvacPhase * MINUTE) % HVAC_PERIOD < HVAC_ON;
  let rms = device.floor + gauss() * 0.8;
  let low = device.floor - 4 + gauss() * 0.8;
  let mid = device.floor - 10 + gauss() * 0.8;
  let high = device.floor - 18 + gauss() * 0.8;
  let flux = 0.02 + Math.abs(gauss()) * 0.005;
  // motion = sustained on-device sonar checks in the frame (0–5); still rooms read 0.
  let motion = 0;
  // Now and then a clap or voice the guard band drops.
  const noise = device.sonar && rand() < 0.01 ? 1 + Math.floor(rand() * 5) : 0;
  let velocity = 0;

  if (hvac) {
    rms += 2;
    low += 12;
    mid += 1;
    high += 0.5;
  }

  const b = activityAt(device.room, t);
  if (b && rand() < b.busy) {
    const a = Math.min(1, Math.max(0, b.intensity + gauss() * 0.15));
    rms = Math.max(rms, -46 + 16 * a + gauss() * 3);
    mid = Math.max(mid, -52 + 16 * a + gauss() * 3);
    low = Math.max(low, -56 + 10 * a + gauss() * 3);
    high = Math.max(high, -60 + 12 * a + gauss() * 3);
    flux = 0.15 + 0.35 * a + Math.abs(gauss()) * 0.05;
    if (device.sonar) {
      motion = Math.min(5, Math.round(2 + 3 * a + Math.abs(gauss())));
      // Walking toward or away: signed Doppler speed in m/s.
      velocity = (rand() < 0.5 ? -1 : 1) * (0.3 + 0.9 * a);
    }
  }

  const r = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
  return {
    t: t + 500,
    rms: r(rms),
    low: r(low),
    mid: r(mid),
    high: r(high),
    flux: r(flux, 4),
    motion,
    velocity: r(velocity, 3),
    noise,
  };
}

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------

async function post(path, body, attempt = 0) {
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-night-watch-token': token },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : {};
  } catch (error) {
    if (attempt >= 3) throw error;
    await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    return post(path, body, attempt + 1);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

const CHUNK = 10 * MINUTE;
const startedAt = Date.now();

console.log(
  `Night Watch simulator → ${baseUrl}\n` +
    `  ${days} day(s): ${new Date(start).toLocaleString()} → ${new Date(end).toLocaleString()}\n` +
    `  ${DEVICES.length} devices, ${blocks.length} activity blocks`
);

let seconds = 0;
let events = 0;
const total = Math.ceil((end - start) / CHUNK);

for (let c = 0, t0 = start; t0 < end; c++, t0 += CHUNK) {
  const t1 = Math.min(end, t0 + CHUNK);
  // Entrance first, so interior devices see entrance activity that preceded them.
  for (const device of DEVICES) {
    const frames = [];
    for (let t = t0; t < t1; t += SECOND) frames.push(frame(device, t));
    const res = await post('/api/night-watch/ingest', {
      device: {
        id: device.id,
        name: device.name,
        room: device.room,
        role: device.role,
        capabilities: {
          sonar: device.sonar,
          toneHz: device.sonar ? 19_500 : null,
          snrDb: device.sonar ? 34 : null,
          sampleRate: 48_000,
          reason: device.sonar ? null : 'Simulated iPhone: iOS filters high frequencies',
          processingOff: true,
        },
        health: {
          framesSent: Math.floor((t1 - start) / 100),
          droppedBatches: 0,
          droppedFrames: 0,
          startedAt: start,
          wakeLock: true,
        },
      },
      mode: device.sonar ? 'sonar' : 'passive',
      simulated: true,
      frames,
    });
    seconds += res.seconds ?? 0;
    events += res.events ?? 0;
  }
  if (c % 12 === 0 || t1 >= end) {
    const pct = Math.round(((c + 1) / total) * 100);
    process.stdout.write(
      `\r  ${pct}%  ${new Date(t1).toLocaleString()}  events: ${events}   `
    );
  }
  if (speed > 0) await sleep((t1 - t0) / speed);
}

console.log(
  `\nDone in ${Math.round((Date.now() - startedAt) / 1000)} s: ${seconds} device-seconds, ` +
    `${events} events. Open ${baseUrl}/night-watch`
);
