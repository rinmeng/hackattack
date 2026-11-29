// zod schemas for request bodies and for jsonb returned by the database.

import { z } from 'zod';

import type {
  NwCapabilities,
  NwDeviceStat,
  NwHealth,
  NwIngestPayload,
  NwMinuteScore,
} from '@/lib/types';

import { MAX_FRAMES_PER_REQUEST } from './constants';

const finite = z.number().finite();
const featureSchema = z.enum(['rms_peak', 'band_mid', 'flux', 'motion']);

export const capabilitiesSchema = z.object({
  sonar: z.boolean(),
  toneHz: finite.nullable(),
  snrDb: finite.nullable(),
  sampleRate: finite,
  reason: z.string().max(500).nullable(),
  processingOff: z.boolean(),
}) satisfies z.ZodType<NwCapabilities>;

export const healthSchema = z.object({
  framesSent: z.number().int().nonnegative(),
  droppedBatches: z.number().int().nonnegative(),
  droppedFrames: z.number().int().nonnegative(),
  startedAt: finite,
  wakeLock: z.boolean(),
}) satisfies z.ZodType<NwHealth>;

export const frameSchema = z.object({
  t: finite,
  rms: finite,
  low: finite,
  mid: finite,
  high: finite,
  flux: finite.min(0),
  motion: finite.min(0),
  velocity: finite.optional(),
  noise: z.number().int().min(0).max(100).optional(),
});

/** Body of POST /api/night-watch/live: frames relayed to dashboards, never stored. */
export const liveSchema = z.object({
  deviceId: z.string().min(4).max(64),
  frames: z
    .array(
      z.object({
        t: finite,
        rms: finite,
        motion: finite.min(0),
        velocity: finite,
        noise: z.number().int().min(0).max(100).optional(),
        scope: z
          .object({
            db: z.array(finite).max(256),
            center: z.number().int().min(0).max(255),
            left: z.number().int().min(0).max(255),
            right: z.number().int().min(0).max(255),
            calLeft: z.number().int().min(0).max(255),
            calRight: z.number().int().min(0).max(255),
            hzPerBin: finite.positive(),
            toneHz: finite.positive(),
          })
          .optional(),
      })
    )
    .max(50),
  /** Sent once when the sensor stops or its page closes. */
  bye: z.boolean().optional(),
});

export const ingestSchema = z.object({
  device: z.object({
    id: z.string().min(4).max(64),
    name: z.string().trim().min(1).max(80),
    room: z.string().trim().min(1).max(80),
    role: z.enum(['entrance', 'interior']),
    capabilities: capabilitiesSchema.optional(),
    health: healthSchema.optional(),
  }),
  mode: z.enum(['sonar', 'passive']),
  simulated: z.boolean().optional(),
  frames: z.array(frameSchema).max(MAX_FRAMES_PER_REQUEST),
}) satisfies z.ZodType<NwIngestPayload>;

export const eventPatchSchema = z.object({
  action: z.enum(['confirm', 'deny', 'resolve']),
});

// jsonb from the aggregate functions --------------------------------------------

export const deviceStatsSchema = z.array(
  z.object({ feature: featureSchema, median: finite, mad: finite, n: z.number().int() })
) satisfies z.ZodType<NwDeviceStat[]>;

export const minuteScoresSchema = z.array(
  z.object({
    device_id: z.string(),
    minute: finite,
    z_passive: finite,
    z_motion: finite,
    rms_peak: finite,
    motion: finite,
  })
) satisfies z.ZodType<NwMinuteScore[]>;

/** Parses a device's capabilities jsonb, or null if it isn't the expected shape. */
export function parseCapabilities(value: unknown): NwCapabilities | null {
  const r = capabilitiesSchema.safeParse(value);
  return r.success ? r.data : null;
}

export function parseHealth(value: unknown): NwHealth | null {
  const r = healthSchema.safeParse(value);
  return r.success ? r.data : null;
}
